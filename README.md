# 理物间 (Liwujian) — 生产级公网上线与运营手册

本项目是**「理物间」**的正式生产工程，采用 **Cloudflare Pages（全球 CDN + 边缘云函数）+ 飞书多维表格（无代码内容管理）+ GitHub 自动发布** 架构，**零服务器月租、免买云主机**，个人即可轻松长期运营。

---

## 一、目录结构说明

- `src/`：网站前端源码与主数据源 `src/data/catalog.json`
- `functions/`：Cloudflare Pages 原生无服务器接口（上线后自动生效）
  - `GET /api/go`：电商推广链接 302 跳转 + **微信内点淘宝自动切换为淘口令卡片**（防微信白屏拦截）+ 点击统计
  - `POST /api/share` & `GET /s/:code`：礼单短链生成与微信分享卡片动态标题注入
  - `GET /api/stats`：月度好物外跳点击量统计查看接口
- `feishu-templates/`：**已预填全部初始数据的 5 张 CSV 模板**，可直接一键导入飞书多维表格
- `scripts/`：零外部依赖构建脚本（`build.mjs`）、飞书同步脚本（`sync-feishu.mjs`）、本地预览服务器（`dev-server.mjs`）
- `.github/workflows/feishu-sync.yml`：GitHub Actions 自动拉取飞书最新数据并触发网站重发

---

## 二、4 步正式上线实操流程（腾讯云域名 + Cloudflare + 飞书）

### 第 1 步：将代码推送到你的 GitHub（`ted9676`）并接入 Cloudflare Pages（约 5 分钟）

1. **登录本机 GitHub 并推送仓库**（若尚未推送）：
   ```powershell
   cd C:\Users\25633\.gemini\antigravity\scratch\liwujian
   gh auth login
   gh repo create liwujian --public --source=. --remote=origin --push
   ```
   *(如果更喜欢私有仓库，把 `--public` 改为 `--private` 即可，Cloudflare Pages 同样免费支持私有仓库！)*

2. **在 Cloudflare 一键连接上线**：
   - 登录 [Cloudflare 控制台](https://dash.cloudflare.com/) → 左侧菜单 **Workers & Pages（计算与 Pages）** → **Create（创建）** → 切换到 **Pages** 标签 → **Connect to Git（连接到 Git）**。
   - 授权你的 GitHub 账号 `ted9676`，选中 `liwujian` 仓库。
   - 在构建设置页填写两项：
     - **Build command（构建命令）**：`npm run build`
     - **Build output directory（构建输出目录）**：`public`
   - 点击 **Save and Deploy**。等待约 15 秒，你就会立即获得一个免费的公网测试网址（形如 `https://liwujian.pages.dev`），**此时全网用户已经可以点击访问！**

---

### 第 2 步：在腾讯云买域名并交给 Cloudflare 解析（避坑关键点）

1. **去 [腾讯云域名注册](https://dnspod.cloud.tencent.com/) 挑域名**：
   - **后缀建议**：优先选 **`.com`**（如 `liwujian.com` / `getliwujian.com` / `liwujian.shop`）。
   - **重要避坑**：在腾讯云买完域名后，只需完成**「域名实名认证」**（上传身份证，约 15~30 分钟自动审核通过）；因为网站托管在 Cloudflare Pages，**不需要购买国内云服务器，也不需要走漫长的 ICP 网站备案**即可直接解析上线！
2. **把域名添加到 Cloudflare**：
   - 在 Cloudflare 控制台左侧点 **Websites（网站）→ Add a domain（添加域）**，输入刚买的域名，选底部的 **Free（$0 免费计划）**。
   - Cloudflare 会给你 **2 个名称服务器地址**（形如 `xxx.ns.cloudflare.com` 和 `yyy.ns.cloudflare.com`）。
3. **回腾讯云修改 DNS 服务器**：
   - 打开腾讯云 **我的域名 → 点击你的域名 → DNS 解析 / 修改 DNS 服务器**，改为「自定义 DNS」，填入上面那 2 个 Cloudflare 地址并保存（通常 5~30 分钟全球生效）。
4. **绑定到你的理物间网页 & 开启 HTTPS**：
   - 回到 Cloudflare **Workers & Pages → 点击 `liwujian` 项目 → Custom domains（自定义域）→ Set up a custom domain**，填入 `liwujian.com` 和 `www.liwujian.com`，一键自动配好免费 HTTPS 证书！
   - **必看防死循环设置**：进入 Cloudflare 该域名的 **SSL/TLS → Overview**，确保加密模式选为 **Full（完全）**。

---

### 第 3 步：5 分钟把商品库搬进「飞书多维表格」

我们已经把站内全部 36 件好物、44 个困扰场景、10 个房间、5 个专题整理成了标准表格文件，**你不需要手动建列**：

1. 打开飞书 → **云文档 → 新建 → 多维表格** → 点击左上角表名旁的 `+` 号 → 选择 **「导入 Excel / CSV」**。
2. 依次选择本项目 `feishu-templates/` 文件夹下的 `01_好物主表_products.csv`（以及按需导入 `04_专题清单表_topics.csv`、`05_避坑参考表_avoid.csv`）。
3. **打通自动同步（只需配置一次）**：
   - 打开 [飞书开放平台](https://open.feishu.cn/app) → **创建企业自建应用**（个人飞书免费创建团队即可使用）→ 在「凭证与基础信息」复制 `App ID` 和 `App Secret`。
   - 在应用左侧「权限管理」搜索并开通 **`bitable:app:readonly`（查看、评论和导出多维表格）** 权限，点击顶部「创建版本并发布」（自建应用秒过）。
   - 回到你的飞书多维表格网页右上角点击 **`···` → 更多 → 添加文档应用**，搜到刚建的应用并添加为「可阅读」。
   - 看浏览器地址栏：`https://xxx.feishu.cn/base/【这串是FEISHU_BITABLE_TOKEN】?table=【这串是FEISHU_TABLE_PRODUCTS】`。
   - 打开你的 GitHub 仓库 → **Settings → Secrets and variables → Actions → New repository secret**，填入这 4 个值：
     - `FEISHU_APP_ID`
     - `FEISHU_APP_SECRET`
     - `FEISHU_BITABLE_TOKEN`
     - `FEISHU_TABLE_PRODUCTS`
4. **以后怎么上新或下架？**
   - 直接在飞书表格里改价格、新增一行好物，或把「上架状态」改成 `已下架`。
   - 打开 GitHub 仓库的 **Actions → Sync Feishu Bitable Catalog → 点击 Run workflow**（或每天早上 6 点自动同步），约 20 秒线上网页自动更新完毕！

---

### 第 4 步：填入真实返利推广链接与口令

1. 注册以下官方联盟平台（个人均可免费注册提现）：
   - **淘宝 / 天猫**：[淘宝联盟 App](https://pub.alimama.com/) → 搜对应好物 → 点「分享赚」获取 **短链接**（填入飞书表 `淘宝推广链接` 列）和 **淘口令**（填入 `淘口令` 列）。
   - **京东**：[京粉 App / 京东联盟](https://union.jd.com/) → 获取 `https://u.jd.com/...` 推广短链，填入飞书表 `京东推广链接` 列。
   - **拼多多**：[多多进宝](https://jinbao.pinduoduo.com/) → 获取推广短链，填入飞书表 `拼多多推广链接` 列。
2. **智能兜底机制**：
   - 如果某件好物你已经填了 `淘宝推广链接`，用户点击时 `/api/go` 会直接 302 跳转到你的专属返利链接；在微信内点开淘宝则自动弹出你的专属淘口令卡片！
   - 如果某件好物你还没来得及填推广链接，系统会自动平滑跳转到对应电商的商品搜索页，**永远不会出现死链报错**。

---

## 三、本地常用命令（供本机预览调试）

```powershell
# 本地启动完整网站 + 云函数模拟预览（浏览器打开 http://localhost:8788）
npm run dev

# 执行生产构建校验
npm run build

# 运行全套自动化测试
npm test
```
