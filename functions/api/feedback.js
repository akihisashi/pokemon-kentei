function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } });
}

export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    if (!data || typeof data.feedback !== "string" || !data.feedback.trim()) return json({ ok: false }, 400);
    if (context.env.KENTEI_KV) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const entry = {
        id: id,
        name: String(data.name || "挑戦者").slice(0, 24),
        rankName: String(data.rankName || "").slice(0, 20),
        score: typeof data.score === "number" ? data.score : null,
        feedback: data.feedback.slice(0, 300),
        at: data.at || new Date().toISOString(),
        status: "pending",
        likes: 0
      };
      await context.env.KENTEI_KV.put("feedback:" + id, JSON.stringify(entry));
    }
    return json({ ok: true, pending: true });
  } catch (e) {
    return json({ ok: false }, 400);
  }
}

export async function onRequestGet(context) {
  const posts = [];
  if (context.env.KENTEI_KV) {
    const list = await context.env.KENTEI_KV.list({ prefix: "feedback:", limit: 500 });
    for (const k of list.keys) {
      const v = await context.env.KENTEI_KV.get(k.name);
      if (!v) continue;
      try {
        const e = JSON.parse(v);
        if (e.status === "approved") posts.push(e);
      } catch (err) {}
    }
    posts.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  }
  return json({ posts: posts.slice(0, 100) });
}
