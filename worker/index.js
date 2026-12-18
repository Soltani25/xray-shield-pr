import { onRequest as handleVlessRequest } from "../functions/tunnel/[[path]].js";

const NOT_FOUND_HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: NOT_FOUND_HEADERS,
  });
}

export default {
  async fetch(request, env, ctx) {
    // Static assets are served by Cloudflare's Assets router before this
    // handler. Only /tunnel and /tunnel/* are configured Worker-first.
    // Do not proxy ordinary site requests through ASSETS.fetch here: that
    // needlessly couples the website's availability to Worker execution.
    try {
      const { pathname } = new URL(request.url);
      if (pathname !== "/tunnel" && !pathname.startsWith("/tunnel/")) {
        return notFound();
      }

      const response = await handleVlessRequest({ request, env, ctx });
      if (!(response instanceof Response)) {
        throw new TypeError("VLESS handler did not return a Response");
      }
      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[xray-shield-pr] VLESS route failed:", message, error);
      return new Response("Tunnel temporarily unavailable", {
        status: 503,
        headers: NOT_FOUND_HEADERS,
      });
    }
  },
};
