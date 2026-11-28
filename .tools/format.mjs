import fs from 'node:fs/promises';
import * as prettier from './prettier.mjs';
import * as babel from './babel.mjs';
import * as estree from './estree.mjs';
import * as html from './html.mjs';
import * as postcss from './postcss.mjs';
for(const file of ['index.html','empresa.html','admin.html','script.js','style.css','config.js','company.js','company.css','motion.js','demo-client.js','sample-data.js']){const parser=file.endsWith('.html')?'html':file.endsWith('.css')?'css':'babel';await fs.writeFile(file,await prettier.format(await fs.readFile(file,'utf8'),{parser,plugins:[babel,estree,html,postcss],printWidth:100,singleQuote:true}));}
