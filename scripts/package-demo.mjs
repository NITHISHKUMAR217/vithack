import {readFile,writeFile,mkdir,readdir,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let html=(await readFile(path.join(root,'frontend','portable.html'),'utf8')).replace('<html lang="en">','<html lang="en" data-runtime="browser">');
const css=(await readFile(path.join(root,'frontend','src','styles.css'),'utf8')).replace(/^@import url\([^\n]+\);\s*/,'');
let engine=(await readFile(path.join(root,'shared','engine.mjs'),'utf8')).replace(/^export /gm,'');
let adapter=(await readFile(path.join(root,'frontend','src','browser-store.mjs'),'utf8')).replace(/^export /gm,'');
let app=(await readFile(path.join(root,'frontend','src','app.mjs'),'utf8')).replace(/^import .+;\r?\n/gm,'');
const script=engine+'\n'+adapter+'\nglobalThis.warroomRules={orchestrate,upgrade};\n'+app;
html=html.replace('<link rel="stylesheet" href="/src/styles.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="/src/app.mjs"></script>',()=>'<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script>');
if(html.includes('src="/src/')||html.includes("from '/shared"))throw Error('Unresolved local dependency');
await writeFile(path.join(root,'CLASHMIND_DEMO.html'),html);
console.log('Created CLASHMIND_DEMO.html — self-contained, no network dependencies.');
try{
 const video=await readFile(path.join(root,'demo','gameplay.mp4'));
 const reference=await readFile(path.join(root,'demo','base-reference.jpeg'));
 const marks=JSON.parse(await readFile(path.join(root,'demo','reference-markers.json'),'utf8'));
 const assets={name:'WhatsApp Video 2026-12-04 at 16.51.26.mp4',video:video.toString('base64'),reference:'data:image/jpeg;base64,'+reference.toString('base64'),marks};
 const videoHtml=html.replace('<body>',()=>'<body><script type="application/json" id="clashmind-assets">'+JSON.stringify(assets)+'</script>');
 await writeFile(path.join(root,'CLASHMIND_VIDEO_DEMO.html'),videoHtml);
 console.log('Created CLASHMIND_VIDEO_DEMO.html with the actual user-provided replay and reference screenshot.');
}catch(e){if(e.code!=='ENOENT')throw e;}
// Files for a portable static hosting target. The React build remains separate.
await mkdir(path.join(root,'demo-dist'),{recursive:true});
await copyFile(path.join(root,'CLASHMIND_DEMO.html'),path.join(root,'demo-dist','index.html'));
