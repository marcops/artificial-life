import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const port = Number(process.env.PORT ?? 8765);
const root = new URL('./src/', import.meta.url);

async function serve(request, response) {
  const path = request.url.split('?')[0];
  const name = path === '/' ? 'index.html' : path.slice(1);
  const type = types[extname(name)];
  if (!type || !/^(?:[a-z-]+\/)*[a-z-]+\.(js|css|html)$/.test(name)) {
    return response.writeHead(404).end('Not found');
  }
  try {
    const body = await readFile(new URL(name, root));
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    response.end(body);
  } catch (error) {
    if (error.code === 'ENOENT') return response.writeHead(404).end('Not found');
    console.error(error);
    response.writeHead(500).end('Could not read the file');
  }
}

createServer(serve).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
