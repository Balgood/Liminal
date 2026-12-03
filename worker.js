const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, deepseek_configured: Boolean(env.DEEPSEEK_API_KEY) });
    }

    if (url.pathname !== "/api/chat") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed." }, 405);
    }

    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) {
      return json({ error: "Origin not allowed." }, 403);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (env.CHAT_LIMITER) {
      const { success } = await env.CHAT_LIMITER.limit({ key: clientIp });
      if (!success) return json({ error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." }, 429);
    }

    if (!env.DEEPSEEK_API_KEY) {
      return json({ error: "DeepSeek API belum dikonfigurasi. Tambahkan secret DEEPSEEK_API_KEY di Cloudflare Worker." }, 503);
    }

    const length = Number(request.headers.get("content-length") || 0);
    if (length > 50000) return json({ error: "Pesan terlalu besar." }, 413);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Format permintaan tidak valid." }, 400);
    }

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
      return json({ error: "Riwayat percakapan tidak valid." }, 400);
    }

    const messages = [];
    for (const item of body.messages) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 12000) {
        return json({ error: "Isi pesan tidak valid." }, 400);
      }
      messages.push({ role: item.role, content: item.content });
    }

    const model = body.model === "Liminal Reason" ? "deepseek-v4-pro" : "deepseek-flash";
    const thinking = body.model === "Liminal Reason" ? "enabled" : "disabled";

    let upstream;
    try {
      upstream = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.DEEPSEEK_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: "You are Liminal, a thoughtful, clear, helpful AI assistant. Respond in the same language as the user. Be accurate, transparent about uncertainty, and concise unless detail is useful." },
            ...messages
          ],
          thinking: { type: thinking },
          stream: true,
          max_tokens: 2048
        })
      });
    } catch {
      return json({ error: "Tidak dapat terhubung ke layanan DeepSeek. Coba lagi sebentar." }, 502);
    }

    if (!upstream.ok) {
      const detail = await upstream.text();
      return json({
        error: upstream.status === 401
          ? "API key DeepSeek tidak valid."
          : upstream.status === 402
            ? "Saldo atau kredit API DeepSeek tidak mencukupi."
            : "DeepSeek sedang tidak dapat memproses permintaan.",
        provider_status: upstream.status,
        detail: detail.slice(0, 500)
      }, upstream.status === 429 ? 429 : 502);
    }

    return new Response(upstream.body, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-content-type-options": "nosniff"
      }
    });
  }
};
