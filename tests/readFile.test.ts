import { describe, expect, it } from "vitest";
import { base64ToBytes, readPickedBytes } from "../src/import/readFile";

describe("reading a picked file", () => {
  it("uses the browser File when present (web)", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]); // "%PDF"
    const asset = {
      uri: "blob:http://localhost/abc",
      file: { arrayBuffer: async () => bytes.buffer },
    };
    expect(await readPickedBytes(asset)).toEqual(bytes);
  });

  it("decodes a base64 payload when no File object exists (web)", async () => {
    const asset = { uri: "blob:x", base64: "JVBERg==" };
    expect(await readPickedBytes(asset)).toEqual(new Uint8Array([37, 80, 68, 70]));
  });

  it("round-trips base64", () => {
    expect(base64ToBytes("JVBERg==")).toEqual(new Uint8Array([37, 80, 68, 70]));
  });
});
