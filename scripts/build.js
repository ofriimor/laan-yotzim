import {mkdir,copyFile} from 'node:fs/promises';
const assets=['index.html','styles.css','hero.css','hero-drinks.webp','app.js','favicon.svg','cheers.webp','fonts/yotzim-display.ttf','fonts/assistant.woff2','fonts/assistant-OFL.txt','fonts/OFL-Montserrat.txt',...['400','600','800'].flatMap(w=>['fonts/borot-'+w+'.woff2','fonts/numbers-'+w+'.woff2'])];
await mkdir('dist/fonts',{recursive:true});
for(const name of assets)await copyFile(name,'dist/'+name);
console.log('Static client built to dist');
