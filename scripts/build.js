import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const name of ['index.html','styles.css','app.js','icon.png','evening.webp']) {
 try { await copyFile(name,'dist/'+name) } catch(e){ if(name!=='icon.png')throw e }
}
console.log('Static client built to dist');
