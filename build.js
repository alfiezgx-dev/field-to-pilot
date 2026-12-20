'use strict';
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const example=require('./model').validate(JSON.parse(read('examples/inspection.json')));
const app=read('ui/app.js').replace('null /* DATA */',()=>JSON.stringify(example).replaceAll('<','\\u003c'));
const html=read('ui/template.html')
  .replace('/* STYLE */',()=>read('ui/style.css'))
  .replace('/* MODEL */',()=>read('model.js'))
  .replace('/* APP */',()=>app);
if(process.argv.includes('--check')){
  if(html!==read('index.html')) throw Error('Regenerate index.html with node build.js');
}else fs.writeFileSync('index.html',html);
