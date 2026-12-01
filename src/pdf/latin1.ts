/**
 * Pure-JavaScript inflation.
 *
 * Deliberately pako rather than node:zlib: the same code path must run inside
 * React Native and the browser, because payslips must never leave the device.
 */

import { inflate } from "pako";

export function inflateBytes(data: Uint8Array): Uint8Array {
  return inflate(data);
}

/** Each byte maps to one character. PDF syntax outside strings is ASCII. */
export function bytesToLatin1(bytes: Uint8Array): string {
  const chunk = 0x4000;
  let out = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunk)));
  }
  return out;
}

export function latin1ToBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}
