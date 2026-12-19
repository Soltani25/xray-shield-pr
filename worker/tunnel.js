const NOT_FOUND_HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function notFound() {
  return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const upgrade = request.headers.get("Upgrade") || "";

    if (request.method !== "GET" || upgrade.toLowerCase() !== "websocket") {
      return notFound();
    }

    if (pathname !== "/tunnel" && !pathname.startsWith("/tunnel/")) {
      return notFound();
    }

    try {
      const { onRequest } = await import("../functions/tunnel/[[path]].js");
      return await onRequest({ request, env, ctx });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[xray-shield-tunnel] request failed:", message, error);
      return new Response("Tunnel temporarily unavailable", {
        status: 503,
        headers: NOT_FOUND_HEADERS,
      });
    }
  },
};
