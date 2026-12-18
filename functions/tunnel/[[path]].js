import { connect } from "cloudflare:sockets";
import { normalizePath, normalizeUuid, parseVlessHeader } from "../_shared/vless.js";

const NOT_FOUND_HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const upgrade = request.headers.get("Upgrade") || "";

  // A Pages Function is only a transport endpoint on the secret route.
  // All other requests receive a non-descriptive 404.
  if (request.method !== "GET" || upgrade.toLowerCase() !== "websocket") {
    return notFound();
  }

  const uuid = normalizeUuid(env.VLESS_UUID);
  // Allow multiple comma- or newline-separated WebSocket paths in one secret.
  const wsPaths = String(env.VLESS_WS_PATH || "")
    .split(/[\r\n,]+/)
    .map((path) => normalizePath(path))
    .filter(Boolean)
    .slice(0, 20);
  if (!uuid || wsPaths.length === 0 || !wsPaths.includes(url.pathname)) return notFound();

  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();

  handleVless(server, uuid).catch(() => safeClose(server));
  return new Response(null, { status: 101, webSocket: client });
}

async function handleVless(webSocket, expectedUuid) {
  let remoteSocket;
  let firstPacket = true;
  let closed = false;
  let pendingWrite = Promise.resolve();

  webSocket.addEventListener("message", (event) => {
    // Preserve TCP ordering when WebSocket message callbacks overlap.
    pendingWrite = pendingWrite
      .then(() => writeMessage(event.data))
      .catch(() => {
        closed = true;
        try { remoteSocket?.close(); } catch {}
        safeClose(webSocket);
      });
  });

  webSocket.addEventListener("close", closeRemote);
  webSocket.addEventListener("error", closeRemote);

  function closeRemote() {
    closed = true;
    try { remoteSocket?.close(); } catch {}
  }

  async function writeMessage(data) {
    if (closed) return;
    const chunk = await toUint8Array(data);
    if (!chunk || chunk.byteLength === 0) return;

    if (firstPacket) {
      firstPacket = false;
      const parsed = parseVlessHeader(chunk, expectedUuid);
      if (parsed.error) throw new Error("Invalid VLESS request");

      remoteSocket = connect(
        { hostname: parsed.address, port: parsed.port },
        { allowHalfOpen: true },
      );
      await remoteSocket.opened;

      remoteSocket.closed
        .catch(() => {})
        .finally(() => safeClose(webSocket));

      // VLESS response: request version + zero-length addon.
      webSocket.send(parsed.responseHeader);
      pipeRemoteToWebSocket(remoteSocket, webSocket);

      if (parsed.rawData.byteLength > 0) {
        await writeToRemote(parsed.rawData);
      }
      return;
    }

    if (!remoteSocket) throw new Error("Upstream socket is unavailable");
    await writeToRemote(chunk);
  }

  async function writeToRemote(chunk) {
    const writer = remoteSocket.writable.getWriter();
    try {
      await writer.write(chunk);
    } finally {
      writer.releaseLock();
    }
  }
}

async function pipeRemoteToWebSocket(remoteSocket, webSocket) {
  try {
    for await (const chunk of remoteSocket.readable) {
      if (webSocket.readyState !== WebSocket.OPEN) break;
      webSocket.send(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    }
  } catch {
    // Closing either side is handled by the socket lifecycle listeners.
  } finally {
    safeClose(webSocket);
  }
}

async function toUint8Array(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (data && typeof data.arrayBuffer === "function") {
    return new Uint8Array(await data.arrayBuffer());
  }
  return null;
}

function notFound() {
  return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });
}

function safeClose(webSocket) {
  try {
    if (webSocket.readyState === WebSocket.OPEN || webSocket.readyState === WebSocket.CONNECTING) {
      webSocket.close();
    }
  } catch {}
}
