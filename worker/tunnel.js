const HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/plain; charset=utf-8",
  "x-content-type-options": "nosniff",
};

export default {
  async fetch(request) {
    console.log("[xray-shield-tunnel] fetch entered", request.url);
    return new Response("Tunnel runtime online; protocol handler isolated", {
      status: 404,
      headers: HEADERS,
    });
  },
};
