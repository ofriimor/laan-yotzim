import {mkdir,copyFile} from 'node:fs/promises';
const assets=['_headers','_routes.json','index.html','privacy.html','styles.css','hero.css','hero-drinks.webp','cocktail.webp','espresso.webp','app.js','favicon.svg','manifest.webmanifest','app-icon-180.png','app-icon-192.png','app-icon-512.png','cheers.webp','fonts/yotzim-display.ttf','fonts/assistant.woff2','fonts/assistant-OFL.txt','fonts/OFL-Montserrat.txt',...['400','600','800'].flatMap(w=>['fonts/borot-'+w+'.woff2','fonts/numbers-'+w+'.woff2'])];
await mkdir('dist/fonts',{recursive:true});
for(const name of assets)await copyFile(name,'dist/'+name);
console.log('Static client built to dist');
