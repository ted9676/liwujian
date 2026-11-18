// functions/api/go.js — Cloudflare Pages Function
// 功能：1) 电商真实推广链接 302 跳转（未填推广链时自动兜底至对应平台搜索页）
//      2) 微信内置浏览器点淘宝链接时，自动展示带优惠提示、双内核剪贴板兜底与合规声明的淘口令页
//      3) 支持 act=copy_kl 口令复制信标；统计优先走 Analytics Engine，KV 采用内存微批合并防打爆免费配额

import { EDGE_PRODUCTS } from '../_data/catalog.js';

const kvPendingCounts = new Map();
let lastKvFlushTime = 0;

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildFallbackSearchUrl(p, ch) {
  const q = encodeURIComponent(p.nm);
  if (ch.p === '京东' || ch.code === 'jd') return `https://search.jd.com/Search?keyword=${q}`;
  if (ch.p === '拼多多' || ch.code === 'pdd') return `https://mobile.yangkeduo.com/search_result.html?search_key=${q}`;
  return `https://s.taobao.com/search?q=${q}`;
}

async function flushBufferedClicksToKv(kv) {
  const entries = [...kvPendingCounts.entries()];
  kvPendingCounts.clear();
  for (const [kvKey, delta] of entries) {
    try {
      const prev = parseInt((await kv.get(kvKey)) || '0', 10) || 0;
      await kv.put(kvKey, String(prev + delta));
    } catch (_) {}
  }
}

function recordAnalytics(context, product, chCode, act, src) {
  const { env } = context;
  if (!env) return;

  // 1. Zero-quota-anxiety Cloudflare Workers Analytics Engine (100,000 free events/day)
  if (env.LIWUJIAN_AE && typeof env.LIWUJIAN_AE.writeDataPoint === 'function') {
    try {
      env.LIWUJIAN_AE.writeDataPoint({
        blobs: [product.id, chCode, act, src],
        doubles: [1],
        indexes: [product.id]
      });
    } catch (_) {}
  }

  // 2. Throttled KV aggregation (flushes at most once every 60s per edge isolate to protect 1,000/day free KV write limit)
  if (env.LIWUJIAN_KV && env.ENABLE_KV_STATS !== 'false' && typeof context.waitUntil === 'function') {
    const month = new Date().toISOString().slice(0, 7);
    const kvKey = `clicks:${month}:${product.id}:${chCode}`;
    kvPendingCounts.set(kvKey, (kvPendingCounts.get(kvKey) || 0) + 1);

    const now = Date.now();
    if (env.__TEST_IMMEDIATE_FLUSH || (now - lastKvFlushTime >= 60000)) {
      lastKvFlushTime = now;
      context.waitUntil(flushBufferedClicksToKv(env.LIWUJIAN_KV));
    }
  }
}

function buildWeChatTaobaoHtml(product, ch) {
  const hasKl = Boolean(ch.kl);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="referrer" content="no-referrer" />
  <title>${escHtml(product.nm)} — 前往淘宝查看</title>
  <style>
    body { margin: 0; font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; background: #FAF7F2; color: #22201D; padding: 20px 16px; }
    .tip-bar { background: #2B4C43; color: #fff; padding: 12px 16px; border-radius: 12px; font-size: 13.5px; line-height: 1.5; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .card { background: #FFFFFF; border: 1px solid #E6DFD5; border-radius: 16px; padding: 20px; box-shadow: 0 8px 24px rgba(34,32,29,0.06); max-width: 460px; margin: 0 auto; }
    .prod { display: flex; gap: 14px; align-items: center; margin-bottom: 16px; }
    .prod img { width: 76px; height: 76px; border-radius: 10px; object-fit: cover; background: #F2ECE3; flex-shrink: 0; }
    .price { color: #B85D43; font-weight: 700; font-size: 19px; margin: 4px 0; }
    .coupon-pill { display: inline-block; background: #F8EAE4; color: #B85D43; border: 1px solid #E5C2B3; font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 6px; margin-top: 2px; }
    .warn { background: #F4EFE8; color: #5C3D28; font-size: 12.5px; padding: 9px 12px; border-radius: 9px; margin-bottom: 16px; line-height: 1.5; }
    .kl-box { background: #FDF8F5; border: 1px dashed #B85D43; border-radius: 12px; padding: 14px; text-align: center; margin-bottom: 14px; }
    .kl-code { font-family: monospace; font-size: 16px; font-weight: 700; color: #B85D43; background: #fff; padding: 6px 12px; border-radius: 6px; display: inline-block; margin: 6px 0; user-select: all; word-break: break-all; }
    .btn { display: block; width: 100%; box-sizing: border-box; padding: 12px 16px; border-radius: 99px; border: 0; font-size: 14.5px; font-weight: 600; cursor: pointer; text-align: center; text-decoration: none; margin-bottom: 10px; }
    .btn-primary { background: #B85D43; color: #fff; }
    .btn-ghost { background: #F2ECE3; color: #22201D; }
    .ad-note { margin-top: 12px; text-align: center; font-size: 11.5px; color: #8C8479; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="tip-bar">
      <span>微信内无法直接打开淘宝网页，可复制口令或点右上角 <b>···</b> 用浏览器打开</span>
      <span style="font-size:18px;flex-shrink:0">↗</span>
    </div>
    <div class="prod">
      ${product.img ? `<img src="${escHtml(product.img)}" alt="${escHtml(product.nm)}" />` : ''}
      <div>
        <div style="font-weight:600;font-size:15.5px;line-height:1.35">${escHtml(product.nm)}</div>
        <div class="price">¥${escHtml(ch.price)} 起 <small style="font-size:12px;color:#8C8479;font-weight:400">· ${escHtml(ch.p)}参考价</small></div>
        ${ch.coupon ? `<span class="coupon-pill">${escHtml(ch.coupon)}</span>` : ''}
      </div>
    </div>
    ${product.warn ? `<div class="warn"><b>买前留意：</b>${escHtml(product.warn)}</div>` : ''}
    ${hasKl ? `
      <div class="kl-box">
        <div style="font-size:12.5px;color:#57524A">专属淘口令（复制后打开手机淘宝自动弹出）</div>
        <div class="kl-code" id="klText">${escHtml(ch.kl)}</div>
        <button class="btn btn-primary" id="copyBtn" onclick="copyKl()">一键复制淘口令</button>
      </div>
    ` : `
      <button class="btn btn-primary" id="copyNameBtn" onclick="copyName()">复制商品名称去淘宝搜索</button>
    `}
    <a class="btn btn-ghost" href="/#/product/${encodeURIComponent(product.id)}">← 返回理物间查看详情</a>
    <div class="ad-note">推广链接提示：本页含电商平台导购推广口令/链接，实际价格以平台结算页为准</div>
  </div>
  <script>
    function copyWithFallback(str, onDone) {
      function fallbackCopy() {
        try {
          var ta = document.createElement('textarea');
          ta.value = str;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          onDone(ok);
        } catch (e) {
          onDone(false);
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(str).then(function(){ onDone(true); }).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    }
    function copyKl() {
      var txt = ${JSON.stringify(ch.kl || '')};
      copyWithFallback(txt, function(ok) {
        var b = document.getElementById('copyBtn');
        if (b) b.textContent = ok ? '✓ 已复制！现在打开手机淘宝即可' : '请长按上方虚线框内口令手动复制';
      });
    }
    function copyName() {
      var nm = ${JSON.stringify(product.nm)};
      copyWithFallback(nm, function(ok) {
        var b = document.getElementById('copyNameBtn');
        if (b) b.textContent = ok ? '✓ 已复制商品名，打开手机淘宝搜索即可' : nm;
      });
    }
  </script>
</body>
</html>`;
}

async function handleGoRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const pid = (url.searchParams.get('pid') || '').trim();
  const reqCh = (url.searchParams.get('ch') || 'tb').trim().toLowerCase();
  const act = (url.searchParams.get('act') || 'jump').trim().slice(0, 16);
  const src = (url.searchParams.get('src') || 'web').trim().slice(0, 32);
  const forceWx = url.searchParams.get('wx') === '1';

  const product = EDGE_PRODUCTS[pid];
  if (!product || !Array.isArray(product.channels) || product.channels.length === 0) {
    if (act === 'copy_kl') return new Response(null, { status: 204 });
    return Response.redirect(new URL('/#/cats', url.origin).toString(), 302);
  }

  const ch = product.channels.find(c => c.code === reqCh) || product.channels[0];
  recordAnalytics(context, product, ch.code || reqCh, act, src);

  // Lightweight beacon for explicit "Copy Taokouling" button clicks
  if (act === 'copy_kl' || request.method === 'POST') {
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }

  const targetUrl = (ch.url && /^https?:\/\//i.test(ch.url)) ? ch.url : buildFallbackSearchUrl(product, ch);
  const ua = request.headers.get('user-agent') || '';
  const isWeChat = forceWx || /MicroMessenger/i.test(ua);
  const isTaobao = ch.code === 'tb' || ch.p === '淘宝' || ch.p === '天猫';

  if (isWeChat && isTaobao) {
    return new Response(buildWeChatTaobaoHtml(product, ch), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer'
      }
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      'Location': targetUrl,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer'
    }
  });
}

export const onRequestGet = handleGoRequest;
export const onRequestPost = handleGoRequest;
