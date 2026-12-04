const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/config" && request.method === "GET") {
      return json({ supabaseUrl: env.SUPABASE_URL || "", supabaseAnonKey: env.SUPABASE_ANON_KEY || "" });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, workers_ai_ready: Boolean(env.AI) });
    }

    if (url.pathname.startsWith("/api/auth/")) {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ error: "Origin not allowed." }, 403);
      if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: "Supabase is not configured." }, 503);

      const authPath = url.pathname.slice("/api/auth/".length);
      const allowed = authPath === "signup" || authPath === "logout" || (authPath === "token" && url.searchParams.get("grant_type") === "password");
      if (!allowed) return json({ error: "This authentication endpoint is not allowed." }, 404);

      const target = (env.SUPABASE_URL.endsWith("/") ? env.SUPABASE_URL.slice(0, -1) : env.SUPABASE_URL) + "/auth/v1/" + authPath + url.search;
      const headers = new Headers({ "apikey": env.SUPABASE_ANON_KEY, "content-type": "application/json" });
      const authorization = request.headers.get("Authorization");
      if (authorization && authorization.startsWith("Bearer ")) headers.set("Authorization", authorization);
      try {
        const upstream = await fetch(target, { method: "POST", headers, body: await request.text() });
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            "content-type": upstream.headers.get("content-type") || "application/json",
            "cache-control": "no-store"
          }
        });
      } catch (error) {
        return json({ error: "Worker tidak dapat terhubung ke Supabase Auth.", detail: String(error?.message || error).slice(0, 240) }, 502);
      }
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
      if (!success) return json({ error: "Too many requests. Please wait a moment and try again." }, 429);
    }

    if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY) {
      const authorization = request.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!token) return json({ error: "Please sign in to use Liminal." }, 401);
      try {
        const authResponse = await fetch((env.SUPABASE_URL.endsWith("/") ? env.SUPABASE_URL.slice(0, -1) : env.SUPABASE_URL) + "/auth/v1/user", { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token } });
        if (!authResponse.ok) return json({ error: "Your session is invalid. Please sign in again." }, 401);
      } catch { return json({ error: "Unable to verify your account session." }, 503); }
    }

    if (!env.AI) {
      return json({ error: "Cloudflare Workers AI is not connected. Check the AI binding in your Worker settings." }, 503);
    }

    const length = Number(request.headers.get("content-length") || 0);
    if (length > 50000) return json({ error: "The message is too large." }, 413);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid request format." }, 400);
    }

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
      return json({ error: "Invalid conversation history." }, 400);
    }

    const messages = [
      {
        role: "system",
        content: "You are Liminal, a thoughtful, clear, helpful AI assistant. Respond in the same language as the user. Be accurate, transparent about uncertainty, and concise unless detail is useful."
      }
    ];

    for (const item of body.messages) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 12000) {
        return json({ error: "Invalid message content." }, 400);
      }
      messages.push({ role: item.role, content: item.content });
    }

    const modelMap = {
      "Liminal Core": "@cf/google/gemma-4-26b-a4b-it",
      "Liminal Reason": "@cf/zai-org/glm-4.7-flash",
      "Liminal Swift": "@cf/qwen/qwen3-30b-a3b-fp8",
      "Liminal Pro": "@cf/openai/gpt-oss-20b"
    };
    const model = modelMap[body.model] || modelMap["Liminal Core"];

    try {
      const stream = await env.AI.run(model, {
        messages,
        stream: true,
        max_tokens: 2048
      });

      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          "x-content-type-options": "nosniff"
        }
      });
    } catch (error) {
      return json({
        error: "Cloudflare Workers AI could not process the request. Check your daily quota or model availability.",
        detail: String(error?.message || error).slice(0, 400)
      }, 502);
    }
  }
};
