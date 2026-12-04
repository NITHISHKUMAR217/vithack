/** Explicit single-file demo adapter. Full server persists to SQLite. */
let promise;
async function database(){if(!promise)promise=new Promise((resolve,reject)=>{const req=indexedDB.open('clashmind-offline-demo',1);req.onupgradeneeded=()=>{req.result.createObjectStore('items',{keyPath:'key'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Browser storage unavailable. Use the Node or FastAPI server.'));});return promise;}
async function storage(op,key,value){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('items',op==='put'?'readwrite':'readonly'),store=tx.objectStore('items'),req=op==='put'?store.put({key,value}):op==='all'?store.getAll():store.get(key);req.onsuccess=()=>{if(op==='get')resolve(req.result?.value??null);else if(op==='all')resolve(req.result.map(x=>x.value));};tx.oncomplete=()=>{if(op==='put')resolve(value);};tx.onerror=()=>reject(Error('Browser storage write failed. Export records or use the server runtime.'));});}
export async function browserApi(route,method='GET',data){
 const list=async prefix=>(await storage('all')).filter(x=>x._kind===prefix).sort((a,b)=>(b.created_at??'').localeCompare(a.created_at??''));
 if(route==='health')return {status:'ok',runtime:'browser_demo',database:'IndexedDB',detector:'manual_annotations',ocr:false,llm:false,observation_only:true};
 if(route==='battles'&&method==='GET')return list('battle');
 if(route==='battles'&&method==='POST'){if(!data.target?.trim()||!data.strategy?.trim()||!Number.isFinite(data.destruction)||data.destruction<0||data.destruction>100||(data.stars!=null&&(!Number.isInteger(data.stars)||data.stars<0||data.stars>3)))throw Error('Enter valid target, strategy, destruction and stars');const id=crypto.randomUUID();return storage('put','battle:'+id,{...data,id,created_at:new Date().toISOString(),_kind:'battle'});}
 if(route==='village'&&method==='GET')return storage('get','settings:village');
 if(route==='village'&&method==='POST'){await storage('put','settings:village',data);return globalThis.warroomRules.upgrade(data);}
 if(route==='orchestrate')return globalThis.warroomRules.orchestrate(data.context,(await storage('get','settings:village'))??{});
 if(route==='analyses')return list('analysis');
 if(route==='analyze'){const id=crypto.randomUUID();return storage('put','analysis:'+id,{id,image_url:data.image,created_at:new Date().toISOString(),buildings:[],_kind:'analysis',vision:{...data.metrics,detector:'manual_annotations',ocr_tokens:[],buildings:[],warnings:['Browser demo: pixel metrics are measured locally. No semantic detector loaded.']}});}
 if(route.startsWith('analyses/')&&method==='PUT'){const id=route.split('/').pop(),item=await storage('get','analysis:'+id);if(!item)throw Error('Saved frame not found');return storage('put','analysis:'+id,{...item,buildings:data.buildings});}
 if(route==='export')return {version:1,runtime:'browser_demo',exported_at:new Date().toISOString(),battles:await list('battle'),analyses:await list('analysis'),village:await storage('get','settings:village')};
 throw Error('Unsupported browser-demo endpoint: '+route);
}
