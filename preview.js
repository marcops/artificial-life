import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript'};
const port = Number(process.env.PORT ?? 8765);
createServer(async (req,res) => {
  const path = req.url.split('?')[0];
  const name = path === '/' ? 'index.html' : path.slice(1);
  try {
    const type = types[extname(name)];
    if (!type || !/^[a-z-]+\.(js|css|html)$/.test(name)) throw new Error();
    const body = await readFile(new URL('./docs/'+name,import.meta.url));
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache'});
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
