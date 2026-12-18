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

function errorResponse(message, status = 500) {
  return new Response(message, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export default {
  async fetch(request, env, ctx) {
    try {
      if (!request || typeof request.url !== "string") {
        return errorResponse("Invalid request", 400);
      }

      const { pathname } = new URL(request.url);

      if (pathname.startsWith("/tunnel/")) {
        try {
          // Load the TCP-socket tunnel module only for tunnel requests. This keeps
          // the static-site request path independent from the socket runtime module.
          const { onRequest: handleVlessRequest } = await import("../functions/tunnel/[[path]].js");
          const response = await handleVlessRequest({ request, env, ctx });
          if (!(response instanceof Response)) {
            throw new TypeError("VLESS handler did not return a Response");
          }
          return response;
        } catch (error) {
          logWorkerError("VLESS route failed", error);
          return errorResponse("Tunnel temporarily unavailable", 503);
        }
      }

      if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
        console.error(
          "[xray-shield-pr] Static Assets binding ASSETS is missing. " +
            "Check wrangler.jsonc assets.binding and the deployed Worker version.",
        );
        return errorResponse("Static Assets binding is not configured", 503);
      }

      try {
        const response = await env.ASSETS.fetch(request);
        if (!(response instanceof Response)) {
          throw new TypeError("ASSETS.fetch did not return a Response");
        }
        return response;
      } catch (error) {
        logWorkerError("Static Assets fetch failed", error);
        return errorResponse("Static site temporarily unavailable", 503);
      }
    } catch (error) {
      logWorkerError("Unhandled fetch exception", error);
      return errorResponse("Worker internal error", 500);
    }
  },
};
