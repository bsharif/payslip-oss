import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Privacy guard.
 *
 * The product promise is that payslip data never leaves the device. That is easy
 * to break accidentally in one line, so it is enforced rather than documented:
 * neither the engine nor the app may reference a network API.
 */

const NETWORK_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "fetch", pattern: /\bfetch\s*\(/ },
  { name: "XMLHttpRequest", pattern: /\bXMLHttpRequest\b/ },
  { name: "WebSocket", pattern: /\bWebSocket\b/ },
  { name: "sendBeacon", pattern: /\bsendBeacon\b/ },
  { name: "axios", pattern: /\baxios\b/ },
  { name: "node http", pattern: /from\s+["'](?:node:)?https?["']/ },
  { name: "node net", pattern: /from\s+["'](?:node:)?net["']/ },
];

function walk(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full, extensions));
    } else if (extensions.some((ext) => full.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function offenders(files: string[]): string[] {
  const found: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const { name, pattern } of NETWORK_PATTERNS) {
      if (pattern.test(source)) found.push(`${file}: ${name}`);
    }
  }
  return found;
}

describe("privacy", () => {
  it("engine, parser and PDF code make no network calls", () => {
    const files = [...walk("src", [".ts"]), ...walk("app", [".ts", ".tsx"])];
    expect(files.length).toBeGreaterThan(10);
    expect(offenders(files)).toEqual([]);
  });

  it("tax configuration is bundled, not fetched", () => {
    const config = readFileSync("src/engine/config/taxYears.ts", "utf8");
    expect(config).toMatch(/personalAllowance:\s*[\d_]+/);
    expect(config).not.toMatch(/https?:\/\//);
  });
});
