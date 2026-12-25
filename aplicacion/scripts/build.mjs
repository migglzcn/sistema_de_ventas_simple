import {rolldown} from 'rolldown';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(base);
fs.mkdirSync('dist',{recursive:true});
const opts={
  input:'ui/main.jsx',platform:'browser',resolve:{mainFields:['module','browser','main']},
  transform:{jsx:{runtime:'automatic'},define:{'process.env.NODE_ENV':'"production"'}}
};
const compiled=await rolldown(opts);
await compiled.write({file:'dist/app.js',format:'iife',minify:true,comments:{legal:true}});
await compiled.close();
fs.copyFileSync('ui/index.html','dist/index.html');
const css=fs.readdirSync('ui').filter(x=>x.endsWith('.css')).sort();
fs.writeFileSync('dist/styles.css',css.map(f=>fs.readFileSync('ui/'+f,'utf8')).join('\n'));
const notices=['react','react-dom','scheduler','lucide','fflate'].map(name=>{
  const dir='node_modules/'+name;
  const info=JSON.parse(fs.readFileSync(dir+'/package.json','utf8'));
  return name+' '+info.version+'\n\n'+fs.readFileSync(dir+'/LICENSE','utf8');
});
fs.writeFileSync('dist/LICENCIAS.txt',notices.join('\n\n============================\n\n'));
console.log('Interfaz compilada. '+Math.round(fs.statSync('dist/app.js').size/1024)+' KB.');

