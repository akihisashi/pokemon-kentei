function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } });
}
function authed(context, key) {
  return context.env.ADMIN_KEY && key && key === context.env.ADMIN_KEY;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  if (!authed(context, url.searchParams.get("key"))) return json({ ok: false, error: "unauthorized" }, 401);
  const posts = [];
  if (context.env.KENTEI_KV) {
    const list = await context.env.KENTEI_KV.list({ prefix: "feedback:", limit: 500 });
    for (const k of list.keys) {
      const v = await context.env.KENTEI_KV.get(k.name);
      if (v) { try { posts.push(JSON.parse(v)); } catch (e) {} }
    }
    posts.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  }
  return json({ posts: posts });
}

export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    if (!authed(context, data.key)) return json({ ok: false, error: "unauthorized" }, 401);
    if (!context.env.KENTEI_KV || !data.id) return json({ ok: false }, 400);
    const key = "feedback:" + String(data.id);
    if (data.action === "delete") {
      await context.env.KENTEI_KV.delete(key);
      return json({ ok: true });
    }
    const v = await context.env.KENTEI_KV.get(key);
    if (!v) return json({ ok: false }, 404);
    const e = JSON.parse(v);
    if (data.action === "approve") e.status = "approved";
    if (data.action === "unapprove") e.status = "pending";
    await context.env.KENTEI_KV.put(key, JSON.stringify(e));
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 400);
  }
}
