function json(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } });
}

export async function onRequestGet(context) {
  const overrides = {};
  if (context.env.KENTEI_KV) {
    const list = await context.env.KENTEI_KV.list({ prefix: "bank:", limit: 500 });
    for (const k of list.keys) {
      const v = await context.env.KENTEI_KV.get(k.name);
      if (!v) continue;
      try {
        const e = JSON.parse(v);
        if (e && e.id) overrides[e.id] = e;
      } catch (err) {}
    }
  }
  return json({ overrides: overrides });
}
