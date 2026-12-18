import { onRequest as handleVlessRequest } from "../functions/tunnel/[[path]].js";

export default {
  async fetch(request, env, ctx) {
    try {
      const { pathname } = new URL(request.url);
      if (pathname !== "/tunnel" && !pathname.startsWith("/tunnel/")) {
        return new Response("Not found", {
          status: 404,
          headers: { "cache-control": "no-store" },
        });
      }
      return await handleVlessRequest({ request, env, ctx });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[xray-shield-tunnel] request failed:", message, error);
      return new Response("Tunnel temporarily unavailable", {
        status: 503,
        headers: {
          "cache-control": "no-store",
          "content-type": "text/plain; charset=utf-8",
        },
      });
    }
  },
};
