const NOT_FOUND_HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function notFound() {
  return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });
}

export default {
  async fetch(request, env, ctx) {
    try {
      const { pathname } = new URL(request.url);
      if (pathname !== "/tunnel" && !pathname.startsWith("/tunnel/")) {
        return notFound();
      }

      // Reject ordinary HTTP requests before loading the TCP socket module.
      // This keeps health checks and invalid paths independent of socket APIs.
      const upgrade = request.headers.get("Upgrade") || "";
      if (request.method !== "GET" || upgrade.toLowerCase() !== "websocket") {
        return notFound();
      }

      // Import the Cloudflare TCP socket module only for an actual WebSocket
      // upgrade. This avoids evaluating socket-dependent code for static or
      // diagnostic requests.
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
