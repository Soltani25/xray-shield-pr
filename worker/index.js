import { onRequest as handleVlessRequest } from "../functions/tunnel/[[path]].js";

/**
 * One Cloudflare Worker serves both the Vite SPA and the VLESS-over-WebSocket
 * transport. Wrangler routes /tunnel/* through this module first; all other
 * paths are served by the Static Assets binding.
 */
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith("/tunnel/")) {
      return handleVlessRequest({ request, env });
    }

    return env.ASSETS.fetch(request);
  },
};
