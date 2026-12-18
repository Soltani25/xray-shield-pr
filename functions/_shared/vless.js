export function parseVlessHeader(buffer, expectedUuid) {
  if (!(buffer instanceof Uint8Array) || buffer.byteLength < 24) {
    return { error: "packet too short" };
  }

  const version = buffer[0];
  const clientUuid = stringifyUuid(buffer.subarray(1, 17));
  if (clientUuid !== expectedUuid) return { error: "invalid uuid" };

  const optionLength = buffer[17];
  const commandIndex = 18 + optionLength;
  if (buffer.byteLength < commandIndex + 4) return { error: "invalid command" };

  // This Cloudflare Pages tunnel deliberately implements VLESS TCP only.
  if (buffer[commandIndex] !== 1) return { error: "tcp only" };

  const portIndex = commandIndex + 1;
  const port = (buffer[portIndex] << 8) | buffer[portIndex + 1];
  const addressTypeIndex = portIndex + 2;
  const addressType = buffer[addressTypeIndex];
  let addressIndex = addressTypeIndex + 1;
  let address = "";

  if (addressType === 1) {
    if (buffer.byteLength < addressIndex + 4) return { error: "bad ipv4" };
    address = Array.from(buffer.subarray(addressIndex, addressIndex + 4)).join(".");
    addressIndex += 4;
  } else if (addressType === 2) {
    if (buffer.byteLength < addressIndex + 1) return { error: "bad domain" };
    const length = buffer[addressIndex++];
    if (length === 0 || buffer.byteLength < addressIndex + length) return { error: "bad domain" };
    try {
      address = new TextDecoder("utf-8", { fatal: true }).decode(
        buffer.subarray(addressIndex, addressIndex + length),
      );
    } catch {
      return { error: "bad domain" };
    }
    addressIndex += length;
  } else if (addressType === 3) {
    if (buffer.byteLength < addressIndex + 16) return { error: "bad ipv6" };
    const parts = [];
    for (let index = 0; index < 16; index += 2) {
      parts.push(((buffer[addressIndex + index] << 8) | buffer[addressIndex + index + 1]).toString(16));
    }
    address = parts.join(":");
    addressIndex += 16;
  } else {
    return { error: "unknown address type" };
  }

  if (!address || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { error: "empty address or invalid port" };
  }

  return {
    address,
    port,
    rawData: buffer.subarray(addressIndex),
    responseHeader: new Uint8Array([version, 0]),
  };
}

export function normalizeUuid(input) {
  const value = String(input || "").trim().toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
    ? value
    : "";
}

export function normalizePath(input) {
  const value = String(input || "").trim();
  if (!value.startsWith("/tunnel/") || value.includes("..") || value.length < 24) return "";
  return value;
}

function stringifyUuid(bytes) {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`.toLowerCase();
}
