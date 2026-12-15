export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    if (!data || !data.id || !context.env.KENTEI_KV)
      return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { "Content-Type": "application/json" } });
    const key = "feedback:" + String(data.id);
    const v = await context.env.KENTEI_KV.get(key);
    if (!v) return new Response(JSON.stringify({ ok: false }), { status: 404, headers: { "Content-Type": "application/json" } });
    const e = JSON.parse(v);
    if (e.status !== "approved") return new Response(JSON.stringify({ ok: false }), { status: 403, headers: { "Content-Type": "application/json" } });
    e.likes = (e.likes || 0) + 1;
    await context.env.KENTEI_KV.put(key, JSON.stringify(e));
    return new Response(JSON.stringify({ ok: true, likes: e.likes }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
}
