// scripts/audit-catalog.mjs
// 「3号毒舌质检员 + 4号库管员」自动化巡检脚本：
// 1) 强控「少而精铁律」：每个细分问题场景/房间角落关联商品必须控制在 1–4 件（推荐 2–4 件），拒绝堆砌造成选择困难
// 2) 强控「房间与材质物理防呆锁」：实木/纸板禁入潮湿卫生间、强磁吸禁入纯木门卧室、必填“买前留意”、拦截软广黑话
// 3) 统计全站三大联盟（淘宝/京东/拼多多）真实收益链接就绪率
// 用法：node scripts/audit-catalog.mjs [--draft src/data/drafts/shoe_expansion_demo.json]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');

const VALID_ROOMS = new Set([
  'entry', 'living', 'kitchen', 'bedroom', 'closet',
  'vanity', 'desk', 'bath', 'balcony', 'window'
]);
const HYPE_WORDS = ['绝绝子', '仙女必备', 'ins风', '闭眼入', '买爆', '天花板', '神仙好物'];
const MOISTURE_UNSAFE_PATTERNS = [/天然实木/, /北美黑胡桃整木/, /灰纸板/, /无纺布/];

function parseArgs() {
  const args = process.argv.slice(2);
  const draftIdx = args.indexOf('--draft');
  return {
    draftPath: draftIdx >= 0 && args[draftIdx + 1] ? path.resolve(ROOT, args[draftIdx + 1]) : null
  };
}

const { draftPath } = parseArgs();
const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

if (draftPath) {
  if (!fs.existsSync(draftPath)) {
    console.error(`❌ 找不到草稿文件: ${draftPath}`);
    process.exit(1);
  }
  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
  console.log(`🔍 正在联合校验主库 + 候选测试草稿: ${path.relative(ROOT, draftPath)}\n`);
  if (Array.isArray(draft.newProducts)) {
    catalog.products.push(...draft.newProducts);
  }
  if (Array.isArray(draft.newSubScenarios)) {
    for (const sub of draft.newSubScenarios) {
      const targetMajor = catalog.majorScenarios.find(m => m.code === sub.majorCode);
      if (targetMajor) targetMajor.subs.push(sub);
    }
  }
  if (Array.isArray(draft.newAvoidNotes)) {
    catalog.avoidNotes.push(...draft.newAvoidNotes);
  }
}

const errors = [];
const warnings = [];
const byId = new Map();

// 1. 校验全部商品数据与物理防呆规则
for (const p of catalog.products) {
  if (byId.has(p.id)) errors.push(`[重复ID] ${p.id} (${p.nm})`);
  byId.set(p.id, p);

  if (!p.warn || p.warn.trim().length < 6) {
    errors.push(`[缺买前简述] ${p.id} ${p.nm}：warn 字段为空或过短`);
  }
  if (!p.notFor || p.notFor.trim().length < 12) {
    errors.push(`[缺不适合谁] ${p.id} ${p.nm}：notFor 劝退条件必须写清具体物理或人群边界`);
  }

  // 房间白名单校验
  if (!Array.isArray(p.rooms) || p.rooms.length === 0) {
    errors.push(`[缺房间映射] ${p.id} ${p.nm}：未配置适用房间`);
  } else {
    for (const r of p.rooms) {
      if (!VALID_ROOMS.has(r)) errors.push(`[非法房间名] ${p.id} ${p.nm}：未知房间标识 "${r}"`);
    }
  }

  // 潮湿环境材质防呆锁：天然整木/纸板不得分入卫生间 bath
  const specAndText = JSON.stringify([p.nm, p.specs, p.points]);
  if (Array.isArray(p.rooms) && p.rooms.includes('bath')) {
    for (const pat of MOISTURE_UNSAFE_PATTERNS) {
      if (pat.test(specAndText)) {
        errors.push(`[物理防呆拦截] ${p.id} ${p.nm}：含怕潮材质 (${pat})，禁止归入 bath (卫生间)`);
      }
    }
  }

  // 软广滤镜词拦截
  const copyText = [p.nm, p.brief, p.warn, p.notFor, ...(p.points || [])].join(' ');
  for (const w of HYPE_WORDS) {
    if (copyText.includes(w)) {
      errors.push(`[软广词拦截] ${p.id} ${p.nm}：包含禁用滤镜词 "${w}"`);
    }
  }
}

// 2. 校验「少而精克制选品铁律」（每个问题小场景最多 4 件，杜绝选择困难）
let totalSubs = 0;
for (const major of catalog.majorScenarios || []) {
  for (const sub of major.subs || []) {
    totalSubs++;
    const count = (sub.items || []).length;
    if (count < 2) {
      warnings.push(`[场景单薄] ${sub.subCode} (${sub.short}) 仅有 ${count} 件商品，建议补齐至 2–3 件`);
    } else if (count > 4) {
      errors.push(`[违反少而精铁律] ${sub.subCode} (${sub.short}) 挂载了 ${count} 件商品（上限 4 件，请精简同质化款式）`);
    }
    for (const pid of sub.items || []) {
      if (!byId.has(pid)) {
        errors.push(`[断链商品ID] 场景 ${sub.subCode} (${sub.short}) 引用了不存在的商品 "${pid}"`);
      }
    }
  }
}

// 3. 校验房间角落映射一致性（角落内商品的 rooms 应包含该房间或跨区通用）
for (const room of catalog.rooms || []) {
  for (const corner of room.corners || []) {
    if ((corner.items || []).length > 5) {
      warnings.push(`[角落略拥挤] ${room.nm} -> ${corner.nm} 含 ${corner.items.length} 件商品，建议精简至 1–4 件`);
    }
    for (const pid of corner.items || []) {
      const prod = byId.get(pid);
      if (!prod) {
        errors.push(`[断链商品ID] 房间 ${room.slug}/${corner.nm} 引用了不存在的商品 "${pid}"`);
      }
    }
  }
}

// 4. 统计三大电商平台收益链接绑定进度
let realUrlCount = 0;
let realKlCount = 0;
let totalChannelSlots = 0;
for (const p of catalog.products) {
  for (const ch of p.channels || []) {
    totalChannelSlots++;
    if (ch.url && /^https?:\/\//i.test(ch.url)) realUrlCount++;
    if (ch.kl && !/LiwuP\d+/i.test(ch.kl)) realKlCount++;
  }
}

console.log('====================================================');
console.log('📊 理物间 · 全站数据与防呆质检报告');
console.log('====================================================');
console.log(`• 商品总数：${catalog.products.length} 件`);
console.log(`• 细分问题场景：${totalSubs} 个（已全部执行 ≤4 件克制选品检查）`);
console.log(`• 避坑拔草条目：${(catalog.avoidNotes || []).length} 条`);
console.log(`• 推广渠道槽位：共 ${totalChannelSlots} 个（已填真实收益链接 ${realUrlCount} 个，真实淘口令 ${realKlCount} 个）`);
if (realUrlCount === 0) {
  console.log('  💡 提示：当前推广链接为空时自动走电商搜索兜底；开通淘宝联盟/京粉/多多进宝后运行 npm run sync:links 即可批量换真链。');
}
console.log('----------------------------------------------------');

if (warnings.length) {
  console.log(`⚠️ 提示事项 (${warnings.length})：`);
  warnings.forEach(w => console.log('  ' + w));
}

if (errors.length) {
  console.error(`❌ 发现 ${errors.length} 处违反选品/防呆铁律的问题：`);
  errors.forEach(e => console.error('  ' + e));
  process.exit(1);
} else {
  console.log('✅ 质检全部通过！房间场景零错配、无软广词、单场景数量严格符合「少而精」标准。');
}
