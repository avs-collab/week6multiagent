import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answer } from './orchestrator.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(root, 'public');
const port = Number(process.env.PORT || 3000);

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

async function serveStatic(request, response) {
  const requestedPath = request.url === '/' ? '/index.html' : request.url.split('?')[0];
  const filePath = normalize(join(publicDir, requestedPath));
  if (!filePath.startsWith(publicDir)) {
    sendJson(response, 404, { error: 'Not found' });
    return;
  }

  try {
    const body = await readFile(filePath);
    response.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream',
    });
    response.end(body);
  } catch {
    sendJson(response, 404, { error: 'Not found' });
  }
}

async function handleChat(request, response) {
  try {
    const body = await readFileFromRequest(request);
    const result = await answer(body.messages, body.enabledAgents);
    sendJson(response, 200, result);
  } catch (error) {
    const status = error.message === 'Messages are required.' ? 400 : 502;
    sendJson(response, status, { error: error.message || 'Unable to process the request.' });
  }
}

function readFileFromRequest(request) {
  return new Promise((resolve, reject) => {
    let raw = '';
    request.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) request.destroy(new Error('Request is too large.'));
    });
    request.on('end', () => {
      try {
        const body = JSON.parse(raw);
        if (!Array.isArray(body.messages) || body.messages.length === 0) throw new Error('Messages are required.');
        resolve(body);
      } catch (error) {
        reject(error);
      }
    });
    request.on('error', reject);
  });
}

createServer((request, response) => {
  if (request.method === 'POST' && request.url === '/api/chat') {
    handleChat(request, response);
    return;
  }
  if (request.method === 'GET') {
    serveStatic(request, response);
    return;
  }
  sendJson(response, 405, { error: 'Method not allowed' });
}).listen(port, () => {
  console.log(`Chat app running at http://localhost:${port}`);
  console.log('Orchestrator: online');
});
