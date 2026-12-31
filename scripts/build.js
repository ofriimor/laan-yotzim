import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const name of ['index.html','styles.css','app.js','favicon.svg']) {
 try { await copyFile(name,'dist/'+name) } catch(e){ throw e }
}
console.log('Static client built to dist');
