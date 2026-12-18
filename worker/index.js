const HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/__worker_health") {
      return new Response("worker-ok", { status: 200, headers: HEADERS });
    }
    // Static assets are served by Cloudflare's Assets router. This Worker
    // currently handles only the tunnel route while the tunnel module is
    // isolated and validated separately.
    if (pathname === "/tunnel" || pathname.startsWith("/tunnel/")) {
      return new Response("Tunnel handler is temporarily isolated for runtime diagnosis", {
        status: 503,
        headers: HEADERS,
      });
    }
    return new Response("Not found", { status: 404, headers: HEADERS });
  },
};
