'use strict';
// Build a portable, offline copy of this phase with embedded fonts, art and JS.
// node scripts/bundle.js [--arabic]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const data = (file,type) => 'data:'+type+';base64,'+fs.readFileSync(path.join(root,file)).toString('base64');
const artwork = Object.fromEntries(['mark','learner','topic','format'].map(name =>
  [name, data('assets/'+name+'.svg','image/svg+xml')]));
const css = read('src/styles.css').replaceAll(/\.\.\/assets\/fonts\/(\w+)\.woff2/g, (_,font)=>
  data('assets/fonts/'+font+'.woff2','font/woff2'));
const licenses=['inter','arabic'].map(name=>read('assets/fonts/'+name+'-LICENSE.txt')).join('\n');
let html=read('index.html')
  .replace('href="assets/mark.svg"', 'href="'+artwork.mark+'"')
  .replace('<link rel="stylesheet" href="src/styles.css">',()=>
    '<style>/*\n'+licenses+'\n*/\n'+css+'</style>\n  <script>window.ARTWORK='+JSON.stringify(artwork)+'</script>')
  .replaceAll(/<script src="(src\/\w+\.js)"><\/script>/g,(_,file)=>
    '<script>\n'+read(file).replaceAll('</script>','<\\/script>')+'\n</script>');
if(process.argv.includes('--arabic')) html=html.replace('lang="en" dir="ltr"','lang="ar" dir="rtl"');
fs.writeFileSync(path.join(root,'LearnPath.html'),html);
console.log('Created LearnPath.html');
