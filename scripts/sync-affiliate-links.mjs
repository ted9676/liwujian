// scripts/sync-affiliate-links.mjs
// 「2号采购算账员」：三大联盟（淘宝/京东/拼多多）收益链接批量绑定与自动寻源转链工具
//
// 支持两种零门槛用法：
// 方式 1（手工/半自动 CSV 导入）：
//   node scripts/sync-affiliate-links.mjs --import links.csv
//   （将你在淘宝联盟/京粉/多多进宝 App 复制的短链与淘口令批量写入 catalog.json 并重新构建）
//
// 方式 2（折淘客聚合 API 自动选品与高佣转链，需在 .env 配置 ZHETAOKE_APPKEY / ZHETAOKE_SID / TAOBAO_PID）：
//   node scripts/sync-affiliate-links.mjs --auto [--only p01,p02]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[k]) process.env[k] = v;
  }
}

loadDotEnv();

function parseSimpleCsv(content) {
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const cols = line.split(',').map(c => c.trim());
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cols[i] || ''; });
    return obj;
  });
}

async function autoFetchTaobaoViaZhetaoke(keyword, appkey, sid, pid) {
  // 折淘客全网搜索 + 高佣转链标准接口示例
  const searchUrl = new URL('https://api.zhetaoke.com:10003/api/api_all.ashx');
  searchUrl.searchParams.set('appkey', appkey);
  searchUrl.searchParams.set('q', keyword);
  searchUrl.searchParams.set('page', '1');
  searchUrl.searchParams.set('page_size', '5');
  searchUrl.searchParams.set('sort', 'sale_num_desc');

  const res = await fetch(searchUrl);
  const data = await res.json();
  const topItem = data && Array.isArray(data.content) ? data.content[0] : null;
  if (!topItem || !topItem.tao_id) return null;

  const turnUrl = new URL('https://api.zhetaoke.com:10001/api/open_gaoyongzhuanlian.ashx');
  turnUrl.searchParams.set('appkey', appkey);
  turnUrl.searchParams.set('sid', sid);
  turnUrl.searchParams.set('pid', pid);
  turnUrl.searchParams.set('num_iid', topItem.tao_id);
  turnUrl.searchParams.set('signurl', '4');

  const turnRes = await fetch(turnUrl);
  const turnData = await turnRes.json();
  const detail = turnData && Array.isArray(turnData.content) ? turnData.content[0] : null;
  if (!detail) return null;

  return {
    price: Number(topItem.quanhou_jiage || topItem.size || 0) || null,
    shortUrl: detail.shorturl || detail.coupon_click_url || '',
    tkl: detail.tkl || ''
  };
}

async function main() {
  const args = process.argv.slice(2);
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

  if (args.includes('--export-todo')) {
    const todoPath = path.join(ROOT, 'src', 'data', '待填收益链接清单.csv');
    const header = '好物ID,好物名称,推荐搜索词,淘宝参考价,淘宝推广链接,淘口令,京东参考价,京东推广链接,拼多多参考价,拼多多推广链接\n';
    const rows = catalog.products.map(p => {
      const tb = (p.channels || []).find(c => c.p === '淘宝') || {};
      const jd = (p.channels || []).find(c => c.p === '京东') || {};
      const pdd = (p.channels || []).find(c => c.p === '拼多多') || {};
      const realKl = tb.kl && !/LiwuP\d+/i.test(tb.kl) ? tb.kl : '';
      const firstKw = (p.alias || p.nm).split(/\s+/)[0];
      return [
        p.id, p.nm, firstKw,
        tb.price || '', tb.url || '', realKl,
        jd.price || '', jd.url || '',
        pdd.price || '', pdd.url || ''
      ].join(',');
    }).join('\n');
    fs.writeFileSync(todoPath, '\uFEFF' + header + rows + '\n', 'utf8');
    console.log(`✓ 已导出待填收益链接速查表：${path.relative(ROOT, todoPath)}（共 ${catalog.products.length} 件）`);
    return;
  }

  const importIdx = args.indexOf('--import');
  if (importIdx >= 0 && args[importIdx + 1]) {
    const csvPath = path.resolve(ROOT, args[importIdx + 1]);
    const rows = parseSimpleCsv(fs.readFileSync(csvPath, 'utf8'));
    let updated = 0;
    for (const r of rows) {
      const p = catalog.products.find(x => x.id === r['好物ID']);
      if (!p) continue;
      const upsertCh = (name, code, priceStr, urlStr, klStr) => {
        if (!urlStr && !klStr) return;
        let ch = p.channels.find(c => c.p === name || c.code === code);
        if (!ch) {
          ch = { p: name, code, price: Number(priceStr) || p.pr[0], url: '', kl: '' };
          p.channels.push(ch);
        }
        if (priceStr && Number(priceStr) > 0) ch.price = Number(priceStr);
        if (urlStr) ch.url = urlStr;
        if (klStr) ch.kl = klStr;
      };
      upsertCh('淘宝', 'tb', r['淘宝参考价'], r['淘宝推广链接'], r['淘口令']);
      upsertCh('京东', 'jd', r['京东参考价'], r['京东推广链接'], '');
      upsertCh('拼多多', 'pdd', r['拼多多参考价'], r['拼多多推广链接'], '');
      updated++;
    }
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
    console.log(`✓ 已批量更新 ${updated} 件好物的真实推广链接，运行 npm run build 即可生效！`);
    return;
  }

  if (args.includes('--auto')) {
    const { ZHETAOKE_APPKEY, ZHETAOKE_SID, TAOBAO_PID } = process.env;
    if (!ZHETAOKE_APPKEY || !ZHETAOKE_SID || !TAOBAO_PID) {
      console.log('ℹ️ 尚未在 .env 中填写 ZHETAOKE_APPKEY / ZHETAOKE_SID / TAOBAO_PID。');
      console.log('   开通联盟账号后填入 .env，即可全自动按关键词搜品并生成专属高佣链接与淘口令！');
      return;
    }
    const onlyIdx = args.indexOf('--only');
    const filterSet = onlyIdx >= 0 && args[onlyIdx + 1] ? new Set(args[onlyIdx + 1].split(',')) : null;
    let count = 0;
    for (const p of catalog.products) {
      if (filterSet && !filterSet.has(p.id)) continue;
      const res = await autoFetchTaobaoViaZhetaoke(p.nm, ZHETAOKE_APPKEY, ZHETAOKE_SID, TAOBAO_PID);
      if (res && (res.shortUrl || res.tkl)) {
        let tb = p.channels.find(c => c.p === '淘宝' || c.code === 'tb');
        if (!tb) {
          tb = { p: '淘宝', code: 'tb', price: res.price || p.pr[0], url: '', kl: '' };
          p.channels.unshift(tb);
        }
        if (res.price) tb.price = res.price;
        tb.url = res.shortUrl;
        tb.kl = res.tkl;
        count++;
        console.log(`  ✓ [${p.id}] ${p.nm} -> 已绑定高佣短链与淘口令`);
      }
    }
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
    console.log(`🎉 自动转链完成，共更新 ${count} 件商品！`);
    return;
  }

  console.log('用法说明：');
  console.log('  1. 导出 36 件商品待填链接速查表：node scripts/sync-affiliate-links.mjs --export-todo');
  console.log('  2. 从表格批量导入你复制的收益链接：node scripts/sync-affiliate-links.mjs --import src/data/待填收益链接清单.csv');
  console.log('  3. 通过折淘客 API 全自动转链：node scripts/sync-affiliate-links.mjs --auto');
}

main().catch(err => {
  console.error('❌ 执行出错:', err.message);
  process.exit(1);
});
