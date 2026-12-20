function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } });
}
function authed(context, key) {
  return context.env.ADMIN_KEY && key && key === context.env.ADMIN_KEY;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  if (!authed(context, url.searchParams.get("key"))) return json({ ok: false, error: "unauthorized" }, 401);
  if (url.searchParams.get("type") === "results") {
    const results = [];
    if (context.env.KENTEI_KV) {
      const list = await context.env.KENTEI_KV.list({ prefix: "result:", limit: 500 });
      for (const k of list.keys) {
        const v = await context.env.KENTEI_KV.get(k.name);
        if (v) { try { const e = JSON.parse(v); e._key = k.name; results.push(e); } catch (e) {} }
      }
      results.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    }
    return json({ results: results });
  }
  if (url.searchParams.get("type") === "bank") {
    const overrides = {};
    if (context.env.KENTEI_KV) {
      const list = await context.env.KENTEI_KV.list({ prefix: "bank:", limit: 500 });
      for (const k of list.keys) {
        const v = await context.env.KENTEI_KV.get(k.name);
        if (v) { try { const e = JSON.parse(v); if (e && e.id) overrides[e.id] = e; } catch (e) {} }
      }
    }
    return json({ overrides: overrides });
  }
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
    if (!context.env.KENTEI_KV) return json({ ok: false }, 400);

    if (data.action === "add") {
      const feedback = String(data.feedback || "").slice(0, 300);
      if (!feedback) return json({ ok: false, error: "feedback required" }, 400);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const entry = {
        id: id,
        name: String(data.name || "トレーナー").slice(0, 24),
        rankName: String(data.rankName || "").slice(0, 20),
        score: typeof data.score === "number" ? data.score : null,
        feedback: feedback,
        at: data.at || new Date().toISOString(),
        status: "approved",
        featured: data.featured !== false,
        likes: 0
      };
      await context.env.KENTEI_KV.put("feedback:" + id, JSON.stringify(entry));
      return json({ ok: true, id: id });
    }

    if (data.action === "delete_result") {
      const rk = String(data.resultKey || "");
      if (!rk.startsWith("result:")) return json({ ok: false }, 400);
      await context.env.KENTEI_KV.delete(rk);
      return json({ ok: true });
    }

    if (data.action === "bank_save") {
      const q = data.question;
      if (!q || typeof q.id !== "string" || !q.id) return json({ ok: false, error: "bad question" }, 400);
      if (typeof q.q !== "string" || !q.q.trim()) return json({ ok: false, error: "q required" }, 400);
      if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 6 || q.choices.some(c => typeof c !== "string" || !c.trim())) return json({ ok: false, error: "bad choices" }, 400);
      if (typeof q.answer !== "number" || q.answer < 0 || q.answer >= q.choices.length) return json({ ok: false, error: "bad answer" }, 400);
      const entry = {
        id: q.id,
        rank: String(q.rank || ""),
        field: String(q.field || ""),
        q: q.q,
        cond: String(q.cond || ""),
        choices: q.choices,
        answer: q.answer,
        explain: String(q.explain || ""),
        editedAt: new Date().toISOString()
      };
      await context.env.KENTEI_KV.put("bank:" + q.id, JSON.stringify(entry));
      return json({ ok: true });
    }

    if (data.action === "bank_reset") {
      const bid = String(data.id || "");
      if (!bid) return json({ ok: false }, 400);
      await context.env.KENTEI_KV.delete("bank:" + bid);
      return json({ ok: true });
    }

    if (!data.id) return json({ ok: false }, 400);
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
    if (data.action === "feature") { e.featured = true; e.status = "approved"; }
    if (data.action === "unfeature") e.featured = false;
    await context.env.KENTEI_KV.put(key, JSON.stringify(e));
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 400);
  }
}
