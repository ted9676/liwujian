// scripts/test-prod.mjs
// 生产级全链路自动化验收测试：构建器 + 飞书 CSV 导出 + Cloudflare 云函数 + 前端路由

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ TEST FAILED:', msg);
    process.exit(1);
  }
}

// 1. Run build & CSV export
execFileSync(process.execPath, [path.join(__dirname, 'build.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [path.join(__dirname, 'export-feishu-csv.mjs')], { stdio: 'inherit' });

// 2. Verify build artifacts
const pubFiles = fs.readdirSync(path.join(ROOT, 'public'));
assert(pubFiles.includes('index.html'), 'Missing public/index.html');
assert(pubFiles.includes('favicon.svg'), 'Missing public/favicon.svg');
assert(pubFiles.includes('_headers'), 'Missing public/_headers');
assert(pubFiles.includes('robots.txt'), 'Missing public/robots.txt');
assert(pubFiles.includes('sitemap.xml'), 'Missing public/sitemap.xml');

const csvFiles = fs.readdirSync(path.join(ROOT, 'feishu-templates'));
assert(csvFiles.length === 5, `Expected 5 Feishu CSV templates, got ${csvFiles.length}`);
for (const f of csvFiles) {
  const buf = fs.readFileSync(path.join(ROOT, 'feishu-templates', f));
  // Verify UTF-8 BOM (0xEF 0xBB 0xBF)
  assert(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF, `Missing UTF-8 BOM on ${f}`);
}
console.log('✓ Verified public/ assets and 5 UTF-8-BOM Feishu CSV templates.');

// 3. Test Cloudflare Pages Functions (/api/go, /api/share, /s/[code], /api/stats)
const { onRequestGet: goGet } = await import('../functions/api/go.js');
const { onRequestPost: sharePost } = await import('../functions/api/share.js');
const { onRequestGet: shortResolve } = await import('../functions/s/[code].js');
const { onRequestGet: statsGet } = await import('../functions/api/stats.js');
const { EDGE_PRODUCTS } = await import('../functions/_data/catalog.js');

const memKv = new Map();
const pendingTasks = [];
const mockEnv = {
  LIWUJIAN_KV: {
    async get(k) { return memKv.has(k) ? memKv.get(k) : null; },
    async put(k, v) { memKv.set(k, String(v)); },
    async list({ prefix = '' } = {}) {
      return { keys: [...memKv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) };
    }
  }
};
const waitUntil = p => pendingTasks.push(p);

// 3a. Desktop browser click -> 302 redirect + KV click count
const resDesktop = await goGet({
  request: new Request('https://liwujian.com/api/go?pid=p01&ch=tb&src=product_detail', {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0' }
  }),
  env: mockEnv,
  waitUntil
});
assert(resDesktop.status === 302, `Expected 302 on desktop /api/go, got ${resDesktop.status}`);
assert(resDesktop.headers.get('location').includes('taobao.com'), 'Expected Taobao search fallback URL when ch.url is empty');

// 3b. Real affiliate URL filled in Feishu -> 302 straight to affiliate URL
EDGE_PRODUCTS.p01.channels[0].url = 'https://s.click.taobao.com/t?e=real_affiliate_demo';
const resAff = await goGet({
  request: new Request('https://liwujian.com/api/go?pid=p01&ch=tb&src=product_detail'),
  env: mockEnv,
  waitUntil
});
assert(resAff.status === 302 && resAff.headers.get('location') === 'https://s.click.taobao.com/t?e=real_affiliate_demo', 'Expected 302 to exact Feishu affiliate URL');
EDGE_PRODUCTS.p01.channels[0].url = '';

// 3c. WeChat in-app browser clicking Taobao -> 200 OK Taokouling fallback card (no WeChat block screen!)
const resWx = await goGet({
  request: new Request('https://liwujian.com/api/go?pid=p01&ch=tb', {
    headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) MicroMessenger/8.0.50' }
  }),
  env: mockEnv,
  waitUntil
});
assert(resWx.status === 200, 'Expected 200 HTML card on WeChat Taobao click');
const wxHtml = await resWx.text();
assert(wxHtml.includes('8$LiwuP01$://') && wxHtml.includes('一键复制淘口令'), 'Expected Taokouling card in WeChat response');

await Promise.all(pendingTasks);
const resStats = await statsGet({ request: new Request('https://liwujian.com/api/stats'), env: mockEnv });
const statsJson = await resStats.json();
assert(statsJson.ok && statsJson.totalClicks === 3, `Expected 3 recorded clicks in KV stats, got ${statsJson.totalClicks}`);

// 3d. Short gift link creation & dynamic OG resolution
const resShare = await sharePost({
  request: new Request('https://liwujian.com/api/share', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ s: '04.08.28', tpl: 'gift', t: '送阿杰的乔迁礼单' })
  }),
  env: mockEnv
});
const shareJson = await resShare.json();
assert(shareJson.ok && shareJson.code, 'Expected short share code');

const resShort = await shortResolve({
  params: { code: shareJson.code },
  env: mockEnv,
  request: new Request(`https://liwujian.com/s/${shareJson.code}`)
});
const shortHtml = await resShort.text();
assert(shortHtml.includes('送阿杰的乔迁礼单 — 理物间') && shortHtml.includes('og:title'), 'Expected dynamic OG title on /s/:code');
console.log('✓ Verified Cloudflare Pages Functions (/api/go, /api/share, /s/[code], /api/stats).');

// 4. Test Production Client Bundle over HTTP protocol
const assetFiles = fs.readdirSync(path.join(ROOT, 'public', 'assets'));
const catBundle = fs.readFileSync(path.join(ROOT, 'public', 'assets', assetFiles.find(f => f.startsWith('catalog.'))), 'utf8');
const appBundle = fs.readFileSync(path.join(ROOT, 'public', 'assets', assetFiles.find(f => f.startsWith('app.'))), 'utf8');

const els = {};
const makeEl = id => ({
  id, innerHTML: '', textContent: '', value: '', style: {},
  classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  getAttribute() { return 'p01'; }
});
['app', 'drawerMask', 'drawer', 'drawerBody', 'drawerFoot', 'listTitleInput', 'modalMask', 'modalBody', 'toast', 'mobCartFab'].forEach(id => { els[id] = makeEl(id); });

const ctx = {
  console, URLSearchParams, setTimeout: () => 1, clearTimeout: () => {},
  encodeURIComponent, decodeURIComponent, JSON, Math, Set, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN,
  localStorage: { getItem: () => null, setItem: () => {} },
  navigator: { clipboard: { writeText: () => Promise.resolve() } },
  history: { replaceState: () => {} },
  location: { protocol: 'https:', href: 'https://liwujian.com/#/', hash: '#/' },
  window: { scrollTo: () => {}, addEventListener: () => {} },
  document: {
    title: '',
    getElementById: id => els[id] || (els[id] = makeEl(id)),
    querySelectorAll: () => [],
    addEventListener: () => {}
  }
};
ctx.window.document = ctx.document;
ctx.window.location = ctx.location;
vm.createContext(ctx);
vm.runInContext(catBundle + '\n' + appBundle, ctx);

ctx.location.hash = '#/product/p01';
ctx.route();
assert(els.app.innerHTML.includes('/api/go?pid=p01&ch=tb&src=product_detail'), 'Expected production HTTP client to route buy links via /api/go');
assert(ctx.document.title.includes('C型夹桌下理线槽 — 理物间'), `Expected dynamic document.title, got ${ctx.document.title}`);

console.log('✓ Verified production client bundle (/api/go routing & dynamic page titles).');
console.log('🎉 ALL PRODUCTION CHECKS PASSED!');
