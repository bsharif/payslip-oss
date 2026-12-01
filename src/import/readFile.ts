/**
 * Read the bytes of a picked document.
 *
 * `expo-file-system`'s `File` class is native-only: on web its constructor calls
 * a native `validatePath` that does not exist, so using it there throws
 * "this.validatePath is not a function". On web the picker already hands us a
 * browser `File`, and (by default) a base64 string.
 */

export interface PickedAsset {
  readonly uri: string;
  /** Web only: the browser File object. */
  readonly file?: { arrayBuffer(): Promise<ArrayBuffer> };
  /** Web only: base64 payload, present when the picker's `base64` option is on. */
  readonly base64?: string;
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function readPickedBytes(asset: PickedAsset): Promise<Uint8Array> {
  if (asset.file) {
    return new Uint8Array(await asset.file.arrayBuffer());
  }
  if (asset.base64) {
    return base64ToBytes(asset.base64);
  }

  // Native: the file lives on disk and expo-file-system can read it.
  const { File } = await import("expo-file-system");
  const file = new File(asset.uri);
  return new Uint8Array(await file.arrayBuffer());
}
