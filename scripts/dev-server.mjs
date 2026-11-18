// scripts/dev-server.mjs
// 本地全栈预览服务器：同时托管 public/ 静态页面与 Cloudflare Pages Functions (/api/go, /api/share, /api/stats)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequestGet as handleGo } from '../functions/api/go.js';
import { onRequestGet as handleShareGet, onRequestPost as handleSharePost } from '../functions/api/share.js';
import { onRequestGet as handleShortCode } from '../functions/s/[code].js';
import { onRequestGet as handleStats } from '../functions/api/stats.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUB_DIR = path.resolve(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 8788);

// Simple in-memory KV mock for local testing
const memStore = new Map();
const localEnv = {
  __TEST_IMMEDIATE_FLUSH: true,
  LIWUJIAN_KV: {
    async get(k) { return memStore.has(k) ? memStore.get(k) : null; },
    async put(k, v) { memStore.set(k, String(v)); },
    async list({ prefix = '' } = {}) {
      const keys = [...memStore.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name }));
      return { keys };
    }
  }
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};

async function sendWebResponse(res, webRes) {
  const headers = {};
  webRes.headers.forEach((v, k) => { headers[k] = v; });
  res.writeHead(webRes.status, headers);
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

const server = http.createServer(async (req, res) => {
  try {
    const fullUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost:' + PORT}`);

    // Route /api/* and /s/:code to actual Cloudflare Pages Functions
    if (fullUrl.pathname === '/api/go') {
      const webReq = new Request(fullUrl.toString(), { method: req.method, headers: req.headers });
      const webRes = await handleGo({ request: webReq, env: localEnv, waitUntil: p => Promise.resolve(p) });
      return sendWebResponse(res, webRes);
    }
    if (fullUrl.pathname.startsWith('/s/')) {
      const code = fullUrl.pathname.slice(3).replace(/\/+$/, '');
      const webReq = new Request(fullUrl.toString(), { method: 'GET', headers: req.headers });
      const webRes = await handleShortCode({ params: { code }, request: webReq, env: localEnv });
      return sendWebResponse(res, webRes);
    }
    if (fullUrl.pathname === '/api/stats' && req.method === 'GET') {
      const webReq = new Request(fullUrl.toString(), { method: 'GET', headers: req.headers });
      const webRes = await handleStats({ request: webReq, env: localEnv });
      return sendWebResponse(res, webRes);
    }
    if (fullUrl.pathname === '/api/share') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const bodyBuf = Buffer.concat(chunks);
      const webReq = new Request(fullUrl.toString(), {
        method: req.method,
        headers: req.headers,
        body: req.method === 'POST' ? bodyBuf : undefined
      });
      const fn = req.method === 'POST' ? handleSharePost : handleShareGet;
      const webRes = await fn({ request: webReq, env: localEnv });
      return sendWebResponse(res, webRes);
    }

    // Serve static files from public/
    let relPath = decodeURIComponent(fullUrl.pathname);
    if (relPath === '/') relPath = '/index.html';
    const safePath = path.normalize(path.join(PUB_DIR, relPath));
    if (!safePath.startsWith(PUB_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    let candidatePath = safePath;
    if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isDirectory()) {
      candidatePath = path.join(candidatePath, 'index.html');
    }
    const filePath = fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()
      ? candidatePath
      : path.join(PUB_DIR, 'index.html');

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error: ' + err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`✓ 理物间本地全栈预览已启动: http://localhost:${PORT}`);
  console.log(`  - 桌面跳转测试: http://localhost:${PORT}/api/go?pid=p01&ch=tb`);
  console.log(`  - 微信拦截测试: http://localhost:${PORT}/api/go?pid=p01&ch=tb&wx=1`);
  console.log(`  - 点击统计接口: http://localhost:${PORT}/api/stats`);
});
