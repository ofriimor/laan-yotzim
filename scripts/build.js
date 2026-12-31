import {mkdir,copyFile} from 'node:fs/promises';
const assets=['index.html','styles.css','app.js','favicon.svg','cheers.webp','fonts/amatic-regular.woff2','fonts/amatic-bold.woff2','fonts/assistant.woff2','fonts/amatic-OFL.txt','fonts/assistant-OFL.txt'];
await mkdir('dist/fonts',{recursive:true});
for(const name of assets)await copyFile(name,'dist/'+name);
console.log('Static client built to dist');
