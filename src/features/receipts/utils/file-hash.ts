/**
 * Computes a lowercase hex SHA-256 digest using Web Crypto (`crypto.subtle`).
 * Works in both modern browsers and Node.js without external crypto packages.
 */
export async function computeSha256Hex(
  input: ArrayBuffer | Uint8Array
): Promise<string> {
  const bytes =
    input instanceof Uint8Array ? input : new Uint8Array(input);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", copy);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
