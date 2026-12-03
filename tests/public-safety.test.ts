import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const SELF = "tests/public-safety.test.ts";
const LOCAL_DENYLIST = ".public-denylist.local";

/** Lockfile integrity hashes and binary assets produce noise, not findings. */
const SKIPPED = /(^|\/)pnpm-lock\.yaml$|\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|mp4|zip|pdf)$/i;

type Rule = { id: string; pattern: RegExp; allow?: (match: string) => boolean };
type Hit = { rule: string; line: number };

/**
 * Structural patterns only. Names that are sensitive because of who they are
 * (clients, internal systems) must not be listed in a public file: put those in
 * the untracked `.public-denylist.local`, one term per line.
 */
const RULES: Rule[] = [
  { id: "provider-key", pattern: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/g },
  { id: "github-token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g },
  { id: "aws-access-key", pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: "google-api-key", pattern: /\bAIza[0-9A-Za-z_-]{30,}/g },
  { id: "slack-token", pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}/g },
  { id: "payment-key", pattern: /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}|\bwhsec_[A-Za-z0-9]{10,}/g },
  { id: "private-key-block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { id: "jwt", pattern: /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g },
  { id: "bearer-literal", pattern: /\bBearer\s+[A-Za-z0-9._-]{25,}/g },
  {
    id: "email",
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
    // Fictional seed addresses use the reserved .example domain.
    allow: (match) => /\.example$/i.test(match) || /@users\.noreply\.github\.com$/i.test(match),
  },
  { id: "phone", pattern: /(?<![\w.-])\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?![\w-])/g },
  { id: "street-address", pattern: /\b\d{2,5}\s+(?:[NSEW]\.?\s+)?[A-Z][a-z]+\s+(?:Ave|Avenue|St|Street|Rd|Road|Blvd|Dr|Drive|Ln|Lane)\b/g },
  { id: "tax-id", pattern: /(?<![\w-])\d{2}-\d{7}(?![\w-])/g },
  { id: "windows-user-path", pattern: /\b[A-Za-z]:\\+Users\\+/g },
  { id: "unix-home-path", pattern: /(?:\/Users|\/home)\/[a-z][\w.-]+\//g },
  { id: "sync-folder", pattern: /\b(?:OneDrive|Dropbox|Google Drive)\b/g },
];

function scan(text: string): Hit[] {
  const hits: Hit[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((content, index) => {
    for (const rule of RULES) {
      for (const match of content.matchAll(rule.pattern)) {
        if (rule.allow?.(match[0])) continue;
        // Report where, never what: CI logs are public too.
        hits.push({ rule: rule.id, line: index + 1 });
      }
    }
  });
  return hits;
}

function walk(dir: string, files: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(relative(ROOT, path).split(sep).join("/"));
  }
}

/** Tracked files plus new files that are not ignored, so a fresh file is scanned before its first commit. */
function publishableFiles(): string[] {
  let files: string[];
  try {
    const listed = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
    files = listed.split("\0").filter(Boolean);
  } catch {
    files = [];
    walk(ROOT, files);
  }
  return files.filter((file) => file !== SELF && file !== LOCAL_DENYLIST && !SKIPPED.test(file) && existsSync(join(ROOT, file)));
}

// Planted samples are assembled at run time so this file never contains a match itself.
const letters = (count: number) => "Ab3dEf7h".repeat(8).slice(0, count);
const PLANTED: Array<[string, string]> = [
  ["provider-key", ["sk", "ant", "api03", letters(32)].join("-")],
  ["github-token", `ghp${"_"}${letters(36)}`],
  ["aws-access-key", `AKIA${"ABCD1234EFGH5678"}`],
  ["google-api-key", `AIza${letters(35)}`],
  ["slack-token", ["xoxb", "1234567890", letters(12)].join("-")],
  ["payment-key", ["sk", "live", letters(24)].join("_")],
  ["private-key-block", ["-----BEGIN", "RSA PRIVATE", "KEY-----"].join(" ")],
  ["jwt", ["eyJ" + letters(24), letters(24), letters(16)].join(".")],
  ["bearer-literal", `authorization: Bearer ${letters(40)}`],
  ["email", ["first.last", "mailbox.test"].join("@").replace("test", "com")],
  ["phone", ["(602)", "555", "0100"].join(" ").replace(" 0100", "-0100")],
  ["street-address", ["4200", "N.", "Example", "Ave"].join(" ")],
  ["tax-id", ["12", "3456789"].join("-")],
  ["windows-user-path", ["C:", "Users", "someone", "Desktop"].join("\\")],
  ["unix-home-path", ["", "home", "someone", "notes.md"].join("/")],
  ["sync-folder", ["One", "Drive"].join("") + " - Company"],
];

describe("public safety", () => {
  it.each(PLANTED)("flags a planted %s", (rule, sample) => {
    expect(scan(`leading text ${sample} trailing text`).map((hit) => hit.rule)).toContain(rule);
  });

  it("accepts fictional seed addresses, loopback hosts, versions, and dates", () => {
    const benign = [
      "maya.chen@acme-robotics.example",
      "http://127.0.0.1:43123",
      "pnpm@11.19.0",
      "2026-09-16",
      "125 tests across 11 files",
      "protocol revision 2026-07-28",
    ].join("\n");
    expect(scan(benign)).toEqual([]);
  });

  it("ships no credentials, personal contact details, or machine paths", () => {
    const findings: string[] = [];
    for (const file of publishableFiles()) {
      for (const hit of scan(readFileSync(join(ROOT, file), "utf8"))) {
        findings.push(`${file}:${hit.line}  ${hit.rule}`);
      }
    }
    expect(findings).toEqual([]);
  });

  it.skipIf(!existsSync(join(ROOT, LOCAL_DENYLIST)))("ships no term from the untracked local denylist", () => {
    const terms = readFileSync(join(ROOT, LOCAL_DENYLIST), "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
    const findings: string[] = [];
    for (const file of publishableFiles()) {
      const lines = readFileSync(join(ROOT, file), "utf8").toLowerCase().split(/\r?\n/);
      lines.forEach((content, index) => {
        // Report the term's position in the denylist, not the term.
        terms.forEach((term, position) => {
          if (content.includes(term.toLowerCase())) findings.push(`${file}:${index + 1}  denylist entry ${position + 1}`);
        });
      });
    }
    expect(findings).toEqual([]);
  });
});
