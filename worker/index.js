import { onRequest as handleVlessRequest } from "../functions/tunnel/[[path]].js";

const NO_STORE_HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
};

function logWorkerError(scope, error) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  console.error("[xray-shield-pr]", scope, message, stack || "");
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith("/tunnel/")) {
      try {
        return await handleVlessRequest({ request, env });
      } catch (error) {
        logWorkerError("VLESS route failed", error);
        return new Response("Tunnel temporarily unavailable", {
          status: 503,
          headers: NO_STORE_HEADERS,
        });
      }
    }

    // Fail with a useful log instead of an opaque Error 1101 if the
    // Static Assets binding was not attached to this deployment.
    if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
      console.error(
        "[xray-shield-pr] Static Assets binding ASSETS is missing. " +
          "Check wrangler.jsonc assets.binding and the deployed Worker version.",
      );
      return new Response("Static Assets binding is not configured", {
        status: 503,
        headers: NO_STORE_HEADERS,
      });
    }

    try {
      return await env.ASSETS.fetch(request);
    } catch (error) {
      logWorkerError("Static Assets fetch failed", error);
      return new Response("Static site temporarily unavailable", {
        status: 503,
        headers: NO_STORE_HEADERS,
      });
    }
  },
};
