// scripts/check-catalog.mjs
// 主理人日常运营巡检工具 (npm run check)：检查关联ID完整性、价格合法性、推广链覆盖率及淘口令 25 天过期预警

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));

const pubProducts = (catalog.products || []).filter(p => p.published !== false);
const pubIdSet = new Set(pubProducts.map(p => p.id));
const allIdSet = new Set((catalog.products || []).map(p => p.id));

const errors = [];
const warnings = [];
let affiliateLinkedCount = 0;

for (const p of pubProducts) {
  if (!p.pr || p.pr[0] > p.pr[1]) errors.push(`[${p.id}] 价格区间异常: ${JSON.stringify(p.pr)}`);
  if (!p.img) warnings.push(`[${p.id} ${p.nm}] 未填主图链接`);
  const hasRealUrl = (p.channels || []).some(c => c.url && /^https?:\/\//i.test(c.url));
  if (hasRealUrl) affiliateLinkedCount++;

  for (const ch of p.channels || []) {
    if (ch.kl && ch.klUpdatedAt) {
      const ageDays = Math.floor((Date.now() - Date.parse(ch.klUpdatedAt)) / 86400000);
      if (ageDays >= 25) {
        warnings.push(`[${p.id} ${p.nm}] 淘口令已生成 ${ageDays} 天（${ch.klUpdatedAt}），建议尽快更换新口令防失效`);
      }
    }
  }
}

// Check cross-references in scenarios, rooms, topics, avoidNotes, hotspots
for (const m of catalog.majorScenarios || []) {
  for (const sub of m.subs || []) {
    for (const id of sub.items || []) {
      if (!allIdSet.has(id)) errors.push(`困扰场景 [${sub.subCode}] 引用了不存在的好物ID: ${id}`);
      else if (!pubIdSet.has(id)) warnings.push(`困扰场景 [${sub.subCode}] 引用的好物 ${id} 当前处于下架状态`);
    }
  }
}

for (const r of catalog.rooms || []) {
  for (const c of r.corners || []) {
    for (const id of c.items || []) {
      if (!allIdSet.has(id)) errors.push(`房间 [${r.slug} - ${c.nm}] 引用了不存在的好物ID: ${id}`);
      else if (!pubIdSet.has(id)) warnings.push(`房间 [${r.slug} - ${c.nm}] 引用的好物 ${id} 当前处于下架状态`);
    }
  }
}

for (const tp of catalog.topics || []) {
  for (const id of tp.items || []) {
    if (!allIdSet.has(id)) errors.push(`专题 [${tp.slug}] 引用了不存在的好物ID: ${id}`);
    else if (!pubIdSet.has(id)) warnings.push(`专题 [${tp.slug}] 引用的好物 ${id} 当前处于下架状态`);
  }
}

for (const a of catalog.avoidNotes || []) {
  if (!allIdSet.has(a.altId)) errors.push(`避坑参考 [${a.nm}] 引用了不存在的替代好物ID: ${a.altId}`);
}

console.log(`📊 理物间商品库健康度巡检：`);
console.log(`   - 已上架好物：${pubProducts.length} / ${(catalog.products || []).length} 件`);
console.log(`   - 已填专属返利链接：${affiliateLinkedCount} / ${pubProducts.length} 件（未填项由 /api/go 自动平滑跳转搜索页）`);

if (warnings.length) {
  console.log(`   - 运营提醒 (${warnings.length} 条)：`);
  warnings.slice(0, 12).forEach(w => console.log(`     ⚠️ ${w}`));
}
if (errors.length) {
  console.error(`❌ 发现数据关联错误 (${errors.length} 条)：`);
  errors.forEach(e => console.error(`   - ${e}`));
  process.exit(1);
}
console.log('✓ 商品库结构与引用完整性校验通过！');
