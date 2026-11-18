// functions/api/stats.js — Cloudflare Pages Function
// 功能：查看月度各好物外跳点击统计（配置了环境变量 ADMIN_KEY 时需传入 ?key=xxx）

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  if (env && env.ADMIN_KEY) {
    const reqKey = url.searchParams.get('key') || '';
    if (reqKey !== env.ADMIN_KEY) {
      return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  if (!env || !env.LIWUJIAN_KV) {
    return Response.json({
      ok: true,
      kvBound: false,
      message: '尚未绑定 LIWUJIAN_KV，跳转功能已正常运行；如需持久化点击统计可在 Cloudflare 绑定 KV。',
      stats: []
    });
  }

  const month = url.searchParams.get('month') || new Date().toISOString().slice(0, 7);
  const prefix = `clicks:${month}:`;
  const listed = await env.LIWUJIAN_KV.list({ prefix, limit: 500 });
  const stats = [];

  for (const k of listed.keys) {
    const val = parseInt((await env.LIWUJIAN_KV.get(k.name)) || '0', 10) || 0;
    const [, m, pid, ch] = k.name.split(':');
    stats.push({ month: m, pid, channel: ch, clicks: val });
  }
  stats.sort((a, b) => b.clicks - a.clicks);

  return Response.json({ ok: true, kvBound: true, month, totalClicks: stats.reduce((s, x) => s + x.clicks, 0), stats });
}
