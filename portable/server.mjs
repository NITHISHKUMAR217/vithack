/** Offline demo runtime, Node 22.13+. Full OpenCV runtime: backend/main.py. */
import http from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {orchestrate,upgrade,BUILDINGS,TROOPS,SPELLS} from '../shared/engine.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const DATA=path.resolve(process.env.WARROOM_DATA_DIR||path.join(ROOT,'data'));
await mkdir(path.join(DATA,'uploads'),{recursive:true});
const db=new DatabaseSync(path.join(DATA,'portable.db'));
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(kind,id));`);
const save=(kind,id,payload)=>{db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?,?)').run(kind,id,JSON.stringify(payload),new Date().toISOString());return payload;};
const list=kind=>db.prepare('SELECT payload FROM records WHERE kind=? ORDER BY created_at DESC LIMIT 500').all(kind).map(x=>JSON.parse(x.payload));
const get=(kind,id)=>{const r=db.prepare('SELECT payload FROM records WHERE kind=? AND id=?').get(kind,id);return r?JSON.parse(r.payload):null;};
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
const MAX=12*1024*1024;
async function body(req){let size=0,parts=[];for await(const p of req){size+=p.length;if(size>MAX)throw Error('Request exceeds 12 MB');parts.push(p);}try{return JSON.parse(Buffer.concat(parts).toString());}catch{throw Error('Invalid JSON');}}
function validateVillage(v){if(!v||!Number.isInteger(v.town_hall)||v.town_hall<1||v.town_hall>30)throw Error('Enter Town Hall level 1–30');for(const k of ['builders_free','laboratory','gold','elixir','dark_elixir'])if(!Number.isInteger(v[k])||v[k]<0||v[k]>1e12)throw Error(`Invalid ${k}`);if(v.builders_free>8||v.laboratory>30)throw Error('Invalid builder/laboratory value');for(const dict of [v.heroes??{},v.buildings??{}])for(const [n,x] of Object.entries(dict))if(n.length>60||!Number.isInteger(x)||x<0||x>1000)throw Error('Invalid name or level');if(!Array.isArray(v.current_upgrades)||v.current_upgrades.some(x=>typeof x!=='string'||x.length>100))throw Error('Invalid upgrade list');return v;}
function validateBattle(b){if(!b||typeof b.target!=='string'||!b.target.trim()||b.target.length>100||typeof b.strategy!=='string'||!b.strategy.trim()||b.strategy.length>100)throw Error('Target and strategy required (max 100 characters)');if(typeof b.destruction!=='number'||!Number.isFinite(b.destruction)||b.destruction<0||b.destruction>100)throw Error('Destruction must be 0–100');if(b.stars!=null&&(!Number.isInteger(b.stars)||b.stars<0||b.stars>3))throw Error('Stars must be 0–3');if(typeof b.notes!=='string'||b.notes.length>2000)throw Error('Notes max 2000 characters');return b;}
function imageBuffer(image){if(typeof image!=='string'||image.length>MAX)throw Error('Invalid image payload');const match=image.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);if(!match)throw Error('Upload a PNG, JPEG or WebP image');const raw=Buffer.from(match[2],'base64');if(raw.length>8*1024*1024)throw Error('Image exceeds 8 MB');const valid=(match[1]==='png'&&raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||(match[1]==='jpeg'&&raw[0]===255&&raw[1]===216)||(match[1]==='webp'&&raw.toString('ascii',0,4)==='RIFF'&&raw.toString('ascii',8,12)==='WEBP');if(!valid)throw Error('Invalid image file header');return raw;}
function metrics(m={}){return {width:Number.isInteger(m.width)&&m.width>0&&m.width<=10000?m.width:null,height:Number.isInteger(m.height)&&m.height>0&&m.height<=10000?m.height:null,brightness:typeof m.brightness==='number'&&Number.isFinite(m.brightness)?m.brightness:null,motion:typeof m.motion==='number'&&Number.isFinite(m.motion)?m.motion:null,source:'browser pixel measurements',detector:'manual_annotations',buildings:[],ocr_tokens:[],warnings:['Portable demo: pixel metrics and manual annotations only. FastAPI + OpenCV enables the full vision pipeline.','No trained Clash detector loaded; no semantic detections claimed.']};}
export const requestHandler=async(req,res)=>{
 try{
  const host=req.headers.host??'';
  if(!/^((127\.0\.0\.1|localhost)(:\d+)?)$/.test(host))return json(res,403,{detail:'Local access only'});
  if(req.headers.origin&&!['http://'+host,'http://127.0.0.1:5173','http://localhost:5173'].includes(req.headers.origin))return json(res,403,{detail:'Origin not allowed'});
  const url=new URL(req.url,'http://'+host),route=url.pathname;
  if(route==='/api/health')return json(res,200,{status:'ok',runtime:'portable_node',database:'sqlite',detector:'manual_annotations',ocr:false,llm:false,observation_only:true});
  if(route==='/api/catalog')return json(res,200,{buildings:BUILDINGS,troops:TROOPS,spells:SPELLS});
  if(route==='/api/demo'){try{const marks=JSON.parse(await readFile(path.join(ROOT,'demo','reference-markers.json'),'utf8'));await stat(path.join(ROOT,'demo','gameplay.mp4'));return json(res,200,{available:true,name:'User-provided gameplay replay',video_url:'/demo/gameplay.mp4',reference:'/demo/base-reference.jpeg',marks});}catch{return json(res,200,{available:false});}}
  if(route==='/api/orchestrate'&&req.method==='POST'){const data=await body(req);return json(res,200,orchestrate(data.context??data,get('settings','village')??{}));}
  if(route==='/api/analyses'&&req.method==='GET')return json(res,200,list('analysis').slice(0,30));
  if(route==='/api/analyze'&&req.method==='POST'){const data=await body(req),raw=imageBuffer(data.image),id=randomUUID();await writeFile(path.join(DATA,'uploads',id+'.png'),raw);const result={id,image_url:'/uploads/'+id+'.png',created_at:new Date().toISOString(),vision:metrics(data.metrics),buildings:[]};return json(res,200,save('analysis',id,result));}
  if(route.startsWith('/api/analyses/')&&req.method==='PUT'){const id=route.split('/').pop(),existing=get('analysis',id);if(!existing)return json(res,404,{detail:'Analysis not found'});const data=await body(req);orchestrate({buildings:data.buildings??[]});return json(res,200,save('analysis',id,{...existing,buildings:data.buildings}));}
  if(route==='/api/village'&&req.method==='GET')return json(res,200,get('settings','village'));
  if(route==='/api/village'&&req.method==='POST'){const v=validateVillage(await body(req));save('settings','village',v);return json(res,200,upgrade(v));}
  if(route==='/api/upgrades'&&req.method==='POST')return json(res,200,upgrade(validateVillage(await body(req))));
  if(route==='/api/battles'&&req.method==='GET')return json(res,200,list('battle'));
  if(route==='/api/battles'&&req.method==='POST'){const b=validateBattle(await body(req)),id=randomUUID();return json(res,200,save('battle',id,{...b,id,created_at:new Date().toISOString()}));}
  if(route==='/api/export')return json(res,200,{version:1,exported_at:new Date().toISOString(),battles:list('battle'),analyses:list('analysis'),village:get('settings','village')});
  if(route.startsWith('/api/'))return json(res,404,{detail:'Endpoint not found'});
  let file;
  if(route.startsWith('/uploads/'))file=path.join(DATA,'uploads',path.basename(route));
  else if(route.startsWith('/demo/')&&['gameplay.mp4','base-reference.jpeg'].includes(path.basename(route)))file=path.join(ROOT,'demo',path.basename(route));
  else if(route.startsWith('/shared/'))file=path.join(ROOT,'shared',path.basename(route));
  else file=path.join(ROOT,'frontend',route==='/'?'portable.html':decodeURIComponent(route));
  const allow=[path.join(ROOT,'frontend'),path.join(ROOT,'shared'),path.join(ROOT,'demo'),path.join(DATA,'uploads')];
  file=path.resolve(file);if(!allow.some(p=>file.startsWith(p+path.sep)))return json(res,403,{detail:'Forbidden'});
  const info=await stat(file);if(!info.isFile())return json(res,404,{detail:'File not found'});
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4'}[path.extname(file)]??'application/octet-stream';
  if(req.headers.range){const match=req.headers.range.match(/^bytes=(\d+)-(\d*)$/);if(!match){res.writeHead(416,{'Content-Range':`bytes */${info.size}`});return res.end();}const start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),info.size-1):info.size-1;if(start>=info.size||start>end){res.writeHead(416,{'Content-Range':`bytes */${info.size}`});return res.end();}res.writeHead(206,{'Content-Type':mime,'Content-Range':`bytes ${start}-${end}/${info.size}`,'Accept-Ranges':'bytes','Content-Length':end-start+1});createReadStream(file,{start,end}).pipe(res);return;}
  res.writeHead(200,{'Content-Type':mime,'Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});createReadStream(file).pipe(res);
 }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:400,{detail:e.code==='ENOENT'?'File not found':e.message});else res.end();}
};
export const server=http.createServer(requestHandler);

// Bounded RFC6455 text-frame implementation: masked client frames, ping/pong,
// partial reads and close. One outstanding analysis per client; no extensions.
function send(socket,data,opcode=1){if(socket.destroyed)return;const raw=Buffer.from(typeof data==='string'?data:JSON.stringify(data));let header;if(raw.length<126){header=Buffer.from([128|opcode,raw.length]);}else if(raw.length<=65535){header=Buffer.alloc(4);header[0]=128|opcode;header[1]=126;header.writeUInt16BE(raw.length,2);}else{header=Buffer.alloc(10);header[0]=128|opcode;header[1]=127;header.writeBigUInt64BE(BigInt(raw.length),2);}socket.write(Buffer.concat([header,raw]));}
server.on('upgrade',(req,socket,head)=>{
 const origin=req.headers.origin,host=req.headers.host;
 if(req.url!=='/ws/battle'||!/^((127\.0\.0\.1|localhost)(:\d+)?)$/.test(host??'')||origin!=='http://'+host||req.headers['sec-websocket-version']!=='13'||!req.headers['sec-websocket-key']){socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return;}
 const accept=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
 let buffer=Buffer.alloc(0);
 const consume=chunk=>{buffer=Buffer.concat([buffer,chunk]);if(buffer.length>MAX+32){socket.destroy();return;}while(buffer.length>=2){const fin=buffer[0]&128,op=buffer[0]&15,masked=buffer[1]&128;let len=buffer[1]&127,off=2;if(!fin||!masked){socket.destroy();return;}if(len===126){if(buffer.length<4)return;len=buffer.readUInt16BE(2);off=4;}if(len===127){if(buffer.length<10)return;const big=buffer.readBigUInt64BE(2);if(big>BigInt(MAX)){socket.destroy();return;}len=Number(big);off=10;}if(len>MAX||((op===8||op===9||op===10)&&len>125)){socket.destroy();return;}if(buffer.length<off+4+len)return;const mask=buffer.subarray(off,off+4),raw=Buffer.from(buffer.subarray(off+4,off+4+len));for(let i=0;i<len;i++)raw[i]^=mask[i%4];buffer=buffer.subarray(off+4+len);if(op===8){send(socket,'',8);socket.end();return;}if(op===9){send(socket,raw.toString(),10);continue;}if(op!==1){socket.destroy();return;}try{const started=performance.now(),msg=JSON.parse(raw.toString());if(msg.type!=='frame')throw Error('Expected frame message');imageBuffer(msg.image);const context={...msg.context,buildings:[]};const result=orchestrate(context,get('settings','village')??{});send(socket,{type:'analysis',vision:metrics(msg.metrics),orchestration:result,spatial_guidance:'withheld_live',latency_ms:Math.round(performance.now()-started),message:'Live frame received. Capture and annotate a frozen frame for spatial guidance.'});}catch(e){send(socket,{type:'error',message:e.message});}}};
 socket.on('data',consume);socket.on('error',()=>{});if(head.length)consume(head);
});
const port=Number(process.env.PORT??4173);
if(!process.env.WARROOM_TEST)server.listen(port,'127.0.0.1',()=>console.log(`ClashMind offline demo: http://127.0.0.1:${port}\nSQLite persistence active. Observation-only; semantic detection requires custom models.`));
export const closeDatabase=()=>db.close();
process.on('SIGINT',()=>server.close(()=>{db.close();process.exit(0);}));
