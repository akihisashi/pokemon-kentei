export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    if (context.env.KENTEI_KV) {
      const key = "result:" + Date.now() + ":" + Math.random().toString(36).slice(2, 8);
      await context.env.KENTEI_KV.put(key, JSON.stringify(data));
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
}
