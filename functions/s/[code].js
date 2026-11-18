// functions/s/[code].js — Cloudflare Pages Function
// 功能：解析 /s/:code 短链，注入微信分享动态 OG 标题、描述与真实首件好物封面图后秒跳对应礼单页

import { EDGE_PRODUCTS } from '../_data/catalog.js';

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function onRequestGet(context) {
  const { params, env, request } = context;
  const code = String(params.code || '').trim();
  const origin = new URL(request.url).origin;

  if (!code || !env || !env.LIWUJIAN_KV) {
    return Response.redirect(`${origin}/#/`, 302);
  }

  const raw = await env.LIWUJIAN_KV.get(`share:${code}`);
  if (!raw) {
    return Response.redirect(`${origin}/#/`, 302);
  }

  let data = {};
  try { data = JSON.parse(raw); } catch (_) {}
  const s = data.s || '';
  const tpl = data.tpl || 'gift';
  const t = data.t || '理物间好物清单';
  const targetUrl = `${origin}/#/shared?s=${encodeURIComponent(s)}&tpl=${encodeURIComponent(tpl)}&t=${encodeURIComponent(t)}`;

  const firstCode = s.split('.').filter(Boolean)[0] || '';
  const firstPid = firstCode ? (firstCode.startsWith('p') ? firstCode : ('p' + firstCode.padStart(2, '0'))) : '';
  const firstProd = firstPid ? EDGE_PRODUCTS[firstPid] : null;
  const ogImg = (firstProd && firstProd.img && /^https?:\/\//i.test(firstProd.img))
    ? firstProd.img
    : `${origin}/og-cover.svg`;

  const desc = tpl === 'gift'
    ? '朋友在理物间挑了几件好看好打理的日常好物，点开看看最喜欢哪件（已隐藏价格）'
    : '查看理物间好物清单、关键尺寸与买前留意事项';

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(t)} — 理物间</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="理物间" />
  <meta property="og:title" content="${escHtml(t)} — 理物间" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:image" content="${escHtml(ogImg)}" />
  <meta http-equiv="refresh" content="0;url=${escHtml(targetUrl)}" />
</head>
<body>
  <script>location.replace(${JSON.stringify(targetUrl)});</script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' }
  });
}
