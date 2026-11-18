// functions/api/share.js — Cloudflare Pages Function
// 功能：生成与读取礼单短码（绑定 LIWUJIAN_KV 时提供 /s/xxxxxx 极短链接；未绑定时自动兼容无状态短参数）

function makeShortCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0).toString(36).slice(0, 6).padEnd(6, '8');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body = {};
  try {
    body = await request.json();
  } catch (_) {
    return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const s = String(body.s || '').slice(0, 200);
  const tpl = String(body.tpl || 'gift').slice(0, 16);
  const t = String(body.t || '送你的心意备选礼单').slice(0, 60);
  const fallbackHash = `#/shared?s=${encodeURIComponent(s)}&tpl=${encodeURIComponent(tpl)}&t=${encodeURIComponent(t)}`;

  if (env && env.LIWUJIAN_KV) {
    const code = makeShortCode(`${s}|${tpl}|${t}`);
    const payload = JSON.stringify({ s, tpl, t, createdAt: new Date().toISOString() });
    await env.LIWUJIAN_KV.put(`share:${code}`, payload, { expirationTtl: 60 * 60 * 24 * 180 });
    return Response.json({ ok: true, code, shortPath: `/s/${code}`, fallbackHash });
  }

  return Response.json({ ok: true, code: null, shortPath: null, fallbackHash });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = (url.searchParams.get('code') || '').trim();
  if (!code || !env || !env.LIWUJIAN_KV) {
    return Response.json({ ok: false, error: 'Not found' }, { status: 404 });
  }
  const raw = await env.LIWUJIAN_KV.get(`share:${code}`);
  if (!raw) return Response.json({ ok: false, error: 'Expired or not found' }, { status: 404 });
  return new Response(raw, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
