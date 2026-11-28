import {mkdir,copyFile,cp,rm} from 'node:fs/promises';
import path from 'node:path';
const dest=path.resolve('dist');
if(dest!==path.join(process.cwd(),'dist'))throw Error('Invalid build path');
await rm(dest,{recursive:true,force:true});await mkdir(dest);
const files=['index.html','empresa.html','admin.html','termos.html','config.js','backend.js','script.js','company.js','experience.js','icons.js','motion.js','carousel.js','style.css','company.css','visual-update.css','experience.css','refinements.css','desktop-layout.css','carousel.css','logo.inova.svg'];
for(const file of files)await copyFile(file,path.join(dest,file));
for(const dir of ['assets','fonts'])await cp(dir,path.join(dest,dir),{recursive:true,filter:source=>!source.endsWith('.json')});
console.log('Production build: static assets only; no fixtures, tests, database scripts or credentials.');
