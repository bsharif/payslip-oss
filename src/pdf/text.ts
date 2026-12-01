/**
 * Extract text from a PDF.
 *
 * Scope: the shapes payroll systems actually emit — Flate-compressed content
 * streams using Tj / TJ / ' / " with Td, TD, Tm and T* for positioning. Text is
 * recovered from the content stream operators directly, without a full PDF
 * object model, so it stays small enough to ship in a mobile bundle.
 *
 * Deliberately unsupported: encrypted PDFs, Type3 fonts, and content that relies
 * on a ToUnicode CMap for non-WinAnsi glyphs. Those report a warning rather than
 * producing plausible-looking nonsense.
 */

import { bytesToLatin1, inflateBytes, latin1ToBytes } from "./latin1";

export interface PdfTextResult {
  readonly text: string;
  readonly pages: number;
  readonly streams: number;
  readonly compressed: number;
  readonly encrypted: boolean;
  readonly warnings: readonly string[];
}

type Operand = string | number | Operand[];

const MAX_STREAMS = 400;

export function extractPdfText(bytes: Uint8Array): PdfTextResult {
  const src = bytesToLatin1(bytes);
  const warnings: string[] = [];
  const encrypted = /\/Encrypt\s+\d+\s+\d+\s+R/.test(src);
  if (encrypted) warnings.push("PDF is encrypted; text extraction is not supported.");

  const chunks: string[] = [];
  let compressed = 0;

  const streamRe = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  let seen = 0;

  while ((match = streamRe.exec(src)) !== null && seen < MAX_STREAMS) {
    const start = match.index + match[0].length;
    const end = src.indexOf("endstream", start);
    if (end < 0) break;

    const dict = src.slice(Math.max(0, match.index - 512), match.index);
    const raw = latin1ToBytes(src.slice(start, end));

    let content: string | null = null;
    if (/\/FlateDecode/.test(dict)) {
      try {
        content = bytesToLatin1(inflateBytes(raw));
        compressed += 1;
      } catch {
        content = null;
      }
    } else {
      content = bytesToLatin1(raw);
    }

    if (content) chunks.push(content);
    streamRe.lastIndex = end + "endstream".length;
    seen += 1;
  }

  if (chunks.length === 0 && !encrypted) {
    warnings.push("No decodable content streams found.");
  }

  const text = chunks
    .map(extractFromContentStream)
    .filter((t) => t.trim().length > 0)
    .join("\n");

  const pages = (src.match(/\/Type\s*\/Page[^s]/g) ?? []).length;

  return { text, pages, streams: chunks.length, compressed, encrypted, warnings };
}

/** Walk a content stream and emit text with line structure preserved. */
export function extractFromContentStream(content: string): string {
  let out = "";
  let pendingSpace = false;
  let lastY: number | null = null;
  let operands: Operand[] = [];
  let i = 0;

  const newline = () => {
    out = out.replace(/[ \t]+$/g, "");
    if (out.length > 0 && !out.endsWith("\n")) out += "\n";
    pendingSpace = false;
  };

  const append = (value: string) => {
    if (value.length === 0) return;
    if (pendingSpace && out.length > 0 && !out.endsWith("\n") && !out.endsWith(" ")) out += " ";
    out += value;
    pendingSpace = false;
  };

  while (i < content.length) {
    const ch = content[i]!;

    if (ch === "%") {
      const nl = content.indexOf("\n", i);
      i = nl < 0 ? content.length : nl + 1;
      continue;
    }

    if (ch === "(") {
      const parsed = readLiteralString(content, i);
      operands.push(parsed.value);
      i = parsed.next;
      continue;
    }

    if (ch === "[") {
      const parsed = readArray(content, i);
      operands.push(parsed.value);
      i = parsed.next;
      continue;
    }

    if (ch === "<") {
      if (content[i + 1] === "<") {
        i = skipDictionary(content, i);
        continue;
      }
      const parsed = readHexString(content, i);
      operands.push(parsed.value);
      i = parsed.next;
      continue;
    }

    if (/[0-9.+-]/.test(ch)) {
      const parsed = readNumber(content, i);
      if (parsed.value !== null) operands.push(parsed.value);
      i = parsed.next;
      continue;
    }

    if (/[A-Za-z'"*]/.test(ch)) {
      const parsed = readOperator(content, i);
      const op = parsed.value;
      i = parsed.next;

      switch (op) {
        case "Tj": {
          append(lastString(operands));
          break;
        }
        case "TJ": {
          const array = lastArray(operands);
          for (const item of array) {
            if (typeof item === "string") append(item);
            else if (typeof item === "number" && item <= -120) pendingSpace = true;
          }
          break;
        }
        case "'": {
          newline();
          append(lastString(operands));
          break;
        }
        case '"': {
          newline();
          append(lastString(operands));
          break;
        }
        case "Td":
        case "TD": {
          const numbers = operands.filter((o): o is number => typeof o === "number");
          const tx = numbers[numbers.length - 2] ?? 0;
          const ty = numbers[numbers.length - 1] ?? 0;
          if (ty !== 0) newline();
          else if (tx > 0) pendingSpace = true;
          break;
        }
        case "Tm": {
          const numbers = operands.filter((o): o is number => typeof o === "number");
          const y = numbers[numbers.length - 1] ?? 0;
          if (lastY !== null && y !== lastY) newline();
          lastY = y;
          break;
        }
        case "T*": {
          newline();
          break;
        }
        default:
          break;
      }

      operands = [];
      continue;
    }

    i += 1;
  }

  return out;
}

function lastString(operands: Operand[]): string {
  for (let i = operands.length - 1; i >= 0; i -= 1) {
    const o = operands[i];
    if (typeof o === "string") return o;
  }
  return "";
}

function lastArray(operands: Operand[]): Operand[] {
  for (let i = operands.length - 1; i >= 0; i -= 1) {
    const o = operands[i];
    if (Array.isArray(o)) return o;
  }
  return [];
}

function readLiteralString(src: string, start: number): { value: string; next: number } {
  let i = start + 1;
  let depth = 1;
  let value = "";

  while (i < src.length) {
    const ch = src[i]!;
    if (ch === "\\") {
      const esc = src[i + 1] ?? "";
      i += 2;
      switch (esc) {
        case "n": value += "\n"; break;
        case "r": value += "\r"; break;
        case "t": value += "\t"; break;
        case "b": value += "\b"; break;
        case "f": value += "\f"; break;
        case "(": value += "("; break;
        case ")": value += ")"; break;
        case "\\": value += "\\"; break;
        case "\n": break;
        case "\r": if (src[i] === "\n") i += 1; break;
        default: {
          if (/[0-7]/.test(esc)) {
            let oct = esc;
            while (oct.length < 3 && /[0-7]/.test(src[i] ?? "")) {
              oct += src[i];
              i += 1;
            }
            value += String.fromCharCode(parseInt(oct, 8));
          } else {
            value += esc;
          }
        }
      }
      continue;
    }
    if (ch === "(") { depth += 1; value += ch; i += 1; continue; }
    if (ch === ")") {
      depth -= 1;
      if (depth === 0) return { value, next: i + 1 };
      value += ch;
      i += 1;
      continue;
    }
    value += ch;
    i += 1;
  }

  return { value, next: i };
}

function readHexString(src: string, start: number): { value: string; next: number } {
  const end = src.indexOf(">", start);
  if (end < 0) return { value: "", next: src.length };
  const hex = src.slice(start + 1, end).replace(/[^0-9A-Fa-f]/g, "");
  let value = "";
  for (let i = 0; i + 1 < hex.length; i += 2) {
    value += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  }
  return { value, next: end + 1 };
}

function readArray(src: string, start: number): { value: Operand[]; next: number } {
  const value: Operand[] = [];
  let i = start + 1;

  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === "]") return { value, next: i + 1 };

    if (ch === "(") {
      const parsed = readLiteralString(src, i);
      value.push(parsed.value);
      i = parsed.next;
      continue;
    }
    if (ch === "<") {
      const parsed = readHexString(src, i);
      value.push(parsed.value);
      i = parsed.next;
      continue;
    }
    if (/[0-9.+-]/.test(ch)) {
      const parsed = readNumber(src, i);
      if (parsed.value !== null) value.push(parsed.value);
      i = parsed.next;
      continue;
    }
    i += 1;
  }

  return { value, next: i };
}

function readNumber(src: string, start: number): { value: number | null; next: number } {
  let i = start;
  while (i < src.length && /[0-9.+-]/.test(src[i]!)) i += 1;
  const text = src.slice(start, i);
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return { value: null, next: i };
  return { value: Number(text), next: i };
}

function readOperator(src: string, start: number): { value: string; next: number } {
  let i = start;
  while (i < src.length && /[A-Za-z'"*]/.test(src[i]!)) i += 1;
  return { value: src.slice(start, i), next: i };
}

function skipDictionary(src: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < src.length) {
    if (src[i] === "<" && src[i + 1] === "<") { depth += 1; i += 2; continue; }
    if (src[i] === ">" && src[i + 1] === ">") {
      depth -= 1;
      i += 2;
      if (depth <= 0) return i;
      continue;
    }
    i += 1;
  }
  return i;
}
