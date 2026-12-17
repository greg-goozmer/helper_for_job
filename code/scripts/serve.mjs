import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { searchQuestions } from '../backend/search.mjs';
import { createWorkspaceApi } from '../backend/workspace-api.mjs';

const root = fileURLToPath(new URL('../frontend/', import.meta.url));
const port = Number(process.env.PORT || 5173);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf' };
const handleWorkspace = createWorkspaceApi();

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function handleSearch(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Используйте POST.' });
  }
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    return json(res, 415, { error: 'Ожидается запрос в формате JSON.' });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 8192) {
      res.setHeader('Connection', 'close');
      return json(res, 413, { error: 'Запрос слишком длинный.' });
    }
    chunks.push(chunk);
  }
  let query;
  try { query = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.query; }
  catch { return json(res, 400, { error: 'Не удалось прочитать запрос.' }); }
  if (typeof query !== 'string' || query.trim().length < 2 || query.trim().length > 500) {
    return json(res, 400, { error: 'Введите от 2 до 500 символов.' });
  }
  try { return json(res, 200, await searchQuestions(query.trim())); }
  catch {
    return json(res, 503, { error: 'Модель не смогла собрать подборку. Попробуйте ещё раз.' });
  }
}
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/api/search') return await handleSearch(req, res);
    if (pathname.startsWith('/api/workspace/')) return await handleWorkspace(req, res, pathname, json);
    const page = { '/': '/search.html', '/search': '/search.html', '/legacy': '/index.html' }[pathname] ?? pathname;
    const filename = path.resolve(root, '.' + page);
    if (!filename.startsWith(root) || !types[path.extname(filename)] || !(await stat(filename)).isFile()) throw new Error('Not found');
    res.writeHead(200, { 'Content-Type': types[path.extname(filename)], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(await readFile(filename));
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Файл не найден'); }
});
server.on('error', error => { console.error(`Не удалось запустить сервер: ${error.message}`); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`Interview Assistant: http://localhost:${port}`));
