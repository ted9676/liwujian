// scripts/export-feishu-csv.mjs
// 将 src/data/catalog.json 导出为 5 张带 UTF-8 BOM 的标准 CSV 表（含优惠提示与口令更新日期列）

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'feishu-templates');

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
fs.mkdirSync(OUT_DIR, { recursive: true });

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function writeCsv(filename, headers, rows) {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map(r => r.map(csvEscape).join(','))
  ];
  fs.writeFileSync(path.join(OUT_DIR, filename), '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
  console.log(`✓ Generated feishu-templates/${filename} (${rows.length} rows)`);
}

// 1. 好物主表
const prodHeaders = [
  '好物ID', '好物名称', '上架状态', '方向', '品类',
  '最低价', '最高价', '预算档位', '窄缝限宽cm', '卡片角标',
  '一句话亮点', '买前留意简述', '买前留意详述', '搜索别名',
  '规格1名称', '规格1数值', '规格2名称', '规格2数值', '规格3名称', '规格3数值',
  '要点1', '要点2', '要点3',
  '适用房间', '筛选标签', '主图链接',
  '淘宝推广链接', '淘宝参考价', '淘宝优惠提示', '淘口令', '口令更新日期',
  '京东推广链接', '京东参考价', '京东优惠提示',
  '拼多多推广链接', '拼多多参考价', '拼多多优惠提示'
];

const defaultKlDate = (catalog.siteMeta && catalog.siteMeta.updatedAt) || '2026-11-18';

const prodRows = catalog.products.map(p => {
  const tb = (p.channels || []).find(c => c.code === 'tb' || c.p === '淘宝') || {};
  const jd = (p.channels || []).find(c => c.code === 'jd' || c.p === '京东') || {};
  const pdd = (p.channels || []).find(c => c.code === 'pdd' || c.p === '拼多多') || {};
  const s1 = (p.specs && p.specs[0]) || ['', ''];
  const s2 = (p.specs && p.specs[1]) || ['', ''];
  const s3 = (p.specs && p.specs[2]) || ['', ''];
  const pts = p.points || [];

  return [
    p.id,
    p.nm,
    p.published === false ? '已下架' : '已上架',
    p.engine === 'mood' ? '心情回血' : '收纳理顺',
    p.cat,
    p.pr[0],
    p.pr[1],
    p.budget || 'mid',
    p.fitGapCm === null || p.fitGapCm === undefined ? '' : p.fitGapCm,
    p.badge || '',
    p.brief || '',
    p.warn || '',
    p.notFor || '',
    p.alias || '',
    s1[0], s1[1], s2[0], s2[1], s3[0], s3[1],
    pts[0] || '', pts[1] || '', pts[2] || '',
    (p.rooms || []).join(','),
    (p.tags || []).join(','),
    p.img || '',
    tb.url || '', tb.price || '', tb.coupon || '', tb.kl || '', tb.kl ? (tb.klUpdatedAt || defaultKlDate) : '',
    jd.url || '', jd.price || '', jd.coupon || '',
    pdd.url || '', pdd.price || '', pdd.coupon || ''
  ];
});
writeCsv('01_好物主表_products.csv', prodHeaders, prodRows);

// 2. 困扰场景表
const scHeaders = [
  '大类编码', '大类名称', '大类图标', '方向', '大类简介',
  '小场景编码', '小场景标题', '卡片短句摘要', '整理思路详述', '关联好物ID', '场景配图链接'
];
const scRows = [];
for (const m of catalog.majorScenarios || []) {
  for (const sub of m.subs || []) {
    scRows.push([
      m.code, m.shortName, m.icon, m.engine === 'mood' ? '心情回血' : '收纳理顺', m.desc,
      sub.subCode, sub.short, sub.tagLine || '', sub.doLine || '', (sub.items || []).join(','), sub.img || ''
    ]);
  }
}
writeCsv('02_困扰场景表_scenarios.csv', scHeaders, scRows);

// 3. 房间角落表
const roomHeaders = [
  '房间标识', '房间名称', '空间标签', '房间简介', '房间买前留意',
  '角落序号', '角落名称', '角落布置建议', '关联好物ID', '房间配图链接'
];
const roomRows = [];
for (const r of catalog.rooms || []) {
  (r.corners || []).forEach((c, idx) => {
    roomRows.push([
      r.slug, r.nm, r.badge || '', r.brief || '', r.note || '',
      idx + 1, c.nm, c.note || '', (c.items || []).join(','), r.img || ''
    ]);
  });
}
writeCsv('03_房间角落表_rooms.csv', roomHeaders, roomRows);

// 4. 专题清单表
const topicHeaders = [
  '专题标识', '专题标签', '专题标题', '专题导语', '关联好物ID',
  '布置步骤1', '布置步骤2', '布置步骤3', '封面图链接'
];
const topicRows = (catalog.topics || []).map(tp => {
  const st = tp.steps || [];
  return [
    tp.slug, tp.tag, tp.ttl, tp.desc, (tp.items || []).join(','),
    st[0] || '', st[1] || '', st[2] || '', tp.img || ''
  ];
});
writeCsv('04_专题清单表_topics.csv', topicHeaders, topicRows);

// 5. 避坑参考表
const avoidHeaders = ['易闲置品类', '提示标签', '常见物理局限说明', '替代好物ID'];
const avoidRows = (catalog.avoidNotes || []).map(a => [
  a.nm, a.tagText, a.why, a.altId
]);
writeCsv('05_避坑参考表_avoid.csv', avoidHeaders, avoidRows);
