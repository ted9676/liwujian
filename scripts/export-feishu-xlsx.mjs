// scripts/export-feishu-xlsx.mjs
// 零依赖生成标准 Excel (.xlsx) 多工作表文件：一键导入飞书即可同时生成全部 5 张数据表！

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'feishu-templates');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));

// Standard CRC32 for ZIP format
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0); // signature
    localHdr.writeUInt16LE(20, 4);         // version needed
    localHdr.writeUInt16LE(0x0800, 6);     // UTF-8 flag
    localHdr.writeUInt16LE(8, 8);          // deflate
    localHdr.writeUInt16LE(0, 10);         // mod time
    localHdr.writeUInt16LE(0x5972, 12);    // mod date
    localHdr.writeUInt32LE(crc, 14);
    localHdr.writeUInt32LE(compBuf.length, 18);
    localHdr.writeUInt32LE(rawBuf.length, 22);
    localHdr.writeUInt16LE(nameBuf.length, 26);
    localHdr.writeUInt16LE(0, 28);

    localParts.push(localHdr, nameBuf, compBuf);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE(20, 4);
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt16LE(0x0800, 8);
    centralHdr.writeUInt16LE(8, 10);
    centralHdr.writeUInt16LE(0, 12);
    centralHdr.writeUInt16LE(0x5972, 14);
    centralHdr.writeUInt32LE(crc, 16);
    centralHdr.writeUInt32LE(compBuf.length, 20);
    centralHdr.writeUInt32LE(rawBuf.length, 24);
    centralHdr.writeUInt16LE(nameBuf.length, 28);
    centralHdr.writeUInt16LE(0, 30);
    centralHdr.writeUInt16LE(0, 32);
    centralHdr.writeUInt16LE(0, 34);
    centralHdr.writeUInt16LE(0, 36);
    centralHdr.writeUInt32LE(0, 38);
    centralHdr.writeUInt32LE(offset, 42);

    centralParts.push(centralHdr, nameBuf);
    offset += localHdr.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function escXml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIdx) {
  let n = colIdx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildSheetXml(headers, rows) {
  const allRows = [headers, ...rows];
  const rowXml = allRows.map((row, rIdx) => {
    const rNum = rIdx + 1;
    const styleAttr = rIdx === 0 ? ' s="1"' : '';
    const cells = row.map((cell, cIdx) => {
      const ref = `${colLetter(cIdx)}${rNum}`;
      if (cell === null || cell === undefined || cell === '') {
        return `<c r="${ref}"${styleAttr}/>`;
      }
      if (typeof cell === 'number' && Number.isFinite(cell) && rIdx > 0) {
        return `<c r="${ref}"${styleAttr}><v>${cell}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${escXml(cell)}</t></is></c>`;
    }).join('');
    return `<row r="${rNum}">${cells}</row>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

// Build the 5 tables matching sync-feishu.mjs column names
const sheets = [
  {
    name: '好物主表',
    headers: [
      '好物ID', '好物名称', '上架状态', '方向', '品类',
      '最低价', '最高价', '预算档位', '窄缝限宽cm', '卡片角标',
      '一句话亮点', '买前留意简述', '买前留意详述', '搜索别名',
      '规格1名称', '规格1数值', '规格2名称', '规格2数值', '规格3名称', '规格3数值',
      '要点1', '要点2', '要点3',
      '适用房间', '筛选标签', '主图链接',
      '淘宝推广链接', '淘宝参考价', '淘宝优惠提示', '淘口令', '口令更新日期',
      '京东推广链接', '京东参考价', '京东优惠提示',
      '拼多多推广链接', '拼多多参考价', '拼多多优惠提示'
    ],
    rows: catalog.products.map(p => {
      const defaultKlDate = (catalog.siteMeta && catalog.siteMeta.updatedAt) || '2026-11-18';
      const tb = (p.channels || []).find(c => c.code === 'tb' || c.p === '淘宝') || {};
      const jd = (p.channels || []).find(c => c.code === 'jd' || c.p === '京东') || {};
      const pdd = (p.channels || []).find(c => c.code === 'pdd' || c.p === '拼多多') || {};
      const s1 = (p.specs && p.specs[0]) || ['', ''];
      const s2 = (p.specs && p.specs[1]) || ['', ''];
      const s3 = (p.specs && p.specs[2]) || ['', ''];
      const pts = p.points || [];
      return [
        p.id, p.nm, p.published === false ? '已下架' : '已上架',
        p.engine === 'mood' ? '心情回血' : '收纳理顺', p.cat,
        p.pr[0], p.pr[1], p.budget || 'mid',
        p.fitGapCm ?? '', p.badge || '',
        p.brief || '', p.warn || '', p.notFor || '', p.alias || '',
        s1[0], s1[1], s2[0], s2[1], s3[0], s3[1],
        pts[0] || '', pts[1] || '', pts[2] || '',
        (p.rooms || []).join(','), (p.tags || []).join(','), p.img || '',
        tb.url || '', tb.price ?? '', tb.coupon || '', tb.kl || '', tb.kl ? (tb.klUpdatedAt || defaultKlDate) : '',
        jd.url || '', jd.price ?? '', jd.coupon || '',
        pdd.url || '', pdd.price ?? '', pdd.coupon || ''
      ];
    })
  },
  {
    name: '困扰场景表',
    headers: ['大类编码', '大类名称', '大类图标', '方向', '大类简介', '小场景编码', '小场景标题', '卡片短句摘要', '整理思路详述', '关联好物ID', '场景配图链接'],
    rows: (catalog.majorScenarios || []).flatMap(m =>
      (m.subs || []).map(sub => [
        m.code, m.shortName, m.icon, m.engine === 'mood' ? '心情回血' : '收纳理顺', m.desc,
        sub.subCode, sub.short, sub.tagLine || '', sub.doLine || '', (sub.items || []).join(','), sub.img || ''
      ])
    )
  },
  {
    name: '房间角落表',
    headers: ['房间标识', '房间名称', '空间标签', '房间简介', '房间买前留意', '角落序号', '角落名称', '角落布置建议', '关联好物ID', '房间配图链接'],
    rows: (catalog.rooms || []).flatMap(r =>
      (r.corners || []).map((c, idx) => [
        r.slug, r.nm, r.badge || '', r.brief || '', r.note || '',
        idx + 1, c.nm, c.note || '', (c.items || []).join(','), r.img || ''
      ])
    )
  },
  {
    name: '专题清单表',
    headers: ['专题标识', '专题标签', '专题标题', '专题导语', '关联好物ID', '布置步骤1', '布置步骤2', '布置步骤3', '封面图链接'],
    rows: (catalog.topics || []).map(tp => {
      const st = tp.steps || [];
      return [tp.slug, tp.tag, tp.ttl, tp.desc, (tp.items || []).join(','), st[0] || '', st[1] || '', st[2] || '', tp.img || ''];
    })
  },
  {
    name: '避坑参考表',
    headers: ['易闲置品类', '提示标签', '常见物理局限说明', '替代好物ID'],
    rows: (catalog.avoidNotes || []).map(a => [a.nm, a.tagText, a.why, a.altId])
  }
];

const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`;

const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets.map((s, i) => `<sheet name="${escXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('\n    ')}
  </sheets>
</workbook>`;

const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Microsoft YaHei"/></font>
    <font><b/><sz val="11"/><name val="Microsoft YaHei"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;

const zipEntries = [
  { name: '[Content_Types].xml', content: contentTypesXml },
  { name: '_rels/.rels', content: rootRelsXml },
  { name: 'xl/workbook.xml', content: workbookXml },
  { name: 'xl/_rels/workbook.xml.rels', content: wbRelsXml },
  { name: 'xl/styles.xml', content: stylesXml },
  ...sheets.map((s, i) => ({
    name: `xl/worksheets/sheet${i + 1}.xml`,
    content: buildSheetXml(s.headers, s.rows)
  }))
];

fs.mkdirSync(OUT_DIR, { recursive: true });
const outPath = path.join(OUT_DIR, '理物间_飞书多维表格一键导入总表.xlsx');
fs.writeFileSync(outPath, buildZip(zipEntries));
console.log(`✓ Generated ${outPath} (5 sheets in 1 Excel file)`);
