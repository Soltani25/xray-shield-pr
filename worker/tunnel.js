export default {
  fetch() {
    return new Response("Tunnel runtime diagnostic", {
      status: 404,
      headers: { "cache-control": "no-store" },
    });
  },
};
