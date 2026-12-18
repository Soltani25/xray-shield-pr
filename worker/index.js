const NO_STORE_HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
};

function errorResponse(message, status = 500) {
  return new Response(message, { status, headers: NO_STORE_HEADERS });
}

export default {
  async fetch(request, env) {
    try {
      if (!request || typeof request.url !== "string") {
        return errorResponse("Invalid request", 400);
      }

      const { pathname } = new URL(request.url);

      // Temporary isolation diagnostic: keep the static application independent
      // from the VLESS socket module while the runtime exception is investigated.
      if (pathname.startsWith("/tunnel/")) {
        return new Response("Tunnel route temporarily unavailable", {
          status: 503,
          headers: NO_STORE_HEADERS,
        });
      }

      if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
        return errorResponse("Static Assets binding is not configured", 503);
      }

      return await env.ASSETS.fetch(request);
    } catch (error) {
      console.error("[xray-shield-pr] Worker fetch exception", error);
      return errorResponse("Worker internal error", 500);
    }
  },
};
