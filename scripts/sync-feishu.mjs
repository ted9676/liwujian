// scripts/sync-feishu.mjs
// 从飞书多维表格（Feishu Bitable）官方 Open API 拉取最新好物、真实推广链接与专题数据，自动更新 src/data/catalog.json

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');

// Built-in .env loader (zero external npm packages required)
function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnv();

const APP_ID = process.env.FEISHU_APP_ID;
const APP_SECRET = process.env.FEISHU_APP_SECRET;
const BITABLE_TOKEN = process.env.FEISHU_BITABLE_TOKEN;
const TABLE_PRODUCTS = process.env.FEISHU_TABLE_PRODUCTS;
const TABLE_TOPICS = process.env.FEISHU_TABLE_TOPICS;
const TABLE_AVOID = process.env.FEISHU_TABLE_AVOID;

if (!APP_ID || !APP_SECRET || !BITABLE_TOKEN || !TABLE_PRODUCTS) {
  console.error('❌ 缺少飞书多维表格环境变量。请先复制 .env.example 为 .env 并填入：');
  console.error('   FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_BITABLE_TOKEN, FEISHU_TABLE_PRODUCTS');
  process.exit(1);
}

// Normalize all Feishu Bitable cell formats (plain string, rich text segments, hyperlink object, single/multi select, number)
function cellText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val).trim();
  if (Array.isArray(val)) {
    return val.map(item => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') return item.text || item.link || item.name || '';
      return '';
    }).join('').trim();
  }
  if (typeof val === 'object') {
    return String(val.link || val.text || val.name || '').trim();
  }
  return '';
}

function cellUrl(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object' && !Array.isArray(val)) {
    if (val.link) return String(val.link).trim();
    if (val.url) return String(val.url).trim();
  }
  if (Array.isArray(val) && val[0]) {
    if (val[0].link) return String(val[0].link).trim();
    if (val[0].url) return String(val[0].url).trim();
    if (val[0].tmp_url) return String(val[0].tmp_url).trim();
  }
  return cellText(val);
}

function cellList(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    // Distinguish rich-text segment array vs multi-select string array
    if (val.every(x => typeof x === 'string')) {
      return val.flatMap(s => s.split(/[,，\s]+/)).map(s => s.trim()).filter(Boolean);
    }
  }
  return cellText(val).split(/[,，]+/).map(s => s.trim()).filter(Boolean);
}

function cellNum(val, fallback = null) {
  const s = cellText(val);
  if (s === '') return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

async function getTenantAccessToken() {
  const res = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ app_id: APP_ID, app_secret: APP_SECRET })
  });
  const data = await res.json();
  if (data.code !== 0 || !data.tenant_access_token) {
    throw new Error(`飞书鉴权失败: ${JSON.stringify(data)}`);
  }
  return data.tenant_access_token;
}

async function fetchAllRecords(token, tableId) {
  const records = [];
  let pageToken = '';
  while (true) {
    const q = new URLSearchParams({ page_size: '200' });
    if (pageToken) q.set('page_token', pageToken);
    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${BITABLE_TOKEN}/tables/${tableId}/records?${q}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`拉取飞书表 ${tableId} 失败: ${JSON.stringify(data)}`);
    }
    const items = (data.data && data.data.items) || [];
    records.push(...items);
    if (!data.data || !data.data.has_more || !data.data.page_token) break;
    pageToken = data.data.page_token;
  }
  return records;
}

function mapProductRecord(fields) {
  const id = cellText(fields['好物ID']);
  const nm = cellText(fields['好物名称']);
  if (!id || !nm) return null;

  const statusTxt = cellText(fields['上架状态']);
  const published = statusTxt !== '已下架' && statusTxt !== '下架' && statusTxt !== 'false';
  const dirTxt = cellText(fields['方向']);
  const engine = (dirTxt.includes('心情') || dirTxt === 'mood') ? 'mood' : 'order';

  const lo = cellNum(fields['最低价'], 39);
  const hi = cellNum(fields['最高价'], lo);
  const budgetRaw = cellText(fields['预算档位']);
  const budget = ['low', 'mid', 'high'].includes(budgetRaw)
    ? budgetRaw
    : (lo <= 39 ? 'low' : (lo <= 129 ? 'mid' : 'high'));

  const specs = [
    [cellText(fields['规格1名称']), cellText(fields['规格1数值'])],
    [cellText(fields['规格2名称']), cellText(fields['规格2数值'])],
    [cellText(fields['规格3名称']), cellText(fields['规格3数值'])]
  ].filter(kv => kv[0] || kv[1]);

  const points = [
    cellText(fields['要点1']),
    cellText(fields['要点2']),
    cellText(fields['要点3'])
  ].filter(Boolean);

  const channels = [];
  const tbPrice = cellNum(fields['淘宝参考价'], null);
  const tbUrl = cellUrl(fields['淘宝推广链接']);
  const tbKl = cellText(fields['淘口令']);
  if (tbPrice !== null || tbUrl || tbKl) {
    channels.push({ p: '淘宝', code: 'tb', price: tbPrice ?? lo, url: tbUrl, kl: tbKl });
  }

  const jdPrice = cellNum(fields['京东参考价'], null);
  const jdUrl = cellUrl(fields['京东推广链接']);
  if (jdPrice !== null || jdUrl) {
    channels.push({ p: '京东', code: 'jd', price: jdPrice ?? lo, url: jdUrl, kl: '' });
  }

  const pddPrice = cellNum(fields['拼多多参考价'], null);
  const pddUrl = cellUrl(fields['拼多多推广链接']);
  if (pddPrice !== null || pddUrl) {
    channels.push({ p: '拼多多', code: 'pdd', price: pddPrice ?? lo, url: pddUrl, kl: '' });
  }

  if (!channels.length) {
    channels.push({ p: '淘宝', code: 'tb', price: lo, url: '', kl: '' });
  }

  return {
    id,
    nm,
    published,
    alias: cellText(fields['搜索别名']),
    engine,
    cat: cellText(fields['品类']) || '收纳盒箱',
    rooms: cellList(fields['适用房间']),
    budget,
    pr: [lo, hi],
    fitGapCm: cellNum(fields['窄缝限宽cm'], null),
    badge: cellText(fields['卡片角标']),
    brief: cellText(fields['一句话亮点']),
    warn: cellText(fields['买前留意简述']),
    img: cellUrl(fields['主图链接']),
    specs,
    points,
    notFor: cellText(fields['买前留意详述']) || cellText(fields['买前留意简述']),
    tags: cellList(fields['筛选标签']),
    channels
  };
}

async function main() {
  console.log('⏳ 正在连接飞书开放平台拉取多维表格数据...');
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const token = await getTenantAccessToken();

  // 1. Sync Products
  const prodRecords = await fetchAllRecords(token, TABLE_PRODUCTS);
  const syncedProducts = prodRecords.map(r => mapProductRecord(r.fields || {})).filter(Boolean);
  if (!syncedProducts.length) {
    throw new Error('飞书好物主表未读到有效记录（请确认表头含“好物ID”与“好物名称”）');
  }
  catalog.products = syncedProducts;
  console.log(`✓ 已同步好物主表：共 ${syncedProducts.length} 条（其中上架 ${syncedProducts.filter(p => p.published !== false).length} 条）`);

  // 2. Optional: Sync Topics
  if (TABLE_TOPICS) {
    const topicRecords = await fetchAllRecords(token, TABLE_TOPICS);
    const syncedTopics = topicRecords.map(r => {
      const f = r.fields || {};
      const slug = cellText(f['专题标识']);
      const ttl = cellText(f['专题标题']);
      if (!slug || !ttl) return null;
      return {
        slug,
        tag: cellText(f['专题标签']),
        ttl,
        desc: cellText(f['专题导语']),
        items: cellList(f['关联好物ID']),
        steps: [cellText(f['布置步骤1']), cellText(f['布置步骤2']), cellText(f['布置步骤3'])].filter(Boolean),
        img: cellUrl(f['封面图链接'])
      };
    }).filter(Boolean);
    if (syncedTopics.length) {
      catalog.topics = syncedTopics;
      console.log(`✓ 已同步专题清单表：共 ${syncedTopics.length} 条`);
    }
  }

  // 3. Optional: Sync Avoid Notes
  if (TABLE_AVOID) {
    const avoidRecords = await fetchAllRecords(token, TABLE_AVOID);
    const syncedAvoid = avoidRecords.map(r => {
      const f = r.fields || {};
      const nm = cellText(f['易闲置品类']);
      if (!nm) return null;
      return {
        nm,
        tagText: cellText(f['提示标签']),
        why: cellText(f['常见物理局限说明']),
        altId: cellText(f['替代好物ID'])
      };
    }).filter(Boolean);
    if (syncedAvoid.length) {
      catalog.avoidNotes = syncedAvoid;
      console.log(`✓ 已同步避坑参考表：共 ${syncedAvoid.length} 条`);
    }
  }

  const now = new Date();
  catalog.siteMeta = {
    ...(catalog.siteMeta || {}),
    verifiedMonth: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`,
    updatedAt: now.toISOString().slice(0, 10)
  };

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log('✓ 已成功写入 src/data/catalog.json');
}

main().catch(err => {
  console.error('❌ 飞书同步出错:', err.message);
  process.exit(1);
});
