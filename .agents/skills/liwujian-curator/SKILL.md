---
name: liwujian-curator
description: >-
  Use this skill whenever selecting, researching, auditing, or binding affiliate links
  for home organization and lifestyle products in the Liwujian (理物间) project.
  Enforces multi-source cross-validation, strict minimalist choice limits (2-4 non-overlapping
  items per sub-scenario), physical room/material compatibility checks, and Taobao/JD/PDD monetization binding.
---

# 理物间 · 四员工多源克制选品与自动转链规范

本技能将「理物间」的核心选品哲学固化为四步标准作业程序（SOP），确保每一次扩品都做到**多信源验证、少而精不纠结、房间场景零错配、收益链接稳闭环**。

---

## 核心选品铁律：「少而精 · 1+1+1 零重叠法则」

每个细分问题小场景（`subCode`，如 `S01_1`）及房间细分角落（`corner`）关联的商品数量**严格控制在 2–4 件（黄金值为 3 件）**，严禁堆砌同类同质化商品制造选择困难：

1. **槽位 1：主力首选款（1 件）** —— 解决该场景 80% 普通家庭需求、性价比与耐用度最均衡的唯一代表作。
2. **槽位 2：受限条件替代款（0–1 件）** —— 仅当存在明确物理边界互斥时才设立（例如：主力款需贴光面瓷砖，替代款专为不能粘贴的乳胶漆/窄缝环境准备），并一句话写清“什么情况选 A、什么情况选 B”。
3. **槽位 3：动线互补搭档款（1–2 件）** —— 优先**复用库内已有好物 ID**（如配齐防潮除湿卡、收纳盘），不重复新造同质化单品。
4. **反向拔草槽（按需写入 `avoidNotes`）** —— 将调研中发现的高频翻车网红款写入避坑参考，强化信任感。

---

## 四员工全流程执行步骤

### 步骤 1（1号选品员）：多信息源交叉寻源（拒绝单一博主偏见）
对目标生活困扰场景，至少交叉核对 **3 类独立信息源**：
- **硬核评测与参数源**：什么值得买（SMZDM）众测长文、“不值”投票理由、知乎/B站横评实测；
- **真实居住痛点源**：好好住 / 一兜糖屋主入住半年以上复盘贴、多账号高频共性单品；
- **售后翻车差评源**：京东追评/中差评、淘宝「问大家」真实退货槽点；
- **源头材质成本源**：1688 产业带工厂页（核实钢板厚度 mm、塑料克重 g、PET/PP/ABS 真实材质）。

### 步骤 2（2号采购算账员）：三大联盟选店比价与收益转链
- 仅在 **淘宝/天猫、京东、拼多多** 三大支持站外 CPS 返佣的平台选品（小红书商品链接不支持站外网页分佣，不放入网站购买按钮）。
- 优选店铺评分 ≥ 4.8、评价真实、价格稳定的链接，通过 [sync-affiliate-links.mjs](../../../scripts/sync-affiliate-links.mjs) 绑定带个人 `PID` 的推广短链与淘口令。

### 步骤 3（3号毒舌质检员）：去滤镜撰写与房间场景防呆校验
- 禁用“ins风、绝绝子、仙女必备、大容量神器”等软广词；
- 必填 `warn`（≤18字卡片提醒）与 `notFor`（详细物理劝退条件，必须含具体毫米/厘米数字、墙面材质或养宠/儿童边界）；
- 核对适用房间白名单（`entry`, `living`, `kitchen`, `bedroom`, `closet`, `vanity`, `desk`, `bath`, `balcony`, `window`），严禁将天然实木、纸板内衬、普通易锈铁艺分入 `bath`（卫生间）。

### 步骤 4（4号库管员）：运行自动化质检与入库构建
每次新增草稿或修改目录后，必须运行以下命令验证通过：
1. 质检草稿或主库：`node scripts/audit-catalog.mjs`（或带 `--draft <path>` 参数校验候选草稿）
2. 编译生产静态包与飞书模板：`npm run build && npm run export:csv && npm test`
