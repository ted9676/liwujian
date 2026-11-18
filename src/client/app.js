/* 理物间 (Liwujian) — Production Client Application */
const __CAT = (typeof window !== 'undefined' && window.__LIWUJIAN_CATALOG__) ? window.__LIWUJIAN_CATALOG__ : {};
const SITE_META = __CAT.siteMeta || { name: '理物间', tagline: '理顺空间，也挑好礼', verifiedMonth: '2026.11' };
const PRODUCTS = (__CAT.products || []).filter(p => p.published !== false);
const HOTSPOTS = (__CAT.hotspots || []).filter(h => !h.pid || PRODUCTS.some(p => p.id === h.pid));
const TOPICS = __CAT.topics || [];
const AVOID_NOTES = __CAT.avoidNotes || [];
const MAJOR_SCENARIOS = __CAT.majorScenarios || [];
const ROOMS = __CAT.rooms || [];
const FINDER_CONFIG = __CAT.finderConfig || { goals: [], constraints: [] };

const CLOUD_ENDPOINTS = {
  redirect: '/api/go',   // 轻量云函数1：按商品ID+渠道+来源场景记录归因并动态拼装淘京拼推广位
  share: '/api/share'    // 轻量云函数2：长清单短码映射与礼单访问统计
};
const VERIFIED_MONTH = SITE_META.verifiedMonth || '2026.11';

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fallbackSvg(title, kind) {
  const t = String(title || '');
  if (t.includes('热区')) {
    const heroSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 610'>
      <defs>
        <linearGradient id='wall' x1='0' y1='0' x2='0' y2='1'><stop offset='0%' stop-color='#F5EDE2'/><stop offset='100%' stop-color='#E8DDD0'/></linearGradient>
        <radialGradient id='glow' cx='76%' cy='42%' r='34%'><stop offset='0%' stop-color='#FFCF87' stop-opacity='0.76'/><stop offset='100%' stop-color='#FFCF87' stop-opacity='0'/></radialGradient>
      </defs>
      <rect width='800' height='610' fill='url(#wall)'/>
      <rect y='440' width='800' height='170' fill='#D9CBB8'/>
      <rect x='60' y='80' width='210' height='245' rx='8' fill='#FFFDF9' stroke='#C9B9A6' stroke-width='6'/>
      <line x1='165' y1='80' x2='165' y2='325' stroke='#C9B9A6' stroke-width='5'/>
      <rect x='50' y='325' width='230' height='28' rx='6' fill='#CBB69D'/>
      <rect x='250' y='338' width='320' height='132' rx='22' fill='#DFD4C4' stroke='#C7B8A3' stroke-width='3'/>
      <path d='M305 338 q85 36 180 6 l24 108 q-100 18 -204 -8 z' fill='#FBF7F0' opacity='0.95'/>
      <rect x='190' y='438' width='190' height='16' rx='6' fill='#7A543B'/>
      <circle cx='615' cy='255' r='195' fill='url(#glow)'/>
      <rect x='585' y='332' width='115' height='132' rx='10' fill='#9D7051'/>
      <path d='M608 262 q35 -40 70 0 z' fill='#E08A55'/>
      <rect x='635' y='262' width='16' height='48' rx='6' fill='#F6E7D8'/>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(heroSvg);
  }
  const isMood = kind === 'mood';
  const bg1 = isMood ? '#FBF3EE' : '#EEF4F1';
  const bg2 = isMood ? '#F2E2D8' : '#DCE9E3';
  const fg = isMood ? '#B85D43' : '#2B4C43';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'>
    <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='${bg1}'/><stop offset='100%' stop-color='${bg2}'/></linearGradient></defs>
    <rect width='400' height='400' fill='url(#g)'/>
    <circle cx='200' cy='180' r='78' fill='#FFFDF9' opacity='0.84'/>
    <rect x='145' y='146' width='110' height='72' rx='12' fill='none' stroke='${fg}' stroke-width='3.5'/>
    <line x1='145' y1='174' x2='255' y2='174' stroke='${fg}' stroke-width='2.5'/>
    <text x='200' y='298' text-anchor='middle' font-family='PingFang SC, Microsoft YaHei, sans-serif' font-size='16.5' font-weight='600' fill='${fg}'>${esc(t)}</text>
    <text x='200' y='324' text-anchor='middle' font-family='PingFang SC, Microsoft YaHei, sans-serif' font-size='12' fill='#8C8479'>理物间 · 好物示意</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function buildSpecDiagramSvg(p) {
  const isMood = p.engine === 'mood';
  const accent = isMood ? '#B85D43' : '#2B4C43';
  const soft = isMood ? '#F7EAE4' : '#E6EFEA';
  const rows = (p.specs || []).map((kv, idx) => {
    const y = 128 + idx * 74;
    return `
      <rect x='44' y='${y}' width='512' height='58' rx='10' fill='#FFFFFF' stroke='#E6DFD5'/>
      <text x='66' y='${y+35}' font-family='PingFang SC, sans-serif' font-size='14' fill='#8C8479'>${esc(kv[0])}</text>
      <text x='188' y='${y+35}' font-family='PingFang SC, sans-serif' font-size='15' font-weight='600' fill='#22201D'>${esc(kv[1])}</text>
    `;
  }).join('');

  const cardHeader = isMood ? '理物间 · 实物材质与打理核验卡' : '理物间 · 安装尺寸与适配核验卡';
  const pointHeader = isMood ? '感官与打理要点' : '结构与承重特点';
  const warnHeader = isMood ? '养护与环境留意' : '不适用安装条件';

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600'>
    <rect width='600' height='600' fill='#FAF7F2'/>
    <rect x='24' y='24' width='552' height='552' rx='18' fill='${soft}' opacity='0.4' stroke='${accent}' stroke-width='1.5' stroke-dasharray='6 4'/>
    <text x='44' y='72' font-family='PingFang SC, sans-serif' font-size='13' font-weight='600' fill='${accent}'>${cardHeader}（${VERIFIED_MONTH} 核验）</text>
    <text x='44' y='104' font-family='Songti SC, Georgia, serif' font-size='20' font-weight='700' fill='#22201D'>${esc(p.nm.slice(0, 22))}</text>
    ${rows}
    <rect x='44' y='362' width='512' height='84' rx='12' fill='#FFFFFF' stroke='#E6DFD5'/>
    <text x='64' y='392' font-family='PingFang SC, sans-serif' font-size='13' font-weight='600' fill='${accent}'>${pointHeader}</text>
    <text x='64' y='420' font-family='PingFang SC, sans-serif' font-size='13.5' fill='#57524A'>${esc((p.points && p.points[0] || p.brief).slice(0, 34))}</text>
    <rect x='44' y='464' width='512' height='84' rx='12' fill='#F4EFE8'/>
    <text x='64' y='494' font-family='PingFang SC, sans-serif' font-size='13' font-weight='600' fill='#5C3D28'>${warnHeader}</text>
    <text x='64' y='522' font-family='PingFang SC, sans-serif' font-size='13.5' fill='#5C3D28'>${esc(p.warn)}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

const STORAGE_KEY = 'liwujian_v6_wishlist';
const DEFAULT_TITLES = new Set([
  '我的日常整理与心意礼单',
  '我的日常整理清单',
  '角落微改造参考清单',
  '送你的新居心意礼单',
  '书桌与入户日常清单'
]);

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return {
        cart: new Set(Array.isArray(d.cart) ? d.cart : []),
        unchecked: new Set(Array.isArray(d.unchecked) ? d.unchecked : []),
        listTitle: d.listTitle || '我的日常整理与心意礼单',
        customTitleEdited: Boolean(d.customTitleEdited)
      };
    }
  } catch (e) {}
  return { cart: new Set(), unchecked: new Set(), listTitle: '我的日常整理与心意礼单', customTitleEdited: false };
}
function savePersisted() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      cart: [...state.cart],
      unchecked: [...state.unchecked],
      listTitle: state.listTitle,
      customTitleEdited: state.customTitleEdited
    }));
  } catch (e) {}
}

const persisted = loadPersisted();
const state = {
  cart: persisted.cart,
  unchecked: persisted.unchecked,
  listTitle: persisted.listTitle,
  customTitleEdited: persisted.customTitleEdited,
  lastListHash: '#/',
  shareTpl: 'self', // 'self' | 'rental' | 'gift'
  heroVibe: 'day',  // 'day' | 'night'
  activeSpot: 'h1',
  // Scene Atlas state (#/issues)
  issueEngine: 'all', // 'all' | 'order' | 'mood'
  issueMajor: '',     // '' | 'S01'..'M05'
  // Topic detail per-item check state (allows deselecting already-owned items!)
  topicUnchecked: new Set(),
  // Catalog state
  catFilters: { engine: '', cat: '', budget: '', tags: [], maxWidth: '' },
  catSort: 'default',
  pdetTab: 'photo',
  // Inline / Modal 30s Finder
  finder: {
    step: 0, // 0: compact idle bar on hero, 1: Goal, 2: Constraints, 3: Budget, 4: Result
    goal: 'messy',
    constraints: [],
    budget: 'all'
  }
};

const byId = id => PRODUCTS.find(x => x.id === id);

function getMajorItems(major) {
  const s = new Set();
  major.subs.forEach(sub => sub.items.forEach(id => s.add(id)));
  return [...s].map(byId).filter(Boolean);
}

function getRoomItems(room) {
  const s = new Set();
  room.corners.forEach(c => c.items.forEach(id => s.add(id)));
  return [...s].map(byId).filter(Boolean);
}

function getCheckedCartItems() {
  return [...state.cart].filter(id => !state.unchecked.has(id)).map(byId).filter(Boolean);
}

function showToast(msg, actionLabel, actionFn) {
  const t = document.getElementById('toast');
  if (!t) return;
  if (actionLabel && typeof actionFn === 'function') {
    window._toastActionFn = actionFn;
    t.innerHTML = `<span>${esc(msg)}</span><button class="toast-act" onclick="if(window._toastActionFn)window._toastActionFn();document.getElementById('toast').classList.remove('show')">${esc(actionLabel)}</button>`;
  } else {
    t.textContent = msg;
  }
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.remove('show'), actionLabel ? 4200 : 2500);
}

function pulseCartBadge() {
  document.querySelectorAll('[data-cart-cnt]').forEach(el => {
    el.classList.remove('badge-pop');
    void el.offsetWidth;
    el.classList.add('badge-pop');
  });
}

/* Top Navigation: 首页 · 问题 · 房间 · 品类 · 专题 */
function renderTop(cur, opts) {
  if (opts && opts.giftMode) {
    return `
    <header class="topbar">
      <div class="wrap topbar-in" style="justify-content:space-between">
        <a href="#/" class="brand">
          <span class="brand-logo">理</span>
          <span class="brand-txt"><b>理物间</b><small>来自好友的心意备选礼单</small></span>
        </a>
        <a href="#/" class="btn sm">我也去逛逛理物间 →</a>
      </div>
    </header>`;
  }

  const navs = [
    ['/', '首页'],
    ['/issues', '问题'],
    ['/rooms', '房间'],
    ['/cats', '品类'],
    ['/topics', '专题']
  ];
  const cnt = state.cart.size;
  const cartItems = [...state.cart].map(byId).filter(Boolean);
  const lo = cartItems.reduce((s, x) => s + x.pr[0], 0);

  return `
  <header class="topbar">
    <div class="wrap topbar-in">
      <a href="#/" class="brand">
        <span class="brand-logo">理</span>
        <span class="brand-txt"><b>理物间</b><small>理顺日常，也挑好礼</small></span>
      </a>
      <nav class="nav">
        ${navs.map(([h, t]) => `<a href="#${h}" class="${cur===h?'on':''}">${t}</a>`).join('')}
      </nav>
      <div class="top-actions">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input id="globalSearch" placeholder="搜场景或好物：窄缝 / 梳妆 / 香薰 / 理线" oninput="onSearchInput(this.value)" onfocus="onSearchFocus(this.value)" onkeydown="onSearchKey(event)">
          <div class="search-drop" id="searchDrop"></div>
        </div>
        <button class="drawer-btn" onclick="toggleDrawer(true)">
          <span>心愿清单</span>
          <span class="cnt ${cnt===0?'zero':''}" data-cart-cnt>${cnt}</span>
        </button>
      </div>
    </div>
  </header>
  <button class="mob-cart-fab ${cnt>0?'has-items':''}" id="mobCartFab" onclick="toggleDrawer(true)">
    <span>心愿清单 <b data-cart-cnt>${cnt}</b> 件 · 约 ¥<span data-cart-lo>${lo}</span>起</span>
    <span style="color:#F2B89B;font-weight:600">打开 / 转礼单 →</span>
  </button>
  <nav class="mob-tabs">
    ${navs.map(([h, t]) => `<a href="#${h}" class="${cur===h?'on':''}"><span>${t}</span></a>`).join('')}
  </nav>`;
}

function renderFooter() {
  return `
  <footer class="footer">
    <div class="wrap">
      <div class="f-cols">
        <div>
          <b style="font-size:16px;font-family:var(--serif);color:var(--ink)">理物间 · 空间整理与日常好物</b>
          <p style="font-size:12.5px;color:var(--mute);margin-top:8px;line-height:1.75">
            一边理顺局促角落，一边挑选温润好礼。<br>每件好物均标明关键尺寸、打理成本与买前留意事项。
          </p>
        </div>
        <div><h5>收纳理顺</h5>
          ${MAJOR_SCENARIOS.filter(s=>s.engine==='order').map(s=>`<a href="#/issue/${s.code}">${esc(s.shortName)}</a>`).join('')}
        </div>
        <div><h5>心情回血</h5>
          ${MAJOR_SCENARIOS.filter(s=>s.engine==='mood').map(s=>`<a href="#/issue/${s.code}">${esc(s.shortName)}</a>`).join('')}
        </div>
        <div><h5>日常空间</h5>
          ${ROOMS.slice(0,6).map(r=>`<a href="#/room/${r.slug}">${esc(r.nm)}</a>`).join('')}
          <a href="#/rooms" style="color:var(--sage);font-weight:500">全部 10 个空间 →</a>
        </div>
        <div><h5>实用工具</h5>
          <a href="javascript:openFinderModal(1)">拿不准？3 步帮我挑</a>
          <a href="#/topics">专题搭配清单</a>
          <a href="#/avoid">常见选购避坑参考</a>
          <a href="#/about">关于理物间</a>
        </div>
      </div>
      <div style="margin-top:28px;padding-top:14px;border-top:1px solid var(--line);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--mute)">
        <span>站内部分电商链接含导购佣金，不影响客观规格与注意事项说明</span>
        <span>参考价随活动波动，以电商页面实时价格为准</span>
      </div>
    </div>
  </footer>`;
}

/* Dual-Mode Product Card (Order Hard-Constraint vs Mood Sensory Badge, Full-Card Clickable) */
function onCardClick(e, pid) {
  if (e.target.closest('button') || e.target.closest('a') || e.target.closest('input')) return;
  location.hash = '#/product/' + pid;
}

function renderProductCard(p, roleBadge, opts) {
  if (!p) return '';
  const inCart = state.cart.has(p.id);
  const isMood = p.engine === 'mood';
  const sensoryTxt = p.specs && p.specs[0] ? p.specs[0][1] : p.cat;
  const badgeHtml = isMood
    ? `<span class="pcard-spec-badge mood">✦ ${esc(sensoryTxt)}</span>`
    : (p.badge ? `<span class="pcard-spec-badge order">📏 ${esc(p.badge)}</span>` : '');

  const topicSlug = opts && opts.topicSlug ? opts.topicSlug : '';
  const isTopicChecked = topicSlug ? !state.topicUnchecked.has(topicSlug + ':' + p.id) : true;
  const topRightHtml = topicSlug
    ? `<button class="pcard-check ${isTopicChecked?'':'off'}" title="家里已有此单品可点击剔除，不计入上方整组预算" onclick="toggleTopicItem('${esc(topicSlug)}','${p.id}')">${isTopicChecked ? '✓ 包含此件' : '已剔除（已有）'}</button>`
    : (roleBadge ? `<span class="pcard-role">${esc(roleBadge)}</span>` : '');

  const eyebrowTxt = isMood
    ? `🕯️ ${esc(p.cat)} · 日常回血`
    : `📦 ${esc(p.cat)} · 顺手理顺`;

  return `
  <article class="pcard ${isMood?'mood-card':''} ${!isTopicChecked?'topic-off':''}" onclick="onCardClick(event, '${p.id}')">
    <div class="pcard-media-wrap">
      <a href="#/product/${p.id}">
        <img src="${p.img}" alt="${esc(p.nm)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,8))}','${p.engine}')">
      </a>
      ${badgeHtml}
      ${topRightHtml}
      <button class="pcard-qv" onclick="openQuickView('${p.id}', false)">快速看</button>
    </div>
    <div class="pcard-body">
      <div class="pcard-eyebrow">${eyebrowTxt}</div>
      <a href="#/product/${p.id}" class="pcard-title" title="${esc(p.nm)}">${esc(p.nm)}</a>
      <div class="pcard-brief">${isMood ? '✦ ' : ''}${esc(p.brief)}</div>
      <div class="pcard-note" title="买前留意：${esc(p.warn)}">留意 · ${esc(p.warn)}</div>
      <div class="pcard-foot">
        <div class="pcard-price">¥${p.pr[0]}–${p.pr[1]}</div>
        <button class="add-btn ${inCart?'in':''}" data-add-id="${p.id}" onclick="toggleItem('${p.id}', this)">
          ${inCart ? '✓ 已在清单' : '＋ 加入清单'}
        </button>
      </div>
    </div>
  </article>`;
}

/* =========================================================================
   30-Second Quick Finder (Compact on Hero, Expandable Inline or Modal)
   ========================================================================= */
function getFinderMatches() {
  const f = state.finder;
  const g = FINDER_CONFIG.goals.find(x => x.id === f.goal) || FINDER_CONFIG.goals[0];
  const baseSet = new Set(g.baseItems);
  const pool = [
    ...g.baseItems.map(byId).filter(Boolean),
    ...PRODUCTS.filter(p => !baseSet.has(p.id) && (g.engineHint === 'both' || p.engine === g.engineHint))
  ];
  let filtered = pool.filter(p => f.constraints.every(c => p.tags.includes(c)));
  if (f.budget !== 'all') filtered = filtered.filter(p => p.budget === f.budget);
  return { goalObj: g, exactList: filtered, fallbackList: pool.slice(0, 4) };
}

function renderFinderBody(mode) {
  const f = state.finder;
  const step = mode === 'modal' && f.step === 0 ? 1 : f.step;
  const { goalObj, exactList, fallbackList } = getFinderMatches();
  const picks = (exactList.length ? exactList : fallbackList).slice(0, 4);
  const dots = [1, 2, 3, 4].map(n => `<span class="finder-dot ${step===n?'on':''}"></span>`).join('');

  if (step === 0 || step === 1) {
    return `
      <div class="fade-in">
        <div class="finder-head">
          <div class="finder-ttl"><span>🧭 拿不准买哪件？点一下眼下最想改善的事</span></div>
          ${step === 1 ? `<div class="finder-dots">${dots}</div>` : ''}
        </div>
        <div class="finder-pills">
          ${FINDER_CONFIG.goals.map(g => `
            <button class="fpill" onclick="finderPickGoal('${g.id}', '${mode}')">
              <i>${g.icon}</i><span>${esc(g.shortTitle)}</span>
            </button>
          `).join('')}
        </div>
      </div>`;
  }

  if (step === 2) {
    return `
      <div class="fade-in">
        <div class="finder-head">
          <div class="finder-ttl"><span>② 家里有哪些实际情况？（可多选，也可跳过）</span></div>
          <div class="finder-dots">${dots}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:7px">
          ${FINDER_CONFIG.constraints.map(c => {
            const on = f.constraints.includes(c.id);
            return `
            <button class="fpill ${on?'sel':''}" onclick="finderToggleCon('${c.id}', '${mode}')">
              <i>${c.icon}</i><span>${on?'✓ ':''}${esc(c.title)}</span>
            </button>`;
          }).join('')}
        </div>
        <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center">
          <button style="font-size:12px;color:var(--mute)" onclick="finderSetStep(1, '${mode}')">← 重选方向</button>
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:12px;color:var(--mute)">符合 <b style="color:var(--sage)">${exactList.length}</b> 件</span>
            <button class="btn sm primary" onclick="finderSetStep(3, '${mode}')">下一步：选预算 →</button>
          </div>
        </div>
      </div>`;
  }

  if (step === 3) {
    return `
      <div class="fade-in">
        <div class="finder-head">
          <div class="finder-ttl"><span>③ 单件心理预算大概在哪个范围？</span></div>
          <div class="finder-dots">${dots}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:7px">
          ${FINDER_CONFIG.budgets.map(b => `
            <button class="fpill ${f.budget===b.id?'sel':''}" onclick="finderPickBudget('${b.id}', '${mode}')">
              <i>${b.icon}</i><span>${esc(b.title)}</span>
            </button>
          `).join('')}
        </div>
        <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center">
          <button style="font-size:12px;color:var(--mute)" onclick="finderSetStep(2, '${mode}')">← 上一步</button>
          <button class="btn sm terra" onclick="finderSetStep(4, '${mode}')">查看结果 →</button>
        </div>
      </div>`;
  }

  const lo = picks.reduce((s,x)=>s+x.pr[0],0), hi = picks.reduce((s,x)=>s+x.pr[1],0);
  return `
    <div class="fade-in">
      <div class="finder-head">
        <div class="finder-ttl"><span>${goalObj.icon} ${esc(goalObj.shortTitle)} · 推荐组合</span></div>
        <span class="num" style="font-size:13px;font-weight:700;color:var(--sage)">约 ¥${lo}–${hi}</span>
      </div>
      <div style="font-size:12px;color:var(--walnut);background:var(--linen);padding:5px 9px;border-radius:6px;margin-bottom:8px">${esc(goalObj.orderTip)}</div>
      <div class="inline-picks">
        ${picks.map((p, i) => `
          <div class="inline-pick">
            <a href="#/product/${p.id}" onclick="closeModal()"><img src="${p.img}" alt="${esc(p.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,4))}','${p.engine}')"></a>
            <div style="min-width:0">
              <a href="#/product/${p.id}" onclick="closeModal()" style="font-size:12.5px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${i+1}. ${esc(p.nm)}</a>
              <span class="num" style="font-size:11.5px;color:var(--mute)">¥${p.pr[0]}–${p.pr[1]}</span>
            </div>
            <button class="add-btn ${state.cart.has(p.id)?'in':''}" data-add-id="${p.id}" style="padding:3px 9px;font-size:11.5px" onclick="toggleItem('${p.id}', this)">${state.cart.has(p.id)?'✓':'＋'}</button>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px">
        <button style="font-size:12px;color:var(--mute)" onclick="state.finder.constraints=[];state.finder.budget='all';finderSetStep(0, '${mode}')">${mode==='modal'?'↺ 重新选择':'↺ 收起 / 重选'}</button>
        <div style="display:flex;gap:8px">
          <button class="btn sm" onclick="applyFinderToCatalog()">去品类库细筛 →</button>
          <button class="btn sm terra" onclick="addFinderPicks()">＋ 整组加清单</button>
        </div>
      </div>
    </div>`;
}

function syncFinders() {
  const heroBox = document.getElementById('heroFinderBox');
  if (heroBox) heroBox.innerHTML = renderFinderBody('hero');
  const modalBox = document.getElementById('modalFinderInner');
  if (modalBox) modalBox.innerHTML = renderFinderBody('modal');
}
function finderPickGoal(gid) { state.finder.goal = gid; state.finder.step = 2; syncFinders(); }
function finderToggleCon(cid) {
  const arr = state.finder.constraints;
  const idx = arr.indexOf(cid);
  if (idx > -1) arr.splice(idx, 1); else arr.push(cid);
  syncFinders();
}
function finderPickBudget(bid) { state.finder.budget = bid; state.finder.step = 4; syncFinders(); }
function finderSetStep(st) { state.finder.step = st; syncFinders(); }
function addFinderPicks() {
  const { exactList, fallbackList, goalObj } = getFinderMatches();
  const picks = (exactList.length ? exactList : fallbackList).slice(0, 4);
  closeModal();
  addBatch(picks.map(x => x.id), goalObj.shortTitle + '清单');
}
function applyFinderToCatalog() {
  const f = state.finder;
  const g = FINDER_CONFIG.goals.find(x => x.id === f.goal) || FINDER_CONFIG.goals[0];
  state.catFilters = {
    engine: g.engineHint === 'both' ? '' : g.engineHint,
    cat: '',
    budget: f.budget === 'all' ? '' : f.budget,
    tags: [...f.constraints],
    maxWidth: ''
  };
  closeModal();
  location.hash = '#/cats';
}

/* =========================================================================
   1. 首页 (Warm Domestic Sanctuary + 日夜双景切换 + 下班回血角落剧场)
   ========================================================================= */
const NIGHT_HOTSPOTS = [
  { id: 'n1', pid: 'p10', x: 44, y: 68, lbl: '手捏粗陶热茶杯', desc: '温润芝麻釉包裹热饮，捧在掌心一天的紧绷慢慢松开', to: '#/product/p10', cta: '看这只杯子 →', flip: false },
  { id: 'n2', pid: 'p04', x: 58, y: 56, lbl: '雨后无花果扩香', desc: '植物醇淡雅青草奶绿香，推门就是雨后庭院的清润呼吸', to: '#/product/p04', cta: '看这款香氛 →', flip: false },
  { id: 'n3', pid: 'p02', x: 78, y: 35, lbl: '22:00 柔和暖光', desc: '关掉刺眼惨白吸顶灯，用 2700K 暖黄光晕接住睡前两小时', to: '#/issue/M01/M01_1', cta: '看柔和光影方案 →', flip: true }
];

function selectHeroVibe(vibe) {
  state.heroVibe = vibe;
  state.activeSpot = vibe === 'night' ? 'n1' : 'h1';
  const stage = document.getElementById('heroSceneStage');
  if (stage) stage.innerHTML = renderHeroSceneInner();
}

function renderHeroSceneInner() {
  const isNight = state.heroVibe === 'night';
  const activePool = isNight
    ? NIGHT_HOTSPOTS.filter(h => !h.pid || PRODUCTS.some(p => p.id === h.pid))
    : HOTSPOTS;
  const spot = activePool.find(h => h.id === state.activeSpot) || activePool[0];
  const spotProd = (spot && byId(spot.pid)) || PRODUCTS[0];
  const heroImgSrc = isNight ? './media/mood-sanctuary.jpg' : './media/hero-living.jpg';
  const noteTxt = isNight
    ? '🌙 22:00 关掉惨白主灯 · 点击圆点看回血小物'
    : '☀️ 16:30 窗边清爽日常 · 点击圆点看同款搭配';

  return `
    <div class="scene-vibe-bar">
      <div class="vibe-tabs">
        <button class="vibe-tab ${!isNight?'on':''}" onclick="selectHeroVibe('day')">☀️ 午后理顺 · 窗边日常</button>
        <button class="vibe-tab night ${isNight?'on':''}" onclick="selectHeroVibe('night')">🕯️ 夜晚回血 · 22:00 松弛角</button>
      </div>
      <span style="font-size:11.5px;color:var(--mute)">点图中圆点可看尺寸与实感</span>
    </div>
    <div class="scene-box fade-in">
      <img src="${heroImgSrc}" alt="${isNight?'温暖治愈的夜晚角落':'沐浴阳光的整洁居住角落'}" fetchpriority="high" decoding="async" onerror="this.onerror=null;this.src=fallbackSvg('生活角落实景热区','mood')">
      <div class="scene-overlay"></div>
      <div class="scene-note-pill">${noteTxt}</div>
      ${activePool.map(h => `
        <button class="hotspot ${h.flip?'flip-left':''} ${spot && h.id===spot.id?'active':''}" style="left:${h.x}%;top:${h.y}%" onclick="selectSpot('${h.id}')">
          <span class="hotspot-dot"></span>
          <span class="hotspot-lbl">${esc(h.lbl)}</span>
        </button>
      `).join('')}
      ${spot && spotProd ? `
      <div class="scene-pop">
        <a href="${spot.to}">
          <img class="scene-pop-thumb" src="${spotProd.img}" alt="${esc(spotProd.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('好物','${spotProd.engine}')">
        </a>
        <div class="scene-pop-txt">
          <div><b>${esc(spot.lbl)}</b> <small class="num" style="color:var(--terra);font-weight:700;margin-left:6px">¥${spotProd.pr[0]}起</small></div>
          <span>${esc(spot.desc)}</span>
        </div>
        <a href="${spot.to}" class="btn sm ${isNight?'terra':'primary'}">${esc(spot.cta || '查看 →')}</a>
      </div>` : ''}
    </div>`;
}

function renderMoodSanctuarySection() {
  const vignettes = [
    {
      time: '🌙 22:00 下班推门',
      ttl: '关掉惨白吸顶灯的两小时',
      quote: '不用昂贵软装，桌面留一盏 2700K 暖黄光晕，配一瓶不刺鼻的青草无花果香，出租屋立刻从“落脚处”变成能松口气的家。',
      ids: ['p02', 'p04']
    },
    {
      time: '☕ 周末午后 15:30',
      ttl: '一平米飘窗与沙发的柔软包裹',
      quote: '老旧房东沙发或冰冷窗台，随手搭一条软糯垂顺的燕麦白华夫格盖毯，捧起手捏粗陶热茶杯，在家就有咖啡馆角落的松弛感。',
      ids: ['p06', 'p10']
    },
    {
      time: '🎁 乔迁与生日心意',
      ttl: '百元内体面又不落灰的礼物',
      quote: '送朋友礼物怕买重或暴露价格尴尬？挑几件温润胡桃木器与香氛生成「无价自选礼单」，让 TA 挑最心仪的那一件。',
      ids: ['p08', 'p36'],
      giftCta: true
    }
  ];

  return `
  <section class="mood-sanctuary">
    <div class="ms-head">
      <div>
        <div class="ms-eyebrow">✦ LIVING WARMTH · 居住情绪价值</div>
        <h2>花小钱买得到的「回家幸福感」</h2>
        <p>把杂乱藏进看不见的地方，把温柔的光影、气味与触感留在手边</p>
      </div>
      <a href="#/cats" onclick="state.catFilters.engine='mood'" class="btn sm terra">逛全部心情回血好物 →</a>
    </div>
    <div class="ms-grid">
      ${vignettes.map(v => {
        const vItems = v.ids.map(byId).filter(Boolean);
        return `
        <div class="ms-card">
          <div>
            <span class="ms-time">${v.time}</span>
            <h3>${esc(v.ttl)}</h3>
            <p class="ms-quote">${esc(v.quote)}</p>
          </div>
          <div class="ms-picks">
            ${vItems.map(item => `
              <a href="#/product/${item.id}" class="ms-pick-row">
                <img src="${item.img}" alt="${esc(item.nm)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('好物','mood')">
                <div style="min-width:0">
                  <div class="ms-pick-nm">${esc(item.nm)}</div>
                  <div class="ms-pick-sub">${esc(item.brief)}</div>
                </div>
                <span class="num" style="font-size:12.5px;font-weight:700;color:var(--terra)">¥${item.pr[0]}起</span>
              </a>
            `).join('')}
            ${v.giftCta ? `<a href="#/topic/gift" style="font-size:12px;font-weight:600;color:var(--terra);text-align:right;margin-top:2px">查看乔迁伴手礼专题 →</a>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

function viewHome() {
  const homeMajors = MAJOR_SCENARIOS.filter(s => s.homePick);

  return `
  ${renderTop('/')}
  <main class="wrap">
    <section class="hero">
      <div>
        <div class="hero-eyebrow">✦ 居家空间整理 · 治愈系日常好物 · 坦诚买前提醒</div>
        <h1>把日子理顺，<br>让房间<em>接住你的疲惫</em>。</h1>
        <p class="hero-lead">不必大拆大改。藏起桌底一团乱线、铺一条软糯盖毯、点亮一盏 2700K 暖光灯——每件好物都写清了回家后的真实体感，也坦诚标明<b>什么情况不适合买</b>。</p>

        <div class="finder-card" id="heroFinderBox">
          ${renderFinderBody('hero')}
        </div>

        <div style="margin-top:13px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--mute)">
          <span>按你的习惯慢慢逛：</span>
          <a href="#/issues" style="color:var(--sage);font-weight:600">按生活困扰找 →</a>
          <a href="#/rooms" style="color:var(--walnut);font-weight:500">逛 10 个居住空间 →</a>
          <a href="#/topics" style="color:var(--terra);font-weight:500">抄成套改造与礼单 →</a>
        </div>
      </div>

      <div class="scene-wrap" id="heroSceneStage">
        ${renderHeroSceneInner()}
      </div>
    </section>

    <!-- 新增：居家情绪价值剧场（让用户直观感受到买回家后的治愈感） -->
    ${renderMoodSanctuarySection()}

    <!-- 模块一：常见困扰速查 -->
    <section class="sec">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>常见困扰速查</h2>
          <p>点选具体小场景，直接看整理思路与匹配好物</p>
        </div>
        <a href="#/issues" class="sec-more">浏览全部问题场景 →</a>
      </div>
      <div class="home-issue-grid">
        ${homeMajors.map(s => {
          const isMood = s.engine === 'mood';
          return `
          <div class="home-issue-card">
            <div class="home-issue-top">
              <a href="#/issue/${s.code}" class="home-issue-ttl"><span>${s.icon}</span><span>${esc(s.shortName)}</span></a>
              <span class="tag ${isMood?'mood':'order'}">${isMood?'心情回血':'收纳理顺'}</span>
            </div>
            <p class="home-issue-sum">${esc(s.summary)}</p>
            <div class="home-sub-pills">
              ${s.subs.map(sub => `<a href="#/issue/${s.code}/${sub.subCode}" class="home-sub-pill"><span>${esc(sub.short)}</span><i>›</i></a>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
    </section>

    <!-- 模块二：10 个日常空间速览 -->
    <section class="sec">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>按日常空间逛</h2>
          <p>玄关、餐厨、书桌、卫生间……点进家里正想收拾的那一处</p>
        </div>
        <a href="#/rooms" class="sec-more">查看全部空间与角落 →</a>
      </div>
      <div class="space-grid-10">
        ${ROOMS.map(r => `
          <a href="#/room/${r.slug}" class="space-tile">
            <div class="space-tile-img">
              <img src="${r.img}" alt="${esc(r.nm)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('${esc(r.nm)}','order')">
            </div>
            <div class="space-tile-body">
              <b>${esc(r.nm)}</b>
              <span>${esc(r.badge)}</span>
            </div>
          </a>
        `).join('')}
      </div>
    </section>

    <!-- 模块三：精选专题 -->
    <section class="sec">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>精选专题</h2>
          <p>成套配齐角落微改造或乔迁心意礼单</p>
        </div>
        <a href="#/topics" class="sec-more">全部专题 →</a>
      </div>
      <div class="topic-grid">
        ${TOPICS.slice(0, 3).map(tp => {
          const objs = tp.items.map(byId).filter(Boolean);
          const lo = objs.reduce((a,b)=>a+b.pr[0],0), hi = objs.reduce((a,b)=>a+b.pr[1],0);
          return `
          <a href="#/topic/${tp.slug}" class="topic-card">
            <div class="topic-cover">
              <img src="${tp.img}" alt="${esc(tp.ttl)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('${esc(tp.tag)}','mood')">
              <span class="topic-badge">${esc(tp.tag)}</span>
            </div>
            <div class="topic-body">
              <h3>${esc(tp.ttl)}</h3>
              <p class="topic-desc">${esc(tp.desc)}</p>
              <div class="topic-foot">
                <span class="num" style="font-size:17px;font-weight:700">¥${lo}–${hi} <small style="font-weight:400;font-size:12px;color:var(--mute)">· ${objs.length}件</small></span>
                <span style="font-size:12.5px;color:var(--sage);font-weight:600">查看明细 →</span>
              </div>
            </div>
          </a>`;
        }).join('')}
      </div>
    </section>

    <!-- 模块四：近期收录好物 -->
    <section class="sec">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>近期收录好物</h2>
          <p>标明关键尺寸、真实材质与买前留意点</p>
        </div>
        <a href="#/cats" class="sec-more">按品类与预算筛选 →</a>
      </div>
      <div class="pgrid">
        ${['p01','p02','p03','p16','p07','p08','p23','p10'].map(id => renderProductCard(byId(id))).join('')}
      </div>
    </section>

    <!-- 模块五：平和客观的避坑参考条 -->
    <section class="sec" style="padding-top:12px">
      <a href="#/avoid" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;background:var(--linen);border:1px solid var(--line-dark);border-radius:var(--radius);padding:16px 22px">
        <div>
          <span class="tag neutral" style="background:#fff">选购避坑参考</span>
          <b style="font-size:15px;color:var(--ink);margin-left:8px">大白墙粘钩、敞口铁丝调料架、羽毛灯为何容易闲置？</b>
          <span style="font-size:12.5px;color:var(--ink-2);margin-left:8px">查看 6 类常见材质与结构短板及替代方案</span>
        </div>
        <span class="btn sm">查看参考 →</span>
      </a>
    </section>
  </main>
  ${renderFooter()}`;
}

/* =========================================================================
   2. 问题模块：一级「醒目大分类 + 紧凑小场景行」(#/issues) → 二级「场景好物清单」(#/issue/:major/:sub)
   ========================================================================= */
function renderCompactSceneRow(major, sub) {
  const isMood = major.engine === 'mood';
  const objs = sub.items.map(byId).filter(Boolean);
  const coverProd = objs[0] || PRODUCTS[0];
  const shortHint = sub.tagLine || sub.doLine;

  return `
  <a href="#/issue/${major.code}/${sub.subCode}" class="cs-card ${isMood?'mood':''}" title="${esc(sub.short)}：${esc(sub.doLine)}">
    <img class="cs-thumb" src="${coverProd.img}" alt="${esc(sub.short)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('${esc(sub.short)}','${major.engine}')">
    <div class="cs-main">
      <div class="cs-title">${esc(sub.short)}</div>
      <div class="cs-sub">${esc(shortHint)}</div>
    </div>
    <span class="cs-cta">${objs.length} 件好物 →</span>
  </a>`;
}

function renderIssueGroupCard(major) {
  const isMood = major.engine === 'mood';
  return `
  <section class="issue-group-card ${isMood?'mood':''}">
    <div class="ig-head">
      <div class="ig-top">
        <div class="ig-icon">${major.icon}</div>
        <div>
          <span class="tag ${isMood?'mood':'order'}">${isMood ? '心情回血' : '收纳理顺'}</span>
          <h2 class="ig-title" style="margin-top:4px">${esc(major.shortName)}</h2>
        </div>
      </div>
      <p class="ig-sum">${esc(major.summary)}</p>
      <div class="ig-note">留意：${esc(major.noteLine)}</div>
    </div>
    <div class="ig-scenes">
      ${major.subs.map(sub => renderCompactSceneRow(major, sub)).join('')}
    </div>
  </section>`;
}

function renderSceneAtlasInner() {
  const visibleMajors = state.issueEngine === 'all'
    ? MAJOR_SCENARIOS
    : MAJOR_SCENARIOS.filter(s => s.engine === state.issueEngine);

  const selectedMajor = state.issueMajor ? visibleMajors.find(s => s.code === state.issueMajor) : null;
  const activeMajors = selectedMajor ? [selectedMajor] : visibleMajors;

  return `
    <!-- 第一层：大号醒目双方向主切换卡 -->
    <div class="issue-main-switch">
      <button class="ims-btn ${state.issueEngine==='all'?'on':''}" onclick="selectIssueEngine('all')">
        <span class="ims-ico">🧭</span>
        <span class="ims-txt"><b>全部生活场景</b><small>收纳治乱与日常回血全览</small></span>
      </button>
      <button class="ims-btn ${state.issueEngine==='order'?'on':''}" onclick="selectIssueEngine('order')">
        <span class="ims-ico">📦</span>
        <span class="ims-txt"><b>收纳理顺</b><small>空间扩容 · 台面深柜 · 免打孔</small></span>
      </button>
      <button class="ims-btn mood ${state.issueEngine==='mood'?'on':''}" onclick="selectIssueEngine('mood')">
        <span class="ims-ico">🕯️</span>
        <span class="ims-txt"><b>心情回血</b><small>柔和光影 · 空间去冷清 · 挑好礼</small></span>
      </button>
    </div>

    <!-- 第二层：清晰大字号分类快选条 -->
    <div class="issue-cat-bar">
      <button class="icat-btn ${!selectedMajor?'on':''}" onclick="selectIssueMajor('')">全部困扰分类</button>
      ${visibleMajors.map(m => `
        <button class="icat-btn ${m.engine==='mood'?'mood':''} ${selectedMajor && selectedMajor.code===m.code?'on':''}" onclick="selectIssueMajor('${m.code}')">
          <span>${m.icon}</span><span>${esc(m.shortName)}</span>
        </button>
      `).join('')}
    </div>

    ${selectedMajor ? `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding:8px 14px;background:var(--linen);border-radius:10px;font-size:13px;color:var(--ink-2)">
        <span>当前仅展示 <b>${selectedMajor.icon} ${esc(selectedMajor.shortName)}</b> 下的细分场景</span>
        <button style="color:var(--sage);font-weight:600" onclick="selectIssueMajor('')">查看全部困扰分类 ✕</button>
      </div>
    ` : ''}

    <!-- 第三层：按大分类清晰分组的 2x2 紧凑高可读场景行 -->
    <div class="issue-groups fade-in">
      ${activeMajors.map(renderIssueGroupCard).join('')}
    </div>`;
}

function viewIssues(majorCode) {
  if (majorCode) {
    const found = MAJOR_SCENARIOS.find(s => s.code === majorCode);
    if (found) {
      state.issueMajor = found.code;
      if (state.issueEngine !== 'all' && state.issueEngine !== found.engine) state.issueEngine = 'all';
    }
  } else if (majorCode === '') {
    state.issueMajor = '';
  }

  return `
  ${renderTop('/issues')}
  <main class="wrap" style="padding-top:24px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:16px">
      <div>
        <h1 class="serif" style="font-size:28px;margin:0 0 4px">按生活困扰与场景找</h1>
        <p style="color:var(--mute);font-size:13.5px;margin:0">先按大分类找到困扰方向，点右侧具体小场景，直接看整理思路与对应好物清单。</p>
      </div>
      <button class="btn sm" onclick="openFinderModal(1)">🧭 拿不准买哪件？3 步帮我挑</button>
    </div>
    <div id="sceneAtlasRoot">
      ${renderSceneAtlasInner()}
    </div>
  </main>
  ${renderFooter()}`;
}

function refreshSceneAtlas(syncUrl) {
  if (syncUrl && typeof history !== 'undefined' && history.replaceState) {
    try {
      const targetHash = state.issueMajor ? ('#/issue/' + state.issueMajor) : '#/issues';
      history.replaceState(null, '', targetHash);
    } catch (e) {}
  }
  const root = document.getElementById('sceneAtlasRoot');
  if (root) {
    root.innerHTML = renderSceneAtlasInner();
  } else {
    route(true);
  }
}

function selectIssueEngine(eng) {
  state.issueEngine = eng;
  if (eng !== 'all' && state.issueMajor) {
    const cur = MAJOR_SCENARIOS.find(s => s.code === state.issueMajor);
    if (!cur || cur.engine !== eng) state.issueMajor = '';
  }
  refreshSceneAtlas(true);
}

function selectIssueMajor(code) {
  state.issueMajor = state.issueMajor === code ? '' : code;
  refreshSceneAtlas(true);
}

/* 二级页：点击具体场景后进入「场景搭配好物清单」 */
function viewSceneChecklist(majorCode, subCode) {
  const major = MAJOR_SCENARIOS.find(s => s.code === majorCode) || MAJOR_SCENARIOS[0];
  const sub = major.subs.find(x => x.subCode === subCode) || major.subs[0];
  const isMood = major.engine === 'mood';
  const objs = sub.items.map(byId).filter(Boolean);
  const lo = objs.reduce((s, x) => s + x.pr[0], 0);
  const hi = objs.reduce((s, x) => s + x.pr[1], 0);
  const siblings = major.subs.filter(x => x.subCode !== sub.subCode);
  const allInCart = objs.length > 0 && objs.every(p => state.cart.has(p.id));

  return `
  ${renderTop('/issues')}
  <main class="wrap" style="padding-top:22px">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <a href="#/issues" class="btn sm" style="font-size:13px;font-weight:600;padding:6px 14px">← 返回全部问题场景</a>
      <div class="hscroll" style="align-items:center">
        <span style="font-size:13px;color:var(--ink-2);font-weight:600;flex-shrink:0">${major.icon} ${esc(major.shortName)}：</span>
        ${major.subs.map(s => `
          <a href="#/issue/${major.code}/${s.subCode}" class="btn sm ${s.subCode===sub.subCode?(isMood?'terra':'primary'):''}" style="font-size:13px;padding:6px 14px">
            ${esc(s.short)}
          </a>
        `).join('')}
      </div>
    </div>

    <div class="cl-hero fade-in">
      <div>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
          <span class="tag ${isMood?'mood':'order'}" style="font-size:12.5px;padding:3px 10px">${major.icon} ${esc(major.shortName)}</span>
          <span style="font-size:12.5px;color:var(--mute)">场景搭配方案</span>
        </div>
        <h1 class="serif" style="font-size:27px;margin:0 0 10px">${esc(sub.short)}</h1>
        <p style="margin:0 0 10px;font-size:14.5px;color:var(--ink);line-height:1.65"><b>整理思路：</b>${esc(sub.doLine)}</p>
        <div style="padding:9px 13px;background:var(--linen);border-radius:8px;font-size:13px;color:var(--walnut)">
          <b>买前留意：</b>${esc(sub.noteLine)}
        </div>
      </div>

      <div style="background:var(--bg);border:1px solid var(--line);border-radius:13px;padding:18px">
        <div style="font-size:12.5px;color:var(--mute)">本场景推荐 ${objs.length} 件好物 · 全配参考</div>
        <div class="num" style="font-size:27px;font-weight:700;color:var(--ink);margin:4px 0 6px">¥${lo}–${hi}</div>
        <div style="font-size:12px;color:var(--mute);margin-bottom:12px">可按自家情况单件挑选，也可整组加入清单</div>
        ${allInCart
          ? `<button class="btn primary" style="width:100%" onclick="toggleDrawer(true)">✓ 本组已在清单（打开查看 / 转礼单）</button>`
          : `<button class="btn ${isMood?'terra':'primary'}" style="width:100%" onclick="addSceneChecklist('${major.code}','${sub.subCode}');route(true)">＋ 整组加入心愿清单</button>`
        }
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px">
      <h2 class="serif" style="font-size:20px;margin:0">这处场景用得上的好物（${objs.length} 件）</h2>
      <span style="font-size:12.5px;color:var(--mute)">点击任意一行可查看详细尺寸与购买渠道</span>
    </div>

    <div class="cl-list">
      ${objs.map((p, idx) => {
        const inCart = state.cart.has(p.id);
        const keySpec = p.badge || (p.specs && p.specs[0] ? p.specs[0][1] : '');
        const point0 = p.points && p.points[0] ? p.points[0] : '';
        return `
        <article class="cl-row" onclick="onCardClick(event, '${p.id}')">
          <div class="cl-idx">0${idx + 1}</div>
          <a href="#/product/${p.id}" class="cl-thumb">
            <img src="${p.img}" alt="${esc(p.nm)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,6))}','${p.engine}')">
          </a>
          <div class="cl-info">
            <div class="cl-title-row">
              <a href="#/product/${p.id}" class="cl-title">${esc(p.nm)}</a>
              ${keySpec ? `<span class="tag ${p.engine==='mood'?'mood':'order'}">${esc(keySpec)}</span>` : ''}
              <span class="tag neutral" style="background:var(--bg-soft);color:var(--ink-2)">${esc(p.cat)}</span>
            </div>
            <div class="cl-desc">${esc(p.brief)}${point0 ? ' —— ' + esc(point0) : ''}</div>
            <div class="cl-warn">留意：${esc(p.warn)}</div>
          </div>
          <div class="cl-actions">
            <div class="num" style="font-size:18px;font-weight:700;color:var(--ink)">¥${p.pr[0]}–${p.pr[1]}</div>
            <button class="add-btn ${inCart?'in':''}" data-add-id="${p.id}" style="padding:6px 14px;font-size:12.5px" onclick="toggleItem('${p.id}', this);route(true)">
              ${inCart ? '✓ 已在清单' : '＋ 加入清单'}
            </button>
            <div class="cl-sub-links">
              <button onclick="openQuickView('${p.id}', false)">快览参数</button>
              <a href="#/product/${p.id}">详情与渠道 →</a>
            </div>
          </div>
        </article>`;
      }).join('')}
    </div>

    <section class="sec" style="padding-bottom:8px">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>「${esc(major.shortName)}」下的其他细分场景</h2>
        </div>
        <a href="#/issue/${major.code}" class="sec-more">查看本类全部 →</a>
      </div>
      <div class="sibling-scenes-grid">
        ${siblings.map(sib => renderCompactSceneRow(major, sib)).join('')}
      </div>
    </section>
  </main>
  ${renderFooter()}`;
}

function addSceneChecklist(majorCode, subCode) {
  const major = MAJOR_SCENARIOS.find(s => s.code === majorCode) || MAJOR_SCENARIOS[0];
  const sub = major.subs.find(x => x.subCode === subCode) || major.subs[0];
  addBatch(sub.items, sub.short + '清单');
}

/* =========================================================================
   3. 房间模块：10 个清晰日常空间 + 角落原地丝滑切换不跳回页顶 (#/rooms & #/room/:slug)
   ========================================================================= */
function viewRooms() {
  return `
  ${renderTop('/rooms')}
  <main class="wrap" style="padding-top:26px">
    <div style="margin-bottom:20px">
      <h1 class="serif" style="font-size:28px;margin:0 0 4px">10 个日常空间角落</h1>
      <p style="color:var(--mute);font-size:13px;margin:0">按每天真实活动的居家区域归类，点进空间即可按具体角落查看好物搭配。</p>
    </div>

    <div class="rooms-grid">
      ${ROOMS.map(r => {
        const allItems = getRoomItems(r);
        return `
        <div class="room-card">
          <a href="#/room/${r.slug}" class="room-card-img">
            <img src="${r.img}" alt="${esc(r.nm)}" loading="lazy" onerror="this.onerror=null;this.src=fallbackSvg('${esc(r.nm)}','order')">
            <span class="room-card-badge">${esc(r.badge)}</span>
          </a>
          <div class="room-card-body">
            <div>
              <a href="#/room/${r.slug}"><h3>${esc(r.nm)}</h3></a>
              <p class="room-card-brief">${esc(r.brief)}</p>
            </div>
            <div class="corner-chips">
              ${r.corners.map((c, ci) => `<a href="#/room/${r.slug}/${ci}" class="corner-chip">${esc(c.nm)}</a>`).join('')}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--line);font-size:12px">
              <span style="color:var(--mute)">${r.corners.length} 个细分角落 · ${allItems.length} 件好物</span>
              <a href="#/room/${r.slug}" style="color:var(--sage);font-weight:600">进入空间 →</a>
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
  </main>
  ${renderFooter()}`;
}

function renderRoomStageInner(r, cIdx) {
  const activeCorner = (cIdx >= 0 && r.corners[cIdx]) ? r.corners[cIdx] : null;
  const items = activeCorner ? activeCorner.items.map(byId).filter(Boolean) : getRoomItems(r);

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">
      <div class="hscroll">
        <button class="btn sm ${!activeCorner?'primary':''}" onclick="selectRoomCorner('${r.slug}', -1)">全部角落 (${getRoomItems(r).length})</button>
        ${r.corners.map((c, idx) => `
          <button class="btn sm ${activeCorner===c?'primary':''}" onclick="selectRoomCorner('${r.slug}', ${idx})">${esc(c.nm)} (${c.items.length})</button>
        `).join('')}
      </div>
      <button class="btn sm terra" onclick="addCurrentRoomList('${r.slug}', ${cIdx})">＋ 本组好物加清单</button>
    </div>

    ${activeCorner ? `
      <div class="fade-in" style="background:var(--linen);border:1px solid var(--line);color:var(--ink-2);padding:10px 15px;border-radius:10px;font-size:13px;margin-bottom:14px">
        <b style="color:var(--sage)">角落布置建议（${esc(activeCorner.nm)}）：</b>${esc(activeCorner.note)}
      </div>
    ` : ''}

    <div class="pgrid fade-in">
      ${items.map(p => {
        const matchedCorner = r.corners.find(c => c.items.includes(p.id));
        return renderProductCard(p, matchedCorner ? matchedCorner.nm : '');
      }).join('')}
    </div>`;
}

function selectRoomCorner(slug, cIdx) {
  const r = ROOMS.find(x => x.slug === slug) || ROOMS[0];
  if (typeof history !== 'undefined' && history.replaceState) {
    try {
      const targetHash = '#/room/' + slug + (cIdx >= 0 ? '/' + cIdx : '');
      history.replaceState(null, '', targetHash);
      state.lastListHash = targetHash;
    } catch (e) {}
  }
  const stage = document.getElementById('roomStageArea');
  if (stage) {
    stage.innerHTML = renderRoomStageInner(r, cIdx);
    syncCartBadges();
  } else {
    route(true);
  }
}

function viewRoomDetail(slug, cornerIdxStr) {
  const r = ROOMS.find(x => x.slug === slug) || ROOMS[0];
  const cIdx = (cornerIdxStr !== undefined && cornerIdxStr !== '' && !isNaN(parseInt(cornerIdxStr))) ? parseInt(cornerIdxStr) : -1;

  return `
  ${renderTop('/rooms')}
  <main class="wrap" style="padding-top:22px">
    <div class="hscroll" style="margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--line)">
      ${ROOMS.map(rm => `
        <a href="#/room/${rm.slug}" class="btn sm ${rm.slug===r.slug?'primary':''}">${esc(rm.nm)}</a>
      `).join('')}
    </div>

    <div class="room-banner">
      <div>
        <span class="tag order">${esc(r.badge)}</span>
        <h1 class="serif" style="font-size:26px;margin:8px 0 6px">${esc(r.nm)}</h1>
        <p style="color:var(--ink-2);font-size:13.5px;margin:0 0 10px">${esc(r.brief)}</p>
        <div style="padding:8px 12px;background:var(--linen);border-radius:8px;font-size:12.5px;color:var(--walnut)">
          <b>买前留意：</b>${esc(r.note)}
        </div>
      </div>
      <div style="border-radius:12px;overflow:hidden;aspect-ratio:16/9.5;background:var(--bg-soft)">
        <img src="${r.img}" alt="${esc(r.nm)}" style="width:100%;height:100%;object-fit:cover" onerror="this.onerror=null;this.src=fallbackSvg('${esc(r.nm)}','mood')">
      </div>
    </div>

    <div id="roomStageArea">
      ${renderRoomStageInner(r, cIdx)}
    </div>
  </main>
  ${renderFooter()}`;
}

/* =========================================================================
   4. 品类模块：双品类动态筛选 + 免卷尺生活参照物 + 零失焦窄缝限宽 (#/cats)
   ========================================================================= */
const ALL_CATS = ['收纳盒箱', '推车架子', '免钉壁挂', '桌面理线', '灯具光影', '香氛气味', '织物软垫', '餐茶器皿'];
const MOOD_CATS = ['灯具光影', '香氛气味', '织物软垫', '餐茶器皿'];
const ALL_TAGS = ['免打孔', '防水防潮', '好擦不积灰', '适合送礼', '养宠友好'];

function filterCatalogProducts() {
  const f = state.catFilters;
  const isMoodContext = f.engine === 'mood' || MOOD_CATS.includes(f.cat);
  const maxW = parseFloat(f.maxWidth);
  const hasMaxW = !isMoodContext && f.maxWidth !== '' && !isNaN(maxW) && maxW > 0;

  let list = PRODUCTS.filter(p => {
    if (f.engine && p.engine !== f.engine) return false;
    if (f.cat && p.cat !== f.cat) return false;
    if (f.budget && p.budget !== f.budget) return false;
    if (f.tags.length && !f.tags.every(t => p.tags.includes(t))) return false;
    if (hasMaxW) {
      if (p.fitGapCm === null || p.fitGapCm > maxW) return false;
    }
    return true;
  });

  if (state.catSort === 'priceAsc') list.sort((a,b) => a.pr[0] - b.pr[0]);
  else if (state.catSort === 'priceDesc') list.sort((a,b) => b.pr[0] - a.pr[0]);
  return list;
}

function renderCatResultsInner() {
  const list = filterCatalogProducts();
  const f = state.catFilters;
  const hasAny = Boolean(f.engine || f.cat || f.budget || f.tags.length || f.maxWidth);

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-size:12.5px;color:var(--mute)">
      <span>共筛出 <b style="color:var(--ink)" id="catMatchCount">${list.length}</b> 件好物${f.engine ? ` · 当前范围：${f.engine==='mood'?'心情回血':'收纳理顺'}` : ''}${f.cat ? ` · ${esc(f.cat)}` : ''}</span>
      ${hasAny ? `<button style="color:var(--terra);font-weight:600" onclick="resetFilters()">↺ 清空全部筛选条件</button>` : ''}
    </div>
    <div class="pgrid">
      ${list.length ? list.map(p => renderProductCard(p)).join('') : `
        <div style="grid-column:1/-1;padding:48px 20px;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:12px;color:var(--mute)">
          暂无同时满足以上全部条件的好物，<button style="color:var(--sage);font-weight:600;text-decoration:underline" onclick="resetFilters()">点击重置筛选</button>
        </div>`}
    </div>`;
}

function updateCatResultsOnly() {
  const box = document.getElementById('catResultsArea');
  if (box) {
    box.innerHTML = renderCatResultsInner();
    syncCartBadges();
  }
}

function viewCats() {
  const f = state.catFilters;
  const isMoodContext = f.engine === 'mood' || MOOD_CATS.includes(f.cat);
  const countCat = c => PRODUCTS.filter(p => p.cat === c).length;

  return `
  ${renderTop('/cats')}
  <main class="wrap" style="padding-top:24px">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:14px">
      <div>
        <h1 class="serif" style="font-size:28px;margin:0 0 4px">按品类挑好物</h1>
        <p style="color:var(--mute);font-size:13px;margin:0">不用翻卷尺，按日常参照物、预算和打理习惯挑单品。</p>
      </div>
      <div style="display:flex;align-items:center;gap:8px;font-size:12.5px">
        <span style="color:var(--mute)">排序</span>
        <select style="padding:5px 11px;border-radius:8px;border:1px solid var(--line-dark);background:var(--card)" onchange="state.catSort=this.value;updateCatResultsOnly()">
          <option value="default" ${state.catSort==='default'?'selected':''}>默认推荐</option>
          <option value="priceAsc" ${state.catSort==='priceAsc'?'selected':''}>价格由低到高</option>
          <option value="priceDesc" ${state.catSort==='priceDesc'?'selected':''}>价格由高到低</option>
        </select>
      </div>
    </div>

    <div class="cat-tabs">
      <button class="cat-tab ${f.cat==='' && f.engine===''?'on':''}" onclick="setCatEngine('')">全部好物<small>${PRODUCTS.length}</small></button>
      <button class="cat-tab ${f.engine==='order' && f.cat===''?'on':''}" onclick="setCatEngine('order')">📦 收纳理顺<small>${PRODUCTS.filter(p=>p.engine==='order').length}</small></button>
      <button class="cat-tab ${f.engine==='mood' && f.cat===''?'on':''}" onclick="setCatEngine('mood')" style="${f.engine==='mood'&&f.cat===''?'background:var(--terra);border-color:var(--terra);color:#fff':''}">🕯️ 心情回血<small>${PRODUCTS.filter(p=>p.engine==='mood').length}</small></button>
      <span style="width:1px;background:var(--line-dark);margin:4px 2px"></span>
      ${ALL_CATS.map(c => `
        <button class="cat-tab ${f.cat===c?'on':''}" onclick="setCatType('${c}')">${esc(c)}<small>${countCat(c)}</small></button>
      `).join('')}
    </div>

    <div class="cat-filter-box">
      <div class="cf-row">
        <span class="cf-lbl">预算</span>
        <button class="cf-pill ${f.budget===''?'on':''}" onclick="setCatBudget('')">不限</button>
        <button class="cf-pill ${f.budget==='low'?'on':''}" onclick="setCatBudget('low')">≤39元 随手买</button>
        <button class="cf-pill ${f.budget==='mid'?'on':''}" onclick="setCatBudget('mid')">40–129元 质感档</button>
        <button class="cf-pill ${f.budget==='high'?'on':''}" onclick="setCatBudget('high')">130元+ 进阶/好礼</button>
      </div>
      <div class="cf-row">
        <span class="cf-lbl">条件</span>
        ${ALL_TAGS.map(t => `
          <button class="cf-pill ${f.tags.includes(t)?'on':''}" onclick="toggleCatTag('${t}')">${f.tags.includes(t)?'✓ ':''}${esc(t)}</button>
        `).join('')}
      </div>
      ${!isMoodContext ? `
      <div class="cf-row" style="padding-top:6px;border-top:1px dashed var(--line)">
        <span class="cf-lbl">窄缝</span>
        <span style="color:var(--mute);font-size:12px">免卷尺参照：</span>
        <button class="cf-pill ${f.maxWidth==='14'?'on':''}" onclick="setGapPreset(f.maxWidth==='14'?'':'14')">🥤 可乐瓶宽 (≤14cm)</button>
        <button class="cf-pill ${f.maxWidth==='18'?'on':''}" onclick="setGapPreset(f.maxWidth==='18'?'':'18')">🖐️ 手掌张开宽 (≤18cm)</button>
        <button class="cf-pill ${f.maxWidth==='25'?'on':''}" onclick="setGapPreset(f.maxWidth==='25'?'':'25')">👟 常规鞋盒宽 (≤25cm)</button>
        <span style="margin-left:auto;display:inline-flex;align-items:center;gap:6px;color:var(--ink-2)">
          <span>手头有尺？限宽 ≤</span>
          <input id="gapWidthInput" class="gap-input" type="number" value="${esc(f.maxWidth)}" placeholder="如 15" oninput="onGapInput(this.value)">
          <span>cm</span>
          <button id="clearGapBtn" class="cf-pill" style="display:${f.maxWidth?'inline-flex':'none'};color:var(--terra);border-color:var(--terra)" onclick="setGapPreset('')">清空限宽 ✕</button>
        </span>
      </div>` : ''}
    </div>

    <div id="catResultsArea">
      ${renderCatResultsInner()}
    </div>
  </main>
  ${renderFooter()}`;
}

function setCatEngine(eng) {
  state.catFilters.engine = eng;
  state.catFilters.cat = '';
  if (eng === 'mood') state.catFilters.maxWidth = '';
  route(true);
}
function setCatType(c) {
  state.catFilters.cat = state.catFilters.cat === c ? '' : c;
  if (state.catFilters.cat) {
    const catIsMood = MOOD_CATS.includes(state.catFilters.cat);
    if ((state.catFilters.engine === 'order' && catIsMood) || (state.catFilters.engine === 'mood' && !catIsMood)) {
      state.catFilters.engine = '';
    }
    if (catIsMood) state.catFilters.maxWidth = '';
  }
  route(true);
}
function setCatBudget(b) { state.catFilters.budget = state.catFilters.budget === b ? '' : b; route(true); }
function toggleCatTag(t) {
  const arr = state.catFilters.tags;
  const idx = arr.indexOf(t);
  if (idx > -1) arr.splice(idx, 1); else arr.push(t);
  route(true);
}
function onGapInput(val) {
  state.catFilters.maxWidth = val;
  const clr = document.getElementById('clearGapBtn');
  if (clr) clr.style.display = val ? 'inline-flex' : 'none';
  updateCatResultsOnly(); // Partial DOM refresh keeps cursor focus intact!
}
function setGapPreset(val) {
  state.catFilters.maxWidth = val;
  route(true);
}
function resetFilters() {
  state.catFilters = { engine: '', cat: '', budget: '', tags: [], maxWidth: '' };
  route(true);
}

/* =========================================================================
   5. 好物详情页：双品类视角切换 + 跨品类连带推荐 + 下架兜底 + 一步直达选购 (#/product/:id)
   ========================================================================= */
function goBackFromProduct() {
  location.hash = state.lastListHash || '#/cats';
}

function getCrossRelatedProducts(p) {
  const sameRooms = PRODUCTS.filter(x => x.id !== p.id && x.rooms.some(r => p.rooms.includes(r)));
  const oppEngine = p.engine === 'order' ? 'mood' : 'order';
  const sameGroup = sameRooms.filter(x => x.engine === p.engine);
  const crossGroup = sameRooms.filter(x => x.engine === oppEngine);
  const picked = [...sameGroup.slice(0, 2), ...crossGroup.slice(0, 2)];
  if (picked.length < 4) {
    PRODUCTS.forEach(x => {
      if (picked.length < 4 && x.id !== p.id && !picked.some(k => k.id === x.id)) picked.push(x);
    });
  }
  return picked.slice(0, 4);
}

function viewProduct(id) {
  const p = byId(id);
  if (!p) {
    return `
    ${renderTop('/cats')}
    <main class="wrap" style="padding-top:42px;max-width:760px">
      <div style="background:var(--card);border:1px solid var(--line);border-radius:16px;padding:34px;text-align:center">
        <span class="tag neutral">好物状态提示</span>
        <h1 class="serif" style="font-size:26px;margin:10px 0 8px">该好物暂未收录或已下架调整</h1>
        <p style="color:var(--mute);font-size:13.5px;margin:0 0 20px">可能因款式停产或规格变更已从推荐库移除，你可以前往品类库挑选同类替代单品。</p>
        <div style="display:flex;justify-content:center;gap:12px">
          <a href="#/cats" class="btn primary">前往品类库挑选 →</a>
          <a href="#/issues" class="btn">按生活场景找解法</a>
        </div>
      </div>
      <section class="sec">
        <div class="sec-head"><h2>近期常选好物</h2></div>
        <div class="pgrid">${PRODUCTS.slice(0, 4).map(x => renderProductCard(x)).join('')}</div>
      </section>
    </main>
    ${renderFooter()}`;
  }

  const inCart = state.cart.has(p.id);
  const isMood = p.engine === 'mood';
  const related = getCrossRelatedProducts(p);
  const matchedRooms = ROOMS.filter(r => p.rooms.includes(r.slug));
  const showSpecImg = state.pdetTab === 'spec';

  return `
  ${renderTop('/cats')}
  <main class="wrap" style="padding-top:24px">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--mute);margin-bottom:14px">
      <button class="btn sm" onclick="goBackFromProduct()">← 返回上一页</button>
      <span><a href="#/">首页</a> / <a href="#/cats">品类</a> / <a href="#/cats" onclick="state.catFilters.cat='${esc(p.cat)}'">${esc(p.cat)}</a> / <span style="color:var(--ink)">${esc(p.nm)}</span></span>
    </div>

    <div class="pdet-grid">
      <div>
        <div class="pdet-img">
          ${showSpecImg
            ? `<img src="${buildSpecDiagramSvg(p)}" alt="${esc(p.nm)}核验卡">`
            : `<img src="${p.img}" alt="${esc(p.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,8))}','${p.engine}')">`
          }
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div class="view-switch">
            <button class="${!showSpecImg?'on':''}" onclick="state.pdetTab='photo';route(true)">自然光场景参考</button>
            <button class="${showSpecImg?'on':''}" onclick="state.pdetTab='spec';route(true)">${isMood ? '🔍 材质与打理核验卡' : '📐 安装尺寸核验卡'}</button>
          </div>
          <a href="#/avoid" style="font-size:12px;color:var(--walnut)">查看同类避坑参考 →</a>
        </div>
      </div>

      <div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
          <span class="tag ${isMood?'mood':'order'}">${isMood?'心情回血':'收纳理顺'}</span>
          <span class="tag neutral">${esc(p.cat)}</span>
          ${(p.tags || []).map(t => `<span class="tag neutral" style="background:var(--bg-soft);color:var(--ink-2)">${esc(t)}</span>`).join('')}
        </div>

        <h1 class="serif" style="font-size:27px;margin:0 0 6px">${esc(p.nm)}</h1>
        <div class="num" style="font-size:24px;font-weight:700;color:var(--terra)">
          ¥${p.pr[0]}–${p.pr[1]}
          <small style="font-size:12px;color:var(--mute);font-family:var(--sans);font-weight:400;margin-left:6px">日常参考价 · ${VERIFIED_MONTH} 核验</small>
        </div>

        <div class="qspec-bar">
          ${(p.specs || []).map(kv => `
            <div class="qspec-cell"><small>${esc(kv[0])}</small><b>${esc(kv[1])}</b></div>
          `).join('')}
        </div>

        <div class="points-box">
          <div style="font-size:12.5px;font-weight:600;color:var(--ink);margin-bottom:6px">${isMood ? '质感细节与打理方式' : '实用设计与承重要点'}</div>
          <ul class="points-list">
            ${(p.points || []).map(pt => `<li>${esc(pt)}</li>`).join('')}
          </ul>
        </div>

        <div class="notfor-box">
          <b>${isMood ? '买前留意（养护与摆放）：' : '买前留意（不合适的情况）：'}</b>${esc(p.notFor)}
        </div>

        ${matchedRooms.length ? `
          <div style="font-size:12.5px;color:var(--ink-2);margin-bottom:14px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span style="color:var(--mute)">适用空间：</span>
            ${matchedRooms.map(r => `<a href="#/room/${r.slug}" class="corner-chip">${esc(r.nm)}</a>`).join('')}
          </div>
        ` : ''}

        <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--mute);margin-bottom:6px">
          <span>购买渠道参考（点击新窗口直达）：</span>
          <span>注：部分链接含平台推广分成，不影响客观优缺点说明</span>
        </div>
        <div class="buy-channels">
          ${p.channels.map((ch, idx) => `
            <div class="ch-row">
              <a class="ch-btn" href="${buildChannelHref(p, ch, 'product_detail')}" target="_blank" rel="noopener noreferrer" onclick="onDirectChannelClick('${p.id}', ${idx}, 'product_detail')">
                <span>前往 <b>${esc(ch.p)}</b> 查看 →${ch.coupon ? `<span class="ch-coupon">${esc(ch.coupon)}</span>` : ''}</span>
                <span class="num" style="font-weight:700;color:var(--ink)">¥${ch.price} 起</span>
              </a>
              ${ch.kl ? `<button class="ch-kl-btn" onclick="copyKlById('${p.id}', ${idx})">复制口令</button>` : ''}
            </div>
          `).join('')}
        </div>

        <div style="display:flex;gap:10px;margin-top:14px">
          <button class="btn primary" style="flex:1" onclick="toggleItem('${p.id}');route(true)">
            ${inCart ? '✓ 已在心愿清单（点击移除）' : '＋ 加入心愿清单'}
          </button>
          <button class="btn" onclick="addSingleAndShare('${p.id}')">生成分享 / 礼单卡</button>
        </div>
      </div>
    </div>

    <section class="sec">
      <div class="sec-head">
        <div class="sec-head-left">
          <h2>同空间互补搭配</h2>
          <p>兼顾空间收纳理顺与日常氛围点缀</p>
        </div>
      </div>
      <div class="pgrid">${related.map(x => renderProductCard(x, x.engine==='mood'?'氛围搭配':'收纳互补')).join('')}</div>
    </section>
  </main>
  ${renderFooter()}`;
}

/* =========================================================================
   6. 专题清单模块 (#/topics & #/topic/:slug)
   ========================================================================= */
function viewTopics() {
  return `
  ${renderTop('/topics')}
  <main class="wrap" style="padding-top:26px">
    <div style="margin-bottom:22px">
      <h1 class="serif" style="font-size:28px;margin:0 0 4px">专题清单</h1>
      <p style="color:var(--mute);font-size:13px;margin:0">围绕具体角落改造或送礼场景配齐好物，附整组预算参考与动手顺序。</p>
    </div>
    <div class="topic-grid">
      ${TOPICS.map(tp => {
        const objs = tp.items.map(byId).filter(Boolean);
        const lo = objs.reduce((a,b)=>a+b.pr[0],0), hi = objs.reduce((a,b)=>a+b.pr[1],0);
        return `
        <a href="#/topic/${tp.slug}" class="topic-card">
          <div class="topic-cover">
            <img src="${tp.img}" alt="${esc(tp.ttl)}" onerror="this.onerror=null;this.src=fallbackSvg('${esc(tp.tag)}','mood')">
            <span class="topic-badge">${esc(tp.tag)}</span>
          </div>
          <div class="topic-body">
            <h3>${esc(tp.ttl)}</h3>
            <p class="topic-desc">${esc(tp.desc)}</p>
            <div class="topic-foot">
              <span class="num" style="font-size:17px;font-weight:700">¥${lo}–${hi} <small style="font-size:12px;font-weight:400;color:var(--mute)">· ${objs.length}件好物</small></span>
              <span style="color:var(--sage);font-size:12.5px;font-weight:600">查看明细 →</span>
            </div>
          </div>
        </a>`;
      }).join('')}
    </div>
  </main>
  ${renderFooter()}`;
}

function toggleTopicItem(slug, pid) {
  const key = slug + ':' + pid;
  if (state.topicUnchecked.has(key)) state.topicUnchecked.delete(key);
  else state.topicUnchecked.add(key);
  route(true);
}

function viewTopicDetail(slug) {
  const tp = TOPICS.find(x => x.slug === slug) || TOPICS[0];
  const objs = tp.items.map(byId).filter(Boolean);
  const checkedObjs = objs.filter(p => !state.topicUnchecked.has(tp.slug + ':' + p.id));
  const lo = checkedObjs.reduce((a,b)=>a+b.pr[0],0), hi = checkedObjs.reduce((a,b)=>a+b.pr[1],0);

  return `
  ${renderTop('/topics')}
  <main class="wrap" style="padding-top:24px">
    <div style="font-size:12.5px;color:var(--mute);margin-bottom:14px">
      <a href="#/">首页</a> / <a href="#/topics">专题</a> / <span style="color:var(--ink)">${esc(tp.tag)}</span>
    </div>
    <div class="topic-hero">
      <div>
        <span class="tag mood">${esc(tp.tag)}</span>
        <h1 class="serif" style="font-size:26px;margin:8px 0 8px">${esc(tp.ttl)}</h1>
        <p style="color:var(--ink-2);margin:0;font-size:13.5px">${esc(tp.desc)}</p>
      </div>
      <div style="background:var(--linen);border-radius:12px;padding:18px;border:1px solid var(--line)">
        <div style="font-size:12px;color:var(--mute)">已选 <b>${checkedObjs.length}</b>/${objs.length} 件参考总价</div>
        <div class="num" style="font-size:28px;font-weight:700;color:var(--ink);margin:4px 0 6px">¥${lo}–${hi}</div>
        <div style="font-size:11.5px;color:var(--mute);margin-bottom:10px">家里已有的单品可在下方卡片右上角剔除</div>
        <button class="btn terra" style="width:100%" ${checkedObjs.length?'':'disabled style="width:100%;opacity:.5"'} onclick="addTopicBatch('${tp.slug}')">
          ＋ 将已选 ${checkedObjs.length} 件加入清单
        </button>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px">
      <h2 class="serif" style="font-size:20px;margin:0">包含好物（家里已有的单品可点卡片右上角「✓ 包含此件」剔除，总价自动重算）</h2>
    </div>
    <div class="pgrid" style="margin-bottom:28px">
      ${objs.map((p, idx) => renderProductCard(p, '0' + (idx+1), { topicSlug: tp.slug })).join('')}
    </div>

    <div style="background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:20px 22px">
      <h3 class="serif" style="margin:0 0 12px;font-size:18px">布置顺序</h3>
      ${tp.steps.map((s,i)=>`
        <div style="padding:8px 0;border-bottom:${i===tp.steps.length-1?'0':'1px dashed var(--line)'};display:flex;gap:12px;font-size:13.5px">
          <b class="num" style="color:var(--sage)">0${i+1}</b><span>${esc(s)}</span>
        </div>
      `).join('')}
    </div>
  </main>
  ${renderFooter()}`;
}

/* =========================================================================
   7. 客观平实的选购避坑参考 (#/avoid — 含免责边界声明与嵌入式替代好物卡)
   ========================================================================= */
function viewAvoid() {
  return `
  ${renderTop('')}
  <main class="wrap" style="padding-top:28px">
    <span class="tag neutral">选购避坑参考</span>
    <h1 class="serif" style="font-size:28px;margin:8px 0 6px">6 类常见易闲置家居品与替代思路</h1>
    <p style="color:var(--mute);font-size:13.5px;margin:0 0 12px">从墙面承重、厨房油烟与日常打理成本出发，帮你避开买回家容易吃灰的款式。</p>
    <div style="background:var(--linen);border:1px solid var(--line);border-radius:10px;padding:9px 14px;font-size:12.5px;color:var(--walnut);margin-bottom:20px">
      客观说明：本页仅讨论特定材质与结构在潮湿、重油烟、乳胶漆墙面等环境下的常见局限，不针对任何具体品牌或店铺，请结合自家情况参考。
    </div>
    <div class="avoid-grid">
      ${AVOID_NOTES.map(a => {
        const alt = byId(a.altId);
        const inCart = alt ? state.cart.has(alt.id) : false;
        return `
        <div class="avoid-card">
          <div>
            <span class="tag neutral">${esc(a.tagText)}</span>
            <h3>${esc(a.nm)}</h3>
            <p style="font-size:13px;color:var(--ink-2);margin:0;line-height:1.65">${esc(a.why)}</p>
          </div>
          ${alt ? `
            <div class="avoid-alt-card">
              <a href="#/product/${alt.id}">
                <img src="${alt.img}" alt="${esc(alt.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('替代好物','${alt.engine}')">
              </a>
              <div style="min-width:0">
                <div style="font-size:11.5px;color:var(--sage);font-weight:600">更省心的替代款</div>
                <a href="#/product/${alt.id}" style="font-size:13.5px;font-weight:600;color:var(--ink);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(alt.nm)}</a>
                <span class="num" style="font-size:12.5px;color:var(--mute)">¥${alt.pr[0]}–${alt.pr[1]}</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px">
                <button class="add-btn ${inCart?'in':''}" data-add-id="${alt.id}" onclick="toggleItem('${alt.id}', this)">${inCart ? '✓ 已在清单' : '＋ 加入清单'}</button>
                <a href="#/product/${alt.id}" style="font-size:12px;color:var(--sage);font-weight:600">详情 →</a>
              </div>
            </div>
          ` : ''}
        </div>`;
      }).join('')}
    </div>
  </main>
  ${renderFooter()}`;
}

function viewAbout() {
  return `
  ${renderTop('')}
  <main class="wrap" style="max-width:740px;padding-top:36px">
    <h1 class="serif" style="font-size:28px;margin-bottom:16px">关于理物间</h1>
    <div style="background:var(--card);border:1px solid var(--line);border-radius:16px;padding:26px 28px;line-height:1.85;color:var(--ink-2);font-size:14px">
      <p style="margin-top:0"><b style="color:var(--ink)">理物间</b>，既指“整理日常好物”，也谐音“挑一份得体礼物”。</p>
      <p>家里局促杂乱或氛围冷清时，往往不需要大拆大改。把插排藏进桌底、把窄缝利用起来、换一盏不刺眼的 2700K 暖光灯，居住体感就会顺畅许多。</p>
      <p style="margin-bottom:0">我们将好物按生活困扰场景与 10 个居住空间归档，标清尺寸条件、材质触感与买前留意事项；同时也支持将心仪单品生成隐藏价格的礼单链接，方便朋友乔迁或过生日时自在挑款。</p>
    </div>
  </main>
  ${renderFooter()}`;
}

/* =========================================================================
   8. 分享清单 / 无价收礼着陆页 (#/shared)
   ========================================================================= */
function parseSharedIds(params) {
  const s = params.get('s');
  if (s) {
    return s.split('.').filter(Boolean).map(code => code.startsWith('p') ? code : ('p' + code.padStart(2, '0')));
  }
  return (params.get('ids') || 'p04,p08,p28').split(',').filter(Boolean);
}

function onSharedCardClick(e, pid, isGift) {
  if (e.target.closest('button') || e.target.closest('a')) return;
  openQuickView(pid, isGift);
}

function viewShared(queryStr) {
  const params = new URLSearchParams(queryStr || '');
  const ids = parseSharedIds(params);
  const tpl = params.get('tpl') || 'gift';
  const title = params.get('t') || (tpl === 'gift' ? '送你的心意备选礼单' : '日常整理与好物清单');
  const items = ids.map(byId).filter(Boolean);
  const isGift = tpl === 'gift';
  const lo = items.reduce((s,x)=>s+x.pr[0],0), hi = items.reduce((s,x)=>s+x.pr[1],0);

  return `
  ${renderTop('', { giftMode: isGift })}
  <main class="wrap" style="padding-top:28px;max-width:960px">
    <div style="background:${isGift ? 'linear-gradient(135deg,#FDF8F5 0%,#F6EAE2 100%)' : 'var(--card)'};border:1px solid ${isGift ? '#DFC3B6' : 'var(--line)'};border-radius:16px;padding:24px 26px;margin-bottom:22px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px">
        <div>
          <span class="tag ${isGift?'mood':'order'}">${isGift ? '🎁 理物间 · 朋友自选礼单（已隐藏价格）' : '📋 理物间 · 共享好物清单'}</span>
          <h1 class="serif" style="font-size:26px;margin:8px 0 6px">${esc(title)}</h1>
          <p style="margin:0;color:var(--ink-2);font-size:13.5px">
            ${isGift
              ? '朋友挑了这几件好看好打理的日常好物，点开看看细节，选一件最合心意的直接告诉 TA。'
              : `共 ${items.length} 件好物，参考总价 ¥${lo}–${hi}。可查看每件规格或一键转存到自己的清单。`}
          </p>
        </div>
        ${!isGift && items.length ? `
          <button class="btn primary" onclick='addBatch(${JSON.stringify(items.map(x=>x.id))}, ${JSON.stringify(title)})'>＋ 转存到我的清单</button>
        ` : ''}
      </div>
    </div>

    ${items.length ? `
    <div class="pgrid three">
      ${items.map(p => `
        <article class="pcard" onclick="onSharedCardClick(event, '${p.id}', ${isGift})">
          <div class="pcard-media-wrap">
            <a href="javascript:openQuickView('${p.id}', ${isGift})">
              <img src="${p.img}" alt="${esc(p.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,8))}','${p.engine}')">
            </a>
            <button class="pcard-qv" style="opacity:1;transform:none" onclick="openQuickView('${p.id}', ${isGift})">看细节</button>
          </div>
          <div class="pcard-body">
            <a href="javascript:openQuickView('${p.id}', ${isGift})" class="pcard-title">${esc(p.nm)}</a>
            <div class="pcard-brief">${esc(p.brief)}</div>
            <div class="pcard-note">留意：${esc(p.warn)}</div>
            <div class="pcard-foot">
              ${isGift
                ? `<span style="font-size:12px;color:var(--terra);font-weight:600">心意备选</span>
                   <button class="btn sm terra" onclick="pickGiftReply('${p.id}')">💝 我喜欢这件</button>`
                : `<div class="pcard-price">¥${p.pr[0]}–${p.pr[1]}</div>
                   <button class="add-btn ${state.cart.has(p.id)?'in':''}" data-add-id="${p.id}" onclick="toggleItem('${p.id}', this)">${state.cart.has(p.id)?'✓ 已在清单':'＋ 加入清单'}</button>`
              }
            </div>
          </div>
        </article>
      `).join('')}
    </div>` : `
    <div style="background:var(--card);border:1px solid var(--line);border-radius:16px;padding:36px 24px;text-align:center">
      <div style="font-size:28px;margin-bottom:8px">🎁</div>
      <h2 class="serif" style="font-size:20px;margin:0 0 8px">清单中的好物近期已更新或调整</h2>
      <p style="color:var(--mute);font-size:13.5px;margin:0 0 18px">你可以直接逛逛理物间最新收录的实用好物与礼单专题。</p>
      <a href="#/topics" class="btn terra">浏览精选礼单专题 →</a>
    </div>`}
  </main>
  ${renderFooter()}`;
}

function pickGiftReply(idOrNm) {
  const p = byId(idOrNm);
  const nm = p ? p.nm : idOrNm;
  const msg = `我看好啦，最喜欢礼单里的「${nm}」，实用又好看，谢谢你的心意！`;
  copyTextSafe(msg);
  const m = document.getElementById('modalBody');
  if (m) {
    m.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <span class="tag mood">💝 已选中心意好礼</span>
        <button class="btn sm" onclick="closeModal()">关闭 ✕</button>
      </div>
      <div style="display:grid;grid-template-columns:${p ? '84px 1fr' : '1fr'};gap:14px;align-items:center;background:var(--card);border:1px solid #DFC3B6;border-radius:14px;padding:14px 16px;margin-bottom:14px">
        ${p ? `<img src="${p.img}" alt="${esc(nm)}" style="width:84px;height:84px;border-radius:10px;object-fit:cover" onerror="this.onerror=null;this.src=fallbackSvg('心意好礼','mood')">` : ''}
        <div>
          <div style="font-size:12px;color:var(--terra);font-weight:600;margin-bottom:3px">你挑中的礼物</div>
          <div class="serif" style="font-size:18px;font-weight:700;margin-bottom:4px">${esc(nm)}</div>
          <div style="font-size:12.5px;color:var(--mute)">已为你备好回复话术，可按需修改后粘贴到微信发给好友</div>
        </div>
      </div>
      <textarea id="giftReplyBox" style="width:100%;height:78px;border:1px solid var(--line-dark);border-radius:10px;padding:10px 12px;font-size:13px;background:var(--card);line-height:1.55;margin-bottom:12px">${esc(msg)}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">
        <button class="btn" onclick="closeModal()">再看看其他备选</button>
        <button class="btn terra" onclick="const el=document.getElementById('giftReplyBox');if(el)copyTextSafe(el.value);closeModal();showToast('✓ 已复制微信回复，快去发给好友吧')">一键复制微信回复</button>
      </div>`;
    document.getElementById('modalMask').classList.add('show');
  }
  showToast('✓ 已复制心意回复话术');
}

/* =========================================================================
   弹窗：快速预览 (支持无价礼单模式) · 3步帮挑 · 分享海报生成与下载
   ========================================================================= */
function openQuickView(id, hidePrice) {
  const p = byId(id);
  if (!p) return;
  const inCart = state.cart.has(p.id);
  const m = document.getElementById('modalBody');
  m.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <span class="tag ${p.engine==='mood'?'mood':'order'}">${esc(p.cat)} · 快速预览</span>
      <button class="btn sm" onclick="closeModal()">关闭 ✕</button>
    </div>
    <div class="qv-grid">
      <img src="${p.img}" alt="${esc(p.nm)}" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:12px" onerror="this.onerror=null;this.src=fallbackSvg('${esc(p.nm.slice(0,6))}','${p.engine}')">
      <div>
        <h3 class="serif" style="font-size:21px;margin:0 0 6px">${esc(p.nm)}</h3>
        ${hidePrice
          ? `<div style="font-size:12px;color:var(--terra);font-weight:600;margin-bottom:8px">心意备选好礼（已隐藏价格）</div>`
          : `<div class="num" style="font-size:20px;font-weight:700;color:var(--terra);margin-bottom:8px">¥${p.pr[0]}–${p.pr[1]}</div>`
        }
        <div class="qspec-bar" style="margin:8px 0">
          ${(p.specs||[]).map(kv=>`<div class="qspec-cell"><small>${esc(kv[0])}</small><b>${esc(kv[1])}</b></div>`).join('')}
        </div>
        <ul class="points-list" style="margin:8px 0 10px;font-size:13px">
          ${(p.points||[]).map(pt=>`<li>${esc(pt)}</li>`).join('')}
        </ul>
        <div class="notfor-box" style="margin-bottom:12px;padding:8px 11px;font-size:12px">
          <b>买前留意：</b>${esc(p.notFor)}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${hidePrice
            ? `<button class="btn terra" onclick="pickGiftReply('${p.id}')">💝 我喜欢这件，复制回复给好友</button>`
            : `<button class="btn primary" onclick="toggleItem('${p.id}');openQuickView('${p.id}', false)">${inCart?'✓ 已在心愿清单':'＋ 加入心愿清单'}</button>
               <a href="#/product/${p.id}" onclick="closeModal()" class="btn">完整详情与购买渠道 →</a>`
          }
        </div>
      </div>
    </div>`;
  document.getElementById('modalMask').classList.add('show');
}

function openFinderModal(step) {
  state.finder.step = step || 1;
  const m = document.getElementById('modalBody');
  m.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <b class="serif" style="font-size:19px">🧭 拿不准买哪件？3 步帮我挑</b>
      <button class="btn sm" onclick="closeModal()">关闭 ✕</button>
    </div>
    <div id="modalFinderInner">${renderFinderBody('modal')}</div>`;
  document.getElementById('modalMask').classList.add('show');
}

/* =========================================================================
   全局搜索（含聚焦热门词建议与回车直达）、心愿清单抽屉与分享导出
   ========================================================================= */
const HOT_SEARCH_KWS = ['窄缝推车', '桌下藏线', '免打孔', '浴室防霉', '乔迁礼', '飘窗垫'];

function pickHotSearch(kw) {
  const inp = document.getElementById('globalSearch');
  if (inp) inp.value = kw;
  onSearchInput(kw);
}

function matchText(haystack, kw) {
  const h = String(haystack || '').toLowerCase();
  if (h.includes(kw)) return true;
  const parts = kw.split(/\s+/).filter(Boolean);
  if (parts.length > 1 && parts.every(pt => h.includes(pt))) return true;
  if (kw.length >= 4 && /^[\u4e00-\u9fa5]+$/.test(kw)) {
    const c1 = kw.slice(0, 2), c2 = kw.slice(2);
    if (h.includes(c1) && h.includes(c2)) return true;
  }
  return false;
}

function getSearchMatches(kw) {
  const subHits = [];
  MAJOR_SCENARIOS.forEach(m => {
    m.subs.forEach(sub => {
      if (matchText(m.shortName + ' ' + sub.short + ' ' + sub.tagLine + ' ' + sub.doLine, kw)) subHits.push({ major: m, sub });
    });
  });
  const rHits = ROOMS.filter(r => matchText(r.nm + ' ' + r.brief + ' ' + r.corners.map(c=>c.nm).join(' '), kw)).slice(0, 3);
  const tHits = TOPICS.filter(t => matchText(t.tag + ' ' + t.ttl + ' ' + t.desc, kw)).slice(0, 2);
  const pHits = PRODUCTS.filter(p => matchText(p.nm + ' ' + p.alias + ' ' + p.brief + ' ' + p.cat + ' ' + (p.tags || []).join(' '), kw)).slice(0, 5);
  return { subHits, rHits, tHits, pHits };
}

function onSearchFocus(q) {
  const box = document.getElementById('searchDrop');
  if (!box) return;
  const kw = (q || '').trim();
  if (kw) { onSearchInput(kw); return; }
  box.innerHTML = `
    <div style="padding:8px 10px">
      <div style="font-size:11.5px;color:var(--mute);margin-bottom:7px">大家常搜：</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${HOT_SEARCH_KWS.map(k => `<button class="cf-pill" onclick="pickHotSearch('${esc(k)}')">${esc(k)}</button>`).join('')}
      </div>
    </div>`;
  box.classList.add('show');
}

function onSearchKey(e) {
  if (!e || e.key !== 'Enter') return;
  const kw = ((e.target && e.target.value) || '').trim().toLowerCase();
  if (!kw) return;
  const { subHits, rHits, tHits, pHits } = getSearchMatches(kw);
  let targetHash = '';
  if (pHits.length) targetHash = '#/product/' + pHits[0].id;
  else if (subHits.length) targetHash = '#/issue/' + subHits[0].major.code + '/' + subHits[0].sub.subCode;
  else if (rHits.length) targetHash = '#/room/' + rHits[0].slug;
  else if (tHits.length) targetHash = '#/topic/' + tHits[0].slug;
  if (targetHash) {
    closeSearch();
    location.hash = targetHash;
  }
}

function onSearchInput(q) {
  const box = document.getElementById('searchDrop');
  if (!box) return;
  const kw = (q || '').trim().toLowerCase();
  if (!kw) { onSearchFocus(''); return; }

  const { subHits, rHits, tHits, pHits } = getSearchMatches(kw);

  if (!subHits.length && !rHits.length && !tHits.length && !pHits.length) {
    box.innerHTML = `<div style="padding:12px;font-size:12.5px;color:var(--mute)">未找到“${esc(q)}”，试试搜：窄缝 / 免打孔 / 乔迁礼 / 飘窗垫</div>`;
  } else {
    box.innerHTML = [
      ...subHits.slice(0, 3).map(({major, sub}) => `
        <div class="s-item" onclick="location.hash='#/issue/${major.code}/${sub.subCode}';closeSearch()">
          <span>${major.icon} ${esc(sub.short)}</span>
          <span class="s-badge tag ${major.engine==='mood'?'mood':'order'}">问题</span>
        </div>`),
      ...rHits.map(r => `
        <div class="s-item" onclick="location.hash='#/room/${r.slug}';closeSearch()">
          <span>🏠 ${esc(r.nm)}</span>
          <span class="s-badge tag neutral">房间</span>
        </div>`),
      ...tHits.map(t => `
        <div class="s-item" onclick="location.hash='#/topic/${t.slug}';closeSearch()">
          <span>🎁 ${esc(t.ttl.split('：')[0])}</span>
          <span class="s-badge tag mood">专题</span>
        </div>`),
      ...pHits.map(p => `
        <div class="s-item" onclick="location.hash='#/product/${p.id}';closeSearch()">
          <span>${esc(p.nm)}</span>
          <span class="num" style="color:var(--terra);font-weight:600">¥${p.pr[0]}起</span>
        </div>`)
    ].join('');
  }
  box.classList.add('show');
}
function closeSearch() { const b = document.getElementById('searchDrop'); if (b) b.classList.remove('show'); }
document.addEventListener('click', e => { if (!e.target.closest('.search-box')) closeSearch(); });

function selectSpot(id) {
  state.activeSpot = id;
  const stage = document.getElementById('heroSceneStage');
  if (stage) stage.innerHTML = renderHeroSceneInner();
  else route(true);
}

function syncCartBadges() {
  const cnt = state.cart.size;
  const items = [...state.cart].map(byId).filter(Boolean);
  const lo = items.reduce((s,x)=>s+x.pr[0],0);
  document.querySelectorAll('[data-cart-cnt]').forEach(el => {
    el.textContent = cnt;
    el.classList.toggle('zero', cnt === 0);
  });
  document.querySelectorAll('[data-cart-lo]').forEach(el => el.textContent = lo);
  const fab = document.getElementById('mobCartFab');
  if (fab) fab.classList.toggle('has-items', cnt > 0);
  document.querySelectorAll('[data-add-id]').forEach(btn => {
    const id = btn.getAttribute('data-add-id');
    const inC = state.cart.has(id);
    btn.classList.toggle('in', inC);
    if (btn.textContent.trim().length <= 2) btn.textContent = inC ? '✓' : '＋';
    else btn.textContent = inC ? '✓ 已在清单' : '＋ 加入清单';
  });
}

function toggleItem(id) {
  if (state.cart.has(id)) {
    state.cart.delete(id);
    state.unchecked.delete(id);
    showToast('已从清单移除');
  } else {
    state.cart.add(id);
    state.unchecked.delete(id);
    showToast('✓ 已加入心愿清单');
  }
  savePersisted();
  syncCartBadges();
  renderDrawer();
}

function toggleCheckInDrawer(id) {
  if (state.unchecked.has(id)) state.unchecked.delete(id);
  else state.unchecked.add(id);
  savePersisted();
  renderDrawer();
}

function clearCart() {
  if (!state.cart.size) { showToast('心愿清单已经是空的'); return; }
  state.cart.clear();
  state.unchecked.clear();
  state.listTitle = '我的日常整理与心意礼单';
  state.customTitleEdited = false;
  const inp = document.getElementById('listTitleInput');
  if (inp) inp.value = state.listTitle;
  savePersisted();
  syncCartBadges();
  renderDrawer();
  showToast('已清空心愿清单');
}

function addBatch(ids, title) {
  if (!ids || !ids.length) return;
  ids.forEach(id => { state.cart.add(id); state.unchecked.delete(id); });
  if (title && (!state.customTitleEdited || DEFAULT_TITLES.has((state.listTitle || '').trim()))) {
    state.listTitle = title;
    const inp = document.getElementById('listTitleInput');
    if (inp) inp.value = title;
  }
  savePersisted();
  syncCartBadges();
  pulseCartBadge();
  renderDrawer();
  // Do NOT forcefully open the fullscreen drawer! Keep desktop browsing flow uninterrupted:
  showToast(`✓ 已将 ${ids.length} 件好物加入心愿清单`, '打开清单 / 转礼单 →', () => toggleDrawer(true));
}

function addCurrentRoomList(slug, cIdx) {
  const r = ROOMS.find(x => x.slug === slug) || ROOMS[0];
  const items = (cIdx >= 0 && r.corners[cIdx]) ? r.corners[cIdx].items : getRoomItems(r).map(x => x.id);
  addBatch(items, r.nm + '搭配清单');
}

function addTopicBatch(slug) {
  const tp = TOPICS.find(x => x.slug === slug) || TOPICS[0];
  const selectedIds = tp.items.filter(id => !state.topicUnchecked.has(tp.slug + ':' + id));
  if (!selectedIds.length) { showToast('请至少保留 1 件勾选好物'); return; }
  addBatch(selectedIds, tp.ttl.split('：')[0]);
}

function addSingleAndShare(id) {
  state.cart.add(id);
  state.unchecked.delete(id);
  savePersisted();
  syncCartBadges();
  renderDrawer();
  openShareModal();
}

function loadDemoCart() {
  ['p01', 'p08', 'p10', 'p04'].forEach(id => { state.cart.add(id); state.unchecked.delete(id); });
  state.listTitle = '书桌与入户日常清单';
  state.customTitleEdited = false;
  savePersisted();
  syncCartBadges();
  renderDrawer();
  showToast('✓ 已载入 4 件示例好物');
}

function toggleDrawer(open) {
  document.getElementById('drawerMask').classList.toggle('open', open);
  document.getElementById('drawer').classList.toggle('open', open);
  if (open) {
    const inp = document.getElementById('listTitleInput');
    if (inp) inp.value = state.listTitle;
    renderDrawer();
  }
}

/* 网页端一步直达电商与口令快捷复制（对用户零技术术语打扰） */
function buildPlatformSearchUrl(p, ch) {
  const q = encodeURIComponent(p.nm);
  if (ch.p === '京东') return `https://search.jd.com/Search?keyword=${q}`;
  if (ch.p === '淘宝') return `https://s.taobao.com/search?q=${q}`;
  if (ch.p === '拼多多') return `https://mobile.yangkeduo.com/search_result.html?search_key=${q}`;
  return `https://www.baidu.com/s?wd=${encodeURIComponent(ch.p + ' ' + p.nm)}`;
}

function buildChannelCode(ch) {
  if (ch && ch.code) return ch.code;
  if (ch && (ch.p === '淘宝' || ch.p === '天猫')) return 'tb';
  if (ch && ch.p === '京东') return 'jd';
  if (ch && ch.p === '拼多多') return 'pdd';
  return 'ext';
}

function buildChannelHref(p, ch, src) {
  const isStaticOnlyHost = typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname || '');
  if (!isStaticOnlyHost && typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
    const chCode = buildChannelCode(ch);
    return `${CLOUD_ENDPOINTS.redirect}?pid=${encodeURIComponent(p.id)}&ch=${encodeURIComponent(chCode)}&src=${encodeURIComponent(src || 'web')}`;
  }
  if (ch && ch.url && /^https?:\/\//i.test(ch.url)) return ch.url;
  return buildPlatformSearchUrl(p, ch);
}

function copyTextSafe(str) {
  const s = String(str || '');
  const fallback = () => {
    try {
      if (typeof document === 'undefined' || !document.createElement || !document.body) return false;
      const ta = document.createElement('textarea');
      ta.value = s;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(s).catch(() => { fallback(); });
  } else {
    fallback();
  }
}

function onDirectChannelClick(pid, chIdx, src) {
  const p = byId(pid);
  if (!p) return;
  const ch = p.channels[chIdx] || p.channels[0];
  if (!ch) return;
  // 合规：网页跳转绝不静默写剪贴板口令，仅在显式点击「复制口令」时写入
  showToast(`✓ 已在新标签页打开${ch.p}（参考价 ¥${ch.price} 起）`);
}

function handleDirectBuy(pid, chIdx, src) {
  onDirectChannelClick(pid, chIdx, src);
}

function copyKlById(pid, chIdx) {
  const p = byId(pid);
  if (!p) return;
  const ch = p.channels[chIdx] || p.channels[0];
  if (!ch || !ch.kl) return;
  copyTextSafe(ch.kl);
  // 异步上报口令复制信标，便于统计口令转化（不阻塞交互）
  const isHttp = typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:') && !/\.github\.io$/i.test(location.hostname || '');
  if (isHttp && typeof navigator !== 'undefined' && navigator.sendBeacon) {
    try {
      navigator.sendBeacon(`${CLOUD_ENDPOINTS.redirect}?pid=${encodeURIComponent(p.id)}&ch=${encodeURIComponent(buildChannelCode(ch))}&act=copy_kl&src=kl_btn`);
    } catch (_) {}
  }
  showToast(`✓ 已复制「${p.nm}」口令 ${ch.kl}`);
}

function renderDrawer() {
  const allItems = [...state.cart].map(byId).filter(Boolean);
  const checkedItems = getCheckedCartItems();
  const body = document.getElementById('drawerBody');
  const foot = document.getElementById('drawerFoot');
  if (!body || !foot) return;

  if (!allItems.length) {
    body.innerHTML = `
      <div style="text-align:center;padding:48px 16px;color:var(--mute)">
        <div style="font-size:28px;margin-bottom:8px">🧺</div>
        <div style="font-size:14px;color:var(--ink-2);font-weight:500;margin-bottom:6px">心愿清单还是空的</div>
        <div style="font-size:12.5px;margin-bottom:16px">挑几件心仪好物加入，支持汇总预算或生成隐藏价格的朋友礼单</div>
        <button class="btn sm terra" onclick="loadDemoCart()">载入 4 件示例试试</button>
      </div>`;
    foot.innerHTML = `<button class="btn" style="width:100%" onclick="toggleDrawer(false)">继续浏览</button>`;
    return;
  }

  const orderItems = allItems.filter(x => x.engine === 'order');
  const moodItems = allItems.filter(x => x.engine === 'mood');
  const lo = checkedItems.reduce((s,x)=>s+x.pr[0],0), hi = checkedItems.reduce((s,x)=>s+x.pr[1],0);

  const renderGroup = (arr, label) => arr.length ? `
    <div class="d-group-ttl">${label} (${arr.length}) · 取消勾选可不计入分享</div>
    ${arr.map(x => {
      const ch = x.channels[0];
      const checked = !state.unchecked.has(x.id);
      return `
      <div class="d-item ${checked?'':'off'}">
        <input type="checkbox" ${checked?'checked':''} onchange="toggleCheckInDrawer('${x.id}')" style="accent-color:var(--sage);width:15px;height:15px;cursor:pointer">
        <img src="${x.img}" alt="${esc(x.nm)}" onerror="this.onerror=null;this.src=fallbackSvg('${esc(x.nm.slice(0,4))}','${x.engine}')">
        <div style="min-width:0">
          <a href="#/product/${x.id}" onclick="toggleDrawer(false)" class="d-item-nm">${esc(x.nm)}</a>
          <div class="d-item-sub">
            <span class="num">¥${x.pr[0]}–${x.pr[1]}</span>
            <a href="${buildChannelHref(x, ch, 'wishlist_drawer')}" target="_blank" rel="noopener noreferrer" style="color:var(--sage);font-weight:600" onclick="onDirectChannelClick('${x.id}', 0, 'wishlist_drawer')">去${esc(ch.p)} →</a>
            ${ch.kl ? `<button style="color:var(--terra)" onclick="copyKlById('${x.id}', 0)">口令</button>` : ''}
          </div>
        </div>
        <button style="font-size:12px;color:var(--mute)" onclick="toggleItem('${x.id}')">删</button>
      </div>`;
    }).join('')}` : '';

  body.innerHTML = renderGroup(orderItems, '收纳理顺') + renderGroup(moodItems, '心情回血');
  foot.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px">
      <span style="font-size:12px;color:var(--mute)">已勾 <b>${checkedItems.length}</b>/${allItems.length} 件 · 参考合计</span>
      <span class="num" style="font-size:21px;font-weight:700">¥${lo}–${hi}</span>
    </div>
    <div style="font-size:11px;color:var(--mute);margin-bottom:9px">注：部分外跳购买链接含电商推广分成</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button class="btn terra" ${checkedItems.length?'':'disabled style="opacity:.5"'} onclick="openShareModal()">生成分享卡 / 礼单</button>
      <button class="btn primary" ${checkedItems.length?'':'disabled style="opacity:.5"'} onclick="copyShareText()">复制分享链接</button>
    </div>`;
}

/* 短链与紧凑参数双模分享 URL（接入 /api/share 自动升级 /s/:code 短链，兼容离线回退） */
const _shortUrlCache = {};

function buildShareHash() {
  const items = getCheckedCartItems();
  const compactCodes = items.map(x => x.id.replace(/^p/, '')).join('.');
  return `#/shared?s=${encodeURIComponent(compactCodes)}&tpl=${encodeURIComponent(state.shareTpl)}&t=${encodeURIComponent(state.listTitle)}`;
}

function buildShareFullUrl() {
  const base = location.href.split('#')[0];
  return base + buildShareHash();
}

function getActiveShareUrl() {
  const hashKey = buildShareHash();
  return _shortUrlCache[hashKey] || buildShareFullUrl();
}

function tryUpgradeShortShareUrl() {
  if (typeof fetch !== 'function' || typeof location === 'undefined') return;
  if (!(location.protocol === 'http:' || location.protocol === 'https:') || /\.github\.io$/i.test(location.hostname || '')) return;
  const hashKey = buildShareHash();
  if (_shortUrlCache[hashKey]) return;

  const items = getCheckedCartItems();
  const compactCodes = items.map(x => x.id.replace(/^p/, '')).join('.');
  fetch(CLOUD_ENDPOINTS.share, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ s: compactCodes, tpl: state.shareTpl, t: state.listTitle })
  })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data && data.ok && data.shortPath) {
        const origin = location.origin || location.href.split('/').slice(0, 3).join('/');
        _shortUrlCache[hashKey] = origin + data.shortPath;
        const ta = document.getElementById('shareTextBox');
        if (ta) ta.value = getShareText();
        const qrEl = document.getElementById('shareQrImg');
        if (qrEl) qrEl.src = buildQrSvg(getActiveShareUrl(), state.shareTpl === 'gift' ? '#B85D43' : '#2B4C43');
      }
    })
    .catch(() => {});
}

function getShareText() {
  const items = getCheckedCartItems();
  const lo = items.reduce((s,x)=>s+x.pr[0],0), hi = items.reduce((s,x)=>s+x.pr[1],0);
  const url = getActiveShareUrl();
  if (state.shareTpl === 'gift') {
    return `🎁【${state.listTitle}】\n在理物间挑了几件好看好打理的日常好物，点开看看最喜欢哪件告诉我（页面已隐藏价格）：\n` +
      items.map((x,i) => `${i+1}. ${x.nm}`).join('\n') +
      `\n👉 打开礼单挑款：${url}`;
  }
  return `📋【${state.listTitle}】共 ${items.length} 件好物｜参考合计 ¥${lo}–${hi}\n` +
    items.map((x,i) => `${i+1}. ${x.nm}（¥${x.pr[0]}–${x.pr[1]}）`).join('\n') +
    `\n👉 查看规格与买前留意：${url}`;
}

function copyShareText() {
  const txt = getShareText();
  copyTextSafe(txt);
  showToast('✓ 已复制分享文案与链接');
}

function selectShareTpl(tpl, defaultTitle) {
  state.shareTpl = tpl;
  if (!state.customTitleEdited || DEFAULT_TITLES.has((state.listTitle || '').trim())) {
    state.listTitle = defaultTitle;
    const inp = document.getElementById('listTitleInput');
    if (inp) inp.value = defaultTitle;
  }
  savePersisted();
  openShareModal();
}

function previewSharedPage() {
  const hash = buildShareHash();
  closeModal();
  toggleDrawer(false);
  location.hash = hash;
}

/* =========================================================================
   ISO/IEC 18004 标准真实可扫码 QR Code 编码器（Byte Mode, Level L, V1–V10）
   ========================================================================= */
const _QR_VER_L = [
  null,
  { total: 26, ec: 7, groups: [[1, 19]], align: [] },
  { total: 44, ec: 10, groups: [[1, 34]], align: [6, 18] },
  { total: 70, ec: 15, groups: [[1, 55]], align: [6, 22] },
  { total: 100, ec: 20, groups: [[1, 80]], align: [6, 26] },
  { total: 134, ec: 26, groups: [[1, 108]], align: [6, 30] },
  { total: 172, ec: 18, groups: [[2, 68]], align: [6, 34] },
  { total: 196, ec: 20, groups: [[2, 78]], align: [6, 22, 38] },
  { total: 242, ec: 24, groups: [[2, 97]], align: [6, 24, 42] },
  { total: 292, ec: 30, groups: [[2, 116]], align: [6, 26, 46] },
  { total: 346, ec: 18, groups: [[2, 68], [2, 69]], align: [6, 28, 50] }
];
const _GF_EXP = new Uint8Array(512);
const _GF_LOG = new Uint8Array(256);
(function initGf() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    _GF_EXP[i] = x;
    _GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) _GF_EXP[i] = _GF_EXP[i - 255];
})();

function _gfMul(a, b) { return (a === 0 || b === 0) ? 0 : _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]; }
function _rsGen(deg) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < deg; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = _GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= _gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}
function _rsEc(data, ecLen) {
  const gen = _rsGen(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const f = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (f !== 0) {
      for (let j = 0; j < ecLen; j++) rem[j] ^= _gfMul(gen[j + 1], f);
    }
  }
  return rem;
}
function _toUtf8(str) {
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
  const out = [];
  const enc = unescape(encodeURIComponent(str));
  for (let i = 0; i < enc.length; i++) out.push(enc.charCodeAt(i));
  return out;
}

function encodeQrMatrix(text) {
  let bytes = _toUtf8(String(text || ''));
  if (bytes.length > 270) bytes = _toUtf8(String(text || '').split('&t=')[0]);
  let ver = 1;
  while (ver <= 10) {
    const sp = _QR_VER_L[ver];
    const cap = sp.groups.reduce((s, g) => s + g[0] * g[1], 0);
    if (Math.ceil((4 + (ver <= 9 ? 8 : 16) + bytes.length * 8) / 8) <= cap) break;
    ver++;
  }
  if (ver > 10) ver = 10;
  const spec = _QR_VER_L[ver];
  const dataCap = spec.groups.reduce((s, g) => s + g[0] * g[1], 0);
  const maxBytes = dataCap - (ver <= 9 ? 2 : 3);
  if (bytes.length > maxBytes) bytes = bytes.slice(0, maxBytes);

  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(bytes.length, ver <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const term = Math.min(4, dataCap * 8 - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = new Uint8Array(dataCap);
  for (let i = 0; i < bits.length / 8; i++) {
    let w = 0;
    for (let j = 0; j < 8; j++) w = (w << 1) | bits[i * 8 + j];
    dataWords[i] = w;
  }
  for (let i = bits.length / 8, p = 0; i < dataCap; i++, p++) dataWords[i] = (p % 2 === 0) ? 0xEC : 0x11;

  const dBlocks = [], ecBlocks = [];
  let off = 0;
  for (const [cnt, len] of spec.groups) {
    for (let b = 0; b < cnt; b++) {
      const blk = dataWords.slice(off, off + len);
      off += len;
      dBlocks.push(blk);
      ecBlocks.push(_rsEc(blk, spec.ec));
    }
  }
  const finalBytes = [];
  const maxDLen = Math.max(...dBlocks.map(b => b.length));
  for (let i = 0; i < maxDLen; i++) for (const blk of dBlocks) if (i < blk.length) finalBytes.push(blk[i]);
  for (let i = 0; i < spec.ec; i++) for (const eb of ecBlocks) finalBytes.push(eb[i]);

  const size = 17 + 4 * ver;
  const mat = Array.from({ length: size }, () => new Uint8Array(size));
  const resv = Array.from({ length: size }, () => new Uint8Array(size));
  const setM = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    mat[r][c] = dark ? 1 : 0;
    resv[r][c] = 1;
  };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inO = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        setM(r, c, inO && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)));
      }
    }
  };
  finder(0, 0); finder(0, size - 7); finder(size - 7, 0);

  for (const r0 of spec.align) {
    for (const c0 of spec.align) {
      if ((r0 <= 8 && c0 <= 8) || (r0 <= 8 && c0 >= size - 8) || (r0 >= size - 8 && c0 <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setM(r0 + dr, c0 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  }
  for (let i = 8; i < size - 8; i++) {
    if (!resv[6][i]) setM(6, i, i % 2 === 0);
    if (!resv[i][6]) setM(i, 6, i % 2 === 0);
  }
  setM(4 * ver + 9, 8, true);
  for (let i = 0; i < 9; i++) { resv[8][i] = 1; resv[i][8] = 1; }
  for (let i = 0; i < 8; i++) { resv[8][size - 1 - i] = 1; resv[size - 1 - i][8] = 1; }

  if (ver >= 7) {
    let rem = ver << 12;
    for (let i = 17; i >= 12; i--) if ((rem >>> i) & 1) rem ^= (0x1F25 << (i - 12));
    const vInfo = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((vInfo >>> i) & 1) === 1;
      const r = Math.floor(i / 3), c = size - 11 + (i % 3);
      setM(r, c, dark); setM(c, r, dark);
    }
  }

  const allBits = [];
  for (const b of finalBytes) for (let i = 7; i >= 0; i--) allBits.push((b >>> i) & 1);
  let bi = 0, up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      const r = up ? (size - 1 - v) : v;
      for (let dc = 0; dc < 2; dc++) {
        const c = right - dc;
        if (!resv[r][c]) {
          const bit = bi < allBits.length ? allBits[bi++] : 0;
          mat[r][c] = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
        }
      }
    }
    up = !up;
  }

  const fmt = 0x77C4;
  const tl = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  for (let i = 0; i < 15; i++) mat[tl[i][0]][tl[i][1]] = (fmt >>> (14 - i)) & 1;
  for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
  for (let i = 0; i < 8; i++) mat[8][size - 8 + i] = (fmt >>> (7 - i)) & 1;

  return { size, modules: mat, version: ver };
}

function buildQrSvg(urlStr, fgColor) {
  const { size, modules } = encodeQrMatrix(urlStr);
  const pad = 2;
  const total = size + pad * 2;
  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="${fgColor}"/>`;
    }
  }
  return `data:image/svg+xml;utf8,` + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-${pad} -${pad} ${total} ${total}" shape-rendering="crispEdges"><rect x="-${pad}" y="-${pad}" width="${total}" height="${total}" rx="2" fill="#FFFFFF"/>${rects}</svg>`);
}

function drawQrOnCanvas(ctx, x0, y0, boxSize, urlStr, fgColor) {
  const { size, modules } = encodeQrMatrix(urlStr);
  const pad = 2;
  const cell = boxSize / (size + pad * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x0, y0, boxSize, boxSize);
  ctx.strokeStyle = '#E6DFD5';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, y0, boxSize, boxSize);
  ctx.fillStyle = fgColor;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        ctx.fillRect(
          Math.round(x0 + (c + pad) * cell),
          Math.round(y0 + (r + pad) * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }
}

function openShareModal() {
  const items = getCheckedCartItems();
  if (!items.length) { showToast('请先勾选至少 1 件好物'); return; }
  const lo = items.reduce((s,x)=>s+x.pr[0],0), hi = items.reduce((s,x)=>s+x.pr[1],0);
  const isGift = state.shareTpl === 'gift';
  const shareUrl = getActiveShareUrl();
  const qrImg = buildQrSvg(shareUrl, isGift ? '#B85D43' : '#2B4C43');
  const m = document.getElementById('modalBody');

  m.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 class="serif" style="margin:0;font-size:20px">生成分享长图 & 朋友自选礼单</h3>
      <button class="btn sm" onclick="closeModal()">关闭 ✕</button>
    </div>
    <div class="poster-wrap">
      <div class="poster-card ${isGift?'gift-mode':''}">
        <div style="font-size:11px;color:${isGift?'var(--terra)':'var(--sage)'};font-weight:600;letter-spacing:.05em">
          ${isGift ? '🎁 理物间 · 心意自选礼单' : '📋 理物间 · 日常好物清单'}
        </div>
        <div class="serif" style="font-size:18px;font-weight:700;margin:6px 0">${esc(state.listTitle)}</div>
        ${isGift ? `
          <div style="font-size:11.5px;color:var(--walnut);background:rgba(255,255,255,0.78);padding:5px 9px;border-radius:7px;margin-bottom:9px">
            已隐藏全部价格，收礼人扫码或点链接仅展示好物细节
          </div>
        ` : `
          <div class="num" style="font-size:22px;font-weight:700;color:var(--sage);margin-bottom:9px">¥${lo}–${hi} <small style="font-size:11.5px;color:var(--mute);font-weight:400">/ ${items.length}件好物</small></div>
        `}
        <div style="max-height:195px;overflow-y:auto">
          ${items.map(x => `
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:5px 0;border-bottom:1px dashed var(--line-dark)">
              <span>${esc(x.nm.slice(0, 13))}</span>
              <span class="num" style="color:var(--ink-2);flex-shrink:0">${isGift ? '备选好礼' : '¥' + x.pr[0] + '起'}</span>
            </div>`).join('')}
        </div>
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="font-size:11px;color:var(--ink-2);line-height:1.45">
            <b style="color:var(--ink);display:block">理物间 · 微信扫码看好物细节</b>
            ${isGift ? '挑一件最合心意的告诉我' : '附关键尺寸与买前留意'}
          </div>
          <img id="shareQrImg" src="${qrImg}" alt="礼单二维码" style="width:62px;height:62px;border-radius:6px;border:1px solid var(--line);flex-shrink:0">
        </div>
      </div>

      <div>
        <div style="font-size:12.5px;font-weight:600;margin-bottom:8px">切换分享用途（若已自定义清单名会自动保留）：</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px">
          <button class="btn sm ${state.shareTpl==='self'?'primary':''}" onclick="selectShareTpl('self','我的日常整理清单')">自用备忘单</button>
          <button class="btn sm ${state.shareTpl==='rental'?'primary':''}" onclick="selectShareTpl('rental','角落微改造参考清单')">改造参考单</button>
          <button class="btn sm ${state.shareTpl==='gift'?'terra':''}" onclick="selectShareTpl('gift','送你的新居心意礼单')">🎁 朋友礼单（隐藏价格）</button>
        </div>
        <textarea id="shareTextBox" style="width:100%;height:142px;border:1px solid var(--line-dark);border-radius:10px;padding:11px;font-size:12px;background:var(--card);line-height:1.55" readonly>${esc(getShareText())}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn primary" onclick="copyShareText()">复制文案与链接</button>
          <button class="btn terra" onclick="downloadPosterPng()">⬇ 生成高清带码海报</button>
          <button class="btn sm" onclick="previewSharedPage()">预览好友打开效果 →</button>
        </div>
      </div>
    </div>`;
  document.getElementById('modalMask').classList.add('show');
  tryUpgradeShortShareUrl();
}

function downloadPosterPng() {
  const items = getCheckedCartItems();
  if (!items.length) return;
  const isGift = state.shareTpl === 'gift';
  const lo = items.reduce((s,x)=>s+x.pr[0],0), hi = items.reduce((s,x)=>s+x.pr[1],0);
  const fullShareUrl = getActiveShareUrl();

  const W = 720;
  const rowH = 74;
  const H = 250 + items.length * rowH + 190;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, isGift ? '#FDF8F5' : '#FFFDF9');
  grad.addColorStop(1, isGift ? '#F5E7DF' : '#F3ECE1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = isGift ? '#DFC3B6' : '#D5CCBE';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.fillStyle = isGift ? '#B85D43' : '#2B4C43';
  ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(isGift ? '理物间 · 心意自选礼单' : '理物间 · 日常好物清单', 60, 84);

  ctx.fillStyle = '#22201D';
  ctx.font = 'bold 33px "Songti SC", "Microsoft YaHei", serif';
  ctx.fillText(state.listTitle.slice(0, 18), 60, 136);

  ctx.fillStyle = isGift ? '#B85D43' : '#2B4C43';
  ctx.font = 'bold 25px Georgia, "PingFang SC", sans-serif';
  ctx.fillText(
    isGift ? `共 ${items.length} 件备选好礼 · 扫码看细节挑一件喜欢的` : `共 ${items.length} 件好物 ｜ 参考合计 ¥${lo}–${hi}`,
    60, 182
  );

  ctx.strokeStyle = '#DED6C9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(60, 212);
  ctx.lineTo(W - 60, 212);
  ctx.stroke();

  items.forEach((item, idx) => {
    const y = 256 + idx * rowH;
    ctx.fillStyle = '#22201D';
    ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${idx + 1}. ${item.nm.slice(0, 19)}`, 60, y);

    const specLine = (item.badge || (item.specs && item.specs[0] ? item.specs[0][1] : '')) + ' · ' + item.brief.slice(0, 14);
    ctx.fillStyle = '#8C8479';
    ctx.font = '400 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(specLine, 88, y + 26);

    ctx.fillStyle = isGift ? '#B85D43' : '#57524A';
    ctx.font = '600 21px Georgia, "PingFang SC", sans-serif';
    const rightTxt = isGift ? '心意好礼' : `¥${item.pr[0]}–${item.pr[1]}`;
    const tw = ctx.measureText(rightTxt).width;
    ctx.fillText(rightTxt, W - 60 - tw, y + 6);

    ctx.strokeStyle = '#E8E0D4';
    ctx.beginPath();
    ctx.moveTo(60, y + 42);
    ctx.lineTo(W - 60, y + 42);
    ctx.stroke();
  });

  const qrSize = 118;
  const qrX = W - 60 - qrSize;
  const qrY = H - 50 - qrSize;
  drawQrOnCanvas(ctx, qrX, qrY, qrSize, fullShareUrl, isGift ? '#B85D43' : '#2B4C43');

  ctx.fillStyle = '#22201D';
  ctx.font = '600 21px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('理物间 · 理顺空间，也挑好礼', 60, qrY + 46);
  ctx.fillStyle = '#8C8479';
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(isGift ? '右侧微信扫码看好物细节（已隐藏价格）' : '右侧微信扫码查看关键尺寸与买前留意', 60, qrY + 78);

  try {
    const dataUrl = canvas.toDataURL('image/png');
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const isMobileOrWx = /MicroMessenger|iPhone|iPad|Android/i.test(ua);

    if (isMobileOrWx) {
      const m = document.getElementById('modalBody');
      if (m) {
        m.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <b class="serif" style="font-size:18px">📱 长按下方海报保存到相册</b>
            <button class="btn sm" onclick="openShareModal()">← 返回</button>
          </div>
          <div style="background:var(--linen);padding:8px 12px;border-radius:9px;font-size:12.5px;color:var(--terra);font-weight:600;text-align:center;margin-bottom:10px">
            微信或手机浏览器内请直接「长按下方图片」保存或转发给好友
          </div>
          <img src="${dataUrl}" alt="理物间分享海报" style="width:100%;max-width:420px;margin:0 auto;border-radius:12px;box-shadow:var(--shadow-md)" />`;
        document.getElementById('modalMask').classList.add('show');
      }
      return;
    }

    const link = document.createElement('a');
    link.download = `理物间-${state.listTitle}.png`;
    link.href = dataUrl;
    link.click();
    showToast('✓ 已导出带可扫二维码的高清 PNG 海报');
  } catch (e) {
    showToast('请复制分享链接发送给好友');
  }
}

function closeModal() { document.getElementById('modalMask').classList.remove('show'); }

/* Router */
function route(keepScroll) {
  const rawHash = location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = rawHash.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  let html = '';

  if (parts[0] !== 'product' && parts[0] !== 'shared') {
    state.lastListHash = location.hash || '#/';
  }

  if (pathPart === '/' || !parts.length) html = viewHome();
  else if (parts[0] === 'issues') html = viewIssues('');
  else if (parts[0] === 'issue') html = parts[2] ? viewSceneChecklist(parts[1], parts[2]) : viewIssues(parts[1]);
  else if (parts[0] === 'rooms') html = viewRooms();
  else if (parts[0] === 'room') html = viewRoomDetail(parts[1], parts[2]);
  else if (parts[0] === 'cats') html = viewCats();
  else if (parts[0] === 'product') html = viewProduct(parts[1]);
  else if (parts[0] === 'topics' || parts[0] === 'plans') html = viewTopics();
  else if (parts[0] === 'topic' || parts[0] === 'plan') html = viewTopicDetail(parts[1]);
  else if (parts[0] === 'avoid') html = viewAvoid();
  else if (parts[0] === 'shared') html = viewShared(queryPart);
  else if (parts[0] === 'about') html = viewAbout();
  else html = viewHome();

  document.getElementById('app').innerHTML = html;
  if (typeof document !== 'undefined') {
    let pageTitle = `${SITE_META.name} — ${SITE_META.tagline}`;
    if (parts[0] === 'issues') pageTitle = `按生活困扰找解法 — ${SITE_META.name}`;
    else if (parts[0] === 'issue') {
      const mj = MAJOR_SCENARIOS.find(m => m.code === parts[1]);
      const sb = mj && parts[2] ? mj.subs.find(s => s.subCode === parts[2]) : null;
      if (sb) pageTitle = `${sb.short} — ${SITE_META.name}`;
      else if (mj) pageTitle = `${mj.shortName} — ${SITE_META.name}`;
    } else if (parts[0] === 'rooms') pageTitle = `按房间逛好物 — ${SITE_META.name}`;
    else if (parts[0] === 'room') {
      const rm = ROOMS.find(r => r.slug === parts[1]);
      if (rm) pageTitle = `${rm.nm}搭配好物 — ${SITE_META.name}`;
    } else if (parts[0] === 'cats') pageTitle = `按品类挑好物 — ${SITE_META.name}`;
    else if (parts[0] === 'product') {
      const prd = byId(parts[1]);
      if (prd) pageTitle = `${prd.nm} — ${SITE_META.name}`;
    } else if (parts[0] === 'topics' || parts[0] === 'plans') pageTitle = `专题清单 — ${SITE_META.name}`;
    else if (parts[0] === 'topic' || parts[0] === 'plan') {
      const tp = TOPICS.find(t => t.slug === parts[1]);
      if (tp) pageTitle = `${tp.ttl.split('：')[0]} — ${SITE_META.name}`;
    } else if (parts[0] === 'avoid') pageTitle = `选购避坑参考 — ${SITE_META.name}`;
    else if (parts[0] === 'shared') pageTitle = `分享礼单与好物清单 — ${SITE_META.name}`;
    else if (parts[0] === 'about') pageTitle = `关于我们 — ${SITE_META.name}`;
    document.title = pageTitle;
  }
  syncCartBadges();
  if (!keepScroll) window.scrollTo({ top: 0, behavior: 'instant' });
}

window.addEventListener('hashchange', () => {
  state.pdetTab = 'photo';
  route();
});
document.addEventListener('DOMContentLoaded', () => {
  route();
  renderDrawer();
});
