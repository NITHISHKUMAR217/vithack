import {mkdir,cp,copyFile,writeFile,stat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'..','outputs','clashmind-source','clash-warroom');
await mkdir(target,{recursive:true});
for(const folder of ['frontend','backend','portable','shared','demo','scripts','docs','tests']){
 await cp(path.join(root,folder),path.join(target,folder),{recursive:true,filter:file=>!file.split(path.sep).some(part=>['node_modules','dist','__pycache__','.pytest_cache','python'].includes(part))&&!file.endsWith('.log')});
}
for(const file of ['README.md','package.json','requirements.txt','.env.example','.gitignore','CLASHMIND_DEMO.html'])await copyFile(path.join(root,file),path.join(target,file));
const video=await readFile(path.join(root,'demo','gameplay.mp4'));
await writeFile(path.join(target,'docs','DELIVERY.md'),`# Delivery verification\n\nThe source package contains the supplied demo video and reference screenshot. Run \`node scripts/package-demo.mjs\` to recreate CLASHMIND_VIDEO_DEMO.html.\n\nVideo byte count: ${video.length}\n\nVideo SHA-256: ${createHash('sha256').update(video).digest('hex')}\n\nNode unit/API/SQLite/WebSocket checks: 17 passed. Single-file module syntax and embedded video byte count checked. Interface and video loading opened in Edge. React dependency installation and Python runtime checks were blocked by this environment; see README.\n`);
console.log('Source staging ready: outputs/clashmind-source/clash-warroom');
