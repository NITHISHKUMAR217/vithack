/** Build the browser-persistence demo for static hosting, no dependencies. */
import {readFile,writeFile,mkdir,copyFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import './package-demo.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
await mkdir(path.join(dist,'demo'),{recursive:true});
await copyFile(path.join(root,'CLASHMIND_DEMO.html'),path.join(dist,'index.html'));
const video=path.join(root,'demo','gameplay.mp4');
try{
 const info=await stat(video);
 if(info.size>25*1024*1024)throw Error('Demo video exceeds the 25 MiB static-asset limit. Export a smaller video.');
 await copyFile(video,path.join(dist,'demo','gameplay.mp4'));
 await copyFile(path.join(root,'demo','base-reference.jpeg'),path.join(dist,'demo','base-reference.jpeg'));
 const marks=JSON.parse(await readFile(path.join(root,'demo','reference-markers.json'),'utf8'));
 await writeFile(path.join(dist,'demo','manifest.json'),JSON.stringify({available:true,name:'User-provided gameplay replay',video_url:'./demo/gameplay.mp4',reference:'./demo/base-reference.jpeg',marks}));
}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(path.join(dist,'demo','manifest.json'),JSON.stringify({available:false}));}
await writeFile(path.join(dist,'.nojekyll'),'');
console.log('Static demo built at dist/. Video is served as a separate asset, records stay in browser IndexedDB.');
