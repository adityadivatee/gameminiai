const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const root = fs.realpathSync(__dirname);
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
http.createServer((req,res)=>{
  try {
    const url = new URL(req.url,'http://127.0.0.1');
    const rel = url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    if (!/^(index\.html|(?:src|assets|Audio|newaudio)\/[^:]+)$/i.test(rel)||rel.split(/[\\/]/).some(p=>p.startsWith('.'))) throw Error();
    const file = fs.realpathSync(path.join(root,rel));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error();
    res.setHeader('Content-Type',types[path.extname(file).toLowerCase()]||'application/octet-stream');
    res.setHeader('Cache-Control','no-cache');
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404).end()}
}).listen(8000,'127.0.0.1');
