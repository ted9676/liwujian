// scripts/sync-feishu.mjs
// 从飞书多维表格（Feishu Bitable）全量同步全部 5 张子表（好物主表 / 困扰场景 / 房间角落 / 专题清单 / 避坑参考）
// 内置能力：1) 飞书附件图片自动下载固化至 src/media/（根除 24 小时 tmp_url 裂图）
//          2) 字段枚举自动纠偏与防呆校验
//          3) 实质内容哈希比对（无变动不刷空 Commit）
//          4) 淘口令过期（≥25天）自动预警与可选飞书机器人通知

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');
const MEDIA_DIR = path.join(ROOT, 'src', 'media');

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
const TABLE_SCENARIOS = process.env.FEISHU_TABLE_SCENARIOS;
const TABLE_ROOMS = process.env.FEISHU_TABLE_ROOMS;
const TABLE_TOPICS = process.env.FEISHU_TABLE_TOPICS;
const TABLE_AVOID = process.env.FEISHU_TABLE_AVOID;
const WEBHOOK_URL = process.env.FEISHU_WEBHOOK_URL;

if (!APP_ID || !APP_SECRET || !BITABLE_TOKEN || !TABLE_PRODUCTS) {
  console.error('❌ 缺少飞书多维表格环境变量。请配置 FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_BITABLE_TOKEN, FEISHU_TABLE_PRODUCTS');
  process.exit(1);
}

const VALID_CATS = new Set(['收纳盒箱', '推车架子', '免钉壁挂', '桌面理线', '灯具光影', '香氛气味', '织物软垫', '餐茶器皿']);
const ROOM_ALIAS_MAP = {
  entry: 'entry', '玄关': 'entry', '玄关与入户': 'entry', '入户': 'entry',
  living: 'living', '客厅': 'living', '客厅与茶几': 'living', '茶几': 'living',
  kitchen: 'kitchen', '厨房': 'kitchen', '厨房与餐边': 'kitchen', '餐边': 'kitchen', '餐厅': 'kitchen',
  bedroom: 'bedroom', '卧室': 'bedroom', '卧室与床头': 'bedroom', '床头': 'bedroom',
  closet: 'closet', '衣柜': 'closet', '衣柜内部': 'closet', '衣帽间': 'closet',
  vanity: 'vanity', '梳妆': 'vanity', '梳妆与洗漱台': 'vanity', '洗漱台': 'vanity',
  bath: 'bath', '浴室': 'bath', '卫生间': 'bath', '卫浴与暗卫': 'bath', '暗卫': 'bath',
  desk: 'desk', '书桌': 'desk', '书桌与工位': 'desk', '工位': 'desk', '书房': 'desk',
  balcony: 'balcony', '阳台': 'balcony', '家政与阳台': 'balcony', '家政柜': 'balcony',
  window: 'window', '飘窗': 'window', '飘窗与阅读角': 'window', '阅读角': 'window'
};

export function cellText(val) {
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

export function cellUrl(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object' && !Array.isArray(val)) {
    if (val.link) return String(val.link).trim();
    if (val.url) return String(val.url).trim();
  }
  if (Array.isArray(val) && val[0]) {
    if (val[0].link) return String(val[0].link).trim();
    if (val[0].url) return String(val[0].url).trim();
  }
  return cellText(val);
}

// Download Feishu Bitable attachment permanently so 24h tmp_url NEVER rots!
async function resolveImageCell(val, token, warnings, label) {
  if (!val) return '';
  if (Array.isArray(val) && val[0] && val[0].file_token) {
    const att = val[0];
    const fileToken = String(att.file_token).replace(/[^a-zA-Z0-9_-]/g, '');
    const mime = String(att.type || '').toLowerCase();
    let ext = 'jpg';
    if (mime.includes('png') || String(att.name || '').endsWith('.png')) ext = 'png';
    else if (mime.includes('webp') || String(att.name || '').endsWith('.webp')) ext = 'webp';

    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const filename = `feishu-${fileToken}.${ext}`;
    const localFile = path.join(MEDIA_DIR, filename);

    if (!fs.existsSync(localFile)) {
      const dlUrl = `https://open.feishu.cn/open-apis/drive/v1/medias/${fileToken}/download`;
      let res = await fetch(dlUrl, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok && att.tmp_url) {
        res = await fetch(att.tmp_url, { headers: { Authorization: `Bearer ${token}` } });
      }
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(localFile, buf);
        console.log(`  ↓ 已固化飞书图片附件 -> src/media/${filename} (${(buf.length / 1024).toFixed(1)} KB)`);
      } else {
        warnings.push(`⚠️ [${label}] 飞书附件图片下载失败 (status ${res.status})，请检查自建应用是否开通 drive:drive:readonly 或改填公开图床 URL`);
        return '';
      }
    }
    return `./media/${filename}`;
  }

  const directUrl = cellUrl(val);
  if (directUrl.includes('open.feishu.cn') && directUrl.includes('tmp_url')) {
    warnings.push(`⚠️ [${label}] 检测到飞书临时链接，24 小时后会失效，请改为粘贴正式图床链接或上传附件`);
  }
  return directUrl;
}

function cellList(val) {
  if (!val) return [];
  if (Array.isArray(val) && val.every(x => typeof x === 'string')) {
    return val.flatMap(s => s.split(/[,，\s]+/)).map(s => s.trim()).filter(Boolean);
  }
  return cellText(val).split(/[,，]+/).map(s => s.trim()).filter(Boolean);
}

function cellNum(val, fallback = null) {
  const s = cellText(val);
  if (s === '') return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

function cellDateStr(val) {
  if (!val) return '';
  if (typeof val === 'number' && val > 100000000000) {
    // Feishu date fields return Unix ms timestamp!
    return new Date(val).toISOString().slice(0, 10);
  }
  const s = cellText(val).replace(/\//g, '-');
  return /^\d{4}-\d{1,2}-\d{1,2}/.test(s) ? s.slice(0, 10) : s;
}

function canonicalPayloadHash(cat) {
  const clean = {
    products: cat.products,
    hotspots: cat.hotspots,
    topics: cat.topics,
    avoidNotes: cat.avoidNotes,
    majorScenarios: cat.majorScenarios,
    rooms: cat.rooms
  };
  return crypto.createHash('sha256').update(JSON.stringify(clean)).digest('hex');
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
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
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

async function mapProductRecord(fields, token, warnings) {
  const id = cellText(fields['好物ID']);
  const nm = cellText(fields['好物名称']);
  if (!id || !nm) return null;

  const statusTxt = cellText(fields['上架状态']);
  const published = statusTxt !== '已下架' && statusTxt !== '下架' && statusTxt !== 'false';
  const dirTxt = cellText(fields['方向']);
  const engine = (dirTxt.includes('心情') || dirTxt === 'mood') ? 'mood' : 'order';

  let lo = cellNum(fields['最低价'], 39);
  let hi = cellNum(fields['最高价'], lo);
  if (lo > hi) {
    warnings.push(`⚠️ [${id} ${nm}] 最低价(${lo})高于最高价(${hi})，已自动对调纠正`);
    [lo, hi] = [hi, lo];
  }

  const budgetRaw = cellText(fields['预算档位']);
  const budget = ['low', 'mid', 'high'].includes(budgetRaw)
    ? budgetRaw
    : (lo <= 39 ? 'low' : (lo <= 129 ? 'mid' : 'high'));

  let cat = cellText(fields['品类']) || '收纳盒箱';
  if (!VALID_CATS.has(cat)) {
    warnings.push(`⚠️ [${id} ${nm}] 品类“${cat}”不在标准8类中，已归入“收纳盒箱”`);
    cat = '收纳盒箱';
  }

  const rawRooms = cellList(fields['适用房间']);
  const rooms = [...new Set(rawRooms.map(r => ROOM_ALIAS_MAP[r] || r).filter(r => Object.values(ROOM_ALIAS_MAP).includes(r)))];
  if (rawRooms.length && !rooms.length) {
    warnings.push(`⚠️ [${id} ${nm}] 适用房间“${rawRooms.join(',')}”未能匹配标准空间标识`);
  }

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

  const klUpdatedAt = cellDateStr(fields['口令更新日期']);
  if (klUpdatedAt) {
    const ageDays = Math.floor((Date.now() - Date.parse(klUpdatedAt)) / 86400000);
    if (ageDays >= 25 && published) {
      warnings.push(`⏰ [${id} ${nm}] 淘口令已满 ${ageDays} 天（更新于 ${klUpdatedAt}），请尽快更换防失效掉单`);
    }
  }

  const channels = [];
  const tbPrice = cellNum(fields['淘宝参考价'], null);
  const tbUrl = cellUrl(fields['淘宝推广链接']);
  const tbKl = cellText(fields['淘口令']);
  const tbCoupon = cellText(fields['淘宝优惠提示'] || fields['优惠提示']);
  if (tbPrice !== null || tbUrl || tbKl) {
    channels.push({ p: '淘宝', code: 'tb', price: tbPrice ?? lo, url: tbUrl, kl: tbKl, coupon: tbCoupon, klUpdatedAt });
  }

  const jdPrice = cellNum(fields['京东参考价'], null);
  const jdUrl = cellUrl(fields['京东推广链接']);
  const jdCoupon = cellText(fields['京东优惠提示']);
  if (jdPrice !== null || jdUrl) {
    channels.push({ p: '京东', code: 'jd', price: jdPrice ?? lo, url: jdUrl, kl: '', coupon: jdCoupon });
  }

  const pddPrice = cellNum(fields['拼多多参考价'], null);
  const pddUrl = cellUrl(fields['拼多多推广链接']);
  const pddCoupon = cellText(fields['拼多多优惠提示']);
  if (pddPrice !== null || pddUrl) {
    channels.push({ p: '拼多多', code: 'pdd', price: pddPrice ?? lo, url: pddUrl, kl: '', coupon: pddCoupon });
  }

  if (!channels.length) {
    channels.push({ p: '淘宝', code: 'tb', price: lo, url: '', kl: '', coupon: '' });
  }

  const img = await resolveImageCell(fields['主图链接'], token, warnings, `${id} ${nm}`);

  return {
    id, nm, published,
    alias: cellText(fields['搜索别名']),
    engine, cat, rooms: rooms.length ? rooms : ['living'],
    budget, pr: [lo, hi],
    fitGapCm: cellNum(fields['窄缝限宽cm'], null),
    badge: cellText(fields['卡片角标']),
    brief: cellText(fields['一句话亮点']),
    warn: cellText(fields['买前留意简述']),
    img, specs, points,
    notFor: cellText(fields['买前留意详述']) || cellText(fields['买前留意简述']),
    tags: cellList(fields['筛选标签']),
    channels
  };
}

async function main() {
  console.log('⏳ 正在连接飞书开放平台拉取多维表格数据...');
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const beforeHash = canonicalPayloadHash(catalog);
  const warnings = [];
  const token = await getTenantAccessToken();

  // 1. 好物主表 (必填)
  const prodRecords = await fetchAllRecords(token, TABLE_PRODUCTS);
  const syncedProducts = [];
  for (const r of prodRecords) {
    const mapped = await mapProductRecord(r.fields || {}, token, warnings);
    if (mapped) syncedProducts.push(mapped);
  }
  if (!syncedProducts.length) {
    throw new Error('飞书好物主表未读到有效记录（请确认表头含“好物ID”与“好物名称”）');
  }
  catalog.products = syncedProducts;
  console.log(`✓ 已同步 [01_好物主表]：共 ${syncedProducts.length} 条（上架 ${syncedProducts.filter(p => p.published !== false).length} 条）`);

  // 2. 困扰场景表 (可选全量同步)
  if (TABLE_SCENARIOS) {
    const scRecords = await fetchAllRecords(token, TABLE_SCENARIOS);
    const majorMap = new Map();
    const prevMajors = new Map((catalog.majorScenarios || []).map(m => [m.code, m]));

    for (const r of scRecords) {
      const f = r.fields || {};
      const mCode = cellText(f['大类编码']);
      const subCode = cellText(f['小场景编码']);
      const subShort = cellText(f['小场景标题']);
      if (!mCode || !subCode || !subShort) continue;

      if (!majorMap.has(mCode)) {
        const prev = prevMajors.get(mCode) || {};
        const dirTxt = cellText(f['方向']);
        majorMap.set(mCode, {
          code: mCode,
          engine: dirTxt ? ((dirTxt.includes('心情') || dirTxt === 'mood') ? 'mood' : 'order') : (prev.engine || 'order'),
          icon: cellText(f['大类图标']) || prev.icon || '📦',
          shortName: cellText(f['大类名称']) || prev.shortName || mCode,
          desc: cellText(f['大类简介']) || prev.desc || '',
          subs: []
        });
      }
      const img = await resolveImageCell(f['场景配图链接'], token, warnings, `场景 ${subCode}`);
      majorMap.get(mCode).subs.push({
        subCode,
        short: subShort,
        tagLine: cellText(f['卡片短句摘要']) || subShort,
        doLine: cellText(f['整理思路详述']),
        items: cellList(f['关联好物ID']),
        img
      });
    }
    if (majorMap.size > 0) {
      catalog.majorScenarios = [...majorMap.values()];
      console.log(`✓ 已同步 [02_困扰场景表]：共 ${majorMap.size} 大类`);
    }
  }

  // 3. 房间角落表 (可选全量同步)
  if (TABLE_ROOMS) {
    const rmRecords = await fetchAllRecords(token, TABLE_ROOMS);
    const roomMap = new Map();
    const prevRooms = new Map((catalog.rooms || []).map(rm => [rm.slug, rm]));

    for (const r of rmRecords) {
      const f = r.fields || {};
      const slug = ROOM_ALIAS_MAP[cellText(f['房间标识'])] || cellText(f['房间标识']);
      const cornerNm = cellText(f['角落名称']);
      if (!slug || !cornerNm) continue;

      if (!roomMap.has(slug)) {
        const prev = prevRooms.get(slug) || {};
        const img = await resolveImageCell(f['房间配图链接'], token, warnings, `房间 ${slug}`);
        roomMap.set(slug, {
          slug,
          nm: cellText(f['房间名称']) || prev.nm || slug,
          badge: cellText(f['空间标签']) || prev.badge || '居住空间',
          brief: cellText(f['房间简介']) || prev.brief || '',
          note: cellText(f['房间买前留意']) || prev.note || '',
          img: img || prev.img || '',
          corners: []
        });
      }
      roomMap.get(slug).corners.push({
        nm: cornerNm,
        note: cellText(f['角落布置建议']),
        items: cellList(f['关联好物ID'])
      });
    }
    if (roomMap.size > 0) {
      catalog.rooms = [...roomMap.values()];
      console.log(`✓ 已同步 [03_房间角落表]：共 ${roomMap.size} 个空间`);
    }
  }

  // 4. 专题清单表 (可选全量同步)
  if (TABLE_TOPICS) {
    const topicRecords = await fetchAllRecords(token, TABLE_TOPICS);
    const syncedTopics = [];
    for (const r of topicRecords) {
      const f = r.fields || {};
      const slug = cellText(f['专题标识']);
      const ttl = cellText(f['专题标题']);
      if (!slug || !ttl) continue;
      const img = await resolveImageCell(f['封面图链接'], token, warnings, `专题 ${slug}`);
      syncedTopics.push({
        slug,
        tag: cellText(f['专题标签']),
        ttl,
        desc: cellText(f['专题导语']),
        items: cellList(f['关联好物ID']),
        steps: [cellText(f['布置步骤1']), cellText(f['布置步骤2']), cellText(f['布置步骤3'])].filter(Boolean),
        img
      });
    }
    if (syncedTopics.length) {
      catalog.topics = syncedTopics;
      console.log(`✓ 已同步 [04_专题清单表]：共 ${syncedTopics.length} 条`);
    }
  }

  // 5. 避坑参考表 (可选全量同步)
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
      console.log(`✓ 已同步 [05_避坑参考表]：共 ${syncedAvoid.length} 条`);
    }
  }

  if (warnings.length) {
    console.warn('\n--- 同步校验提示 ---');
    warnings.forEach(w => console.warn(w));
    if (WEBHOOK_URL) {
      await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msg_type: 'text',
          content: { text: `【理物间同步提醒】\n${warnings.slice(0, 10).join('\n')}` }
        })
      }).catch(() => {});
    }
  }

  const afterHash = canonicalPayloadHash(catalog);
  if (beforeHash === afterHash) {
    console.log('✓ 飞书多维表格实质内容未发生变化，保持现有 catalog.json 不刷空提交。');
    return;
  }

  const now = new Date();
  catalog.siteMeta = {
    ...(catalog.siteMeta || {}),
    verifiedMonth: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`,
    updatedAt: now.toISOString().slice(0, 10)
  };

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log('✓ 检测到数据更新，已写入 src/data/catalog.json');
}

// Allow importing helper functions in tests without running main()
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(err => {
    console.error('❌ 飞书同步出错:', err.message);
    process.exit(1);
  });
}
