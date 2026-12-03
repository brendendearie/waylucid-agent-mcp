#!/usr/bin/env tsx
/**
 * Fails when the README or the current verification record quotes a number
 * that this checkout does not produce.
 *
 * Measured here: the JUnit report written by `pnpm test:report`, a fresh run of
 * the deterministic eval, the permission matrix, and the lockfile.
 *
 *   pnpm test:report && pnpm figures
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { advertisedTools, requiresConfirmation, ROLES, TOOL_NAMES } from "../src/auth.ts";
import { runGoldenSet } from "../src/eval/run.ts";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Line endings are normalized so a CRLF checkout measures the same as an LF one.
const read = async (file: string) => (await readFile(path.join(repoRoot, file), "utf8")).replaceAll("\r\n", "\n");

async function junit(file: string) {
  let xml: string;
  try {
    xml = await read(file);
  } catch {
    throw new Error(`${file} is missing. Run pnpm test:report first.`);
  }
  const root = xml.match(/<testsuites\b[^>]*>/)?.[0];
  if (!root) throw new Error(`${file} has no <testsuites> element.`);
  const attribute = (name: string) => Number(root.match(new RegExp(`\\b${name}="(\\d+)"`))?.[1] ?? Number.NaN);
  const suites = [...xml.matchAll(/<testsuite\b[^>]*>/g)].map((match) => match[0]);
  const skipped = suites.reduce((sum, suite) => sum + Number(suite.match(/\bskipped="(\d+)"/)?.[1] ?? 0), 0);
  const [cases, failures, errors] = [attribute("tests"), attribute("failures"), attribute("errors")];
  if ([cases, failures, errors].some(Number.isNaN)) throw new Error(`${file} is missing test totals.`);
  return { cases, failed: failures + errors, skipped, passed: cases - failures - errors - skipped, files: suites.length };
}

function lockfilePackages(lockfile: string): number {
  const section = lockfile.slice(lockfile.indexOf("\npackages:\n"), lockfile.indexOf("\nsnapshots:\n"));
  return [...section.matchAll(/^ {2}\S.*:$/gm)].length;
}

type Claim = { file: string; label: string; pattern: RegExp; expected: string };

async function main(): Promise<void> {
  const tests = await junit(process.argv[2] ?? "test-results.xml");
  if (tests.failed > 0) throw new Error(`The JUnit report records ${tests.failed} failing tests, so its totals are not a baseline.`);
  const evals = await runGoldenSet();
  const packages = lockfilePackages(await read("pnpm-lock.yaml"));
  const confirmed = TOOL_NAMES.filter((tool) => requiresConfirmation(tool)).length;
  const roles = ROLES.map((role) => `${role} ${advertisedTools(role).length}`).join(", ");
  const scenarios = `${evals.passed}/${evals.total}`;
  const assertions = `${evals.checks.passed}/${evals.checks.total}`;

  const claims: Claim[] = [
    { file: "README.md", label: "passing tests", pattern: /(\d+) automated tests/g, expected: String(tests.passed) },
    { file: "README.md", label: "tests and files", pattern: /(\d+ tests across \d+ files)/g, expected: `${tests.passed} tests across ${tests.files} files` },
    { file: "README.md", label: "eval scenarios", pattern: /(\d+\/\d+) (?:deterministic )?eval scenarios/g, expected: scenarios },
    { file: "README.md", label: "eval assertions", pattern: /(\d+\/\d+) assertions/g, expected: assertions },
    { file: "README.md", label: "lockfile packages", pattern: /(\d+)-package dependency graph/g, expected: String(packages) },
    { file: "README.md", label: "tools per role", pattern: /\((viewer \d+, operator \d+, supervisor \d+)\)/g, expected: roles },
    { file: "README.md", label: "confirmed tools", pattern: /(\d+ of \d+) tools wait for confirmation/g, expected: `${confirmed} of ${TOOL_NAMES.length}` },
    { file: "docs/VERIFICATION.md", label: "passing tests", pattern: /(\d+ tests across \d+ files) passed/g, expected: `${tests.passed} tests across ${tests.files} files` },
    { file: "docs/VERIFICATION.md", label: "skipped tests", pattern: /files passed; (\d+) skipped/g, expected: String(tests.skipped) },
    { file: "docs/VERIFICATION.md", label: "JUnit cases", pattern: /(\d+) test cases reported/g, expected: String(tests.cases) },
    { file: "docs/VERIFICATION.md", label: "eval fixtures", pattern: /(\d+\/\d+) fixtures/g, expected: scenarios },
    { file: "docs/VERIFICATION.md", label: "eval assertions", pattern: /(\d+\/\d+) assertions passed/g, expected: assertions },
    { file: "docs/VERIFICATION.md", label: "lockfile packages", pattern: /(\d+) lockfile packages/g, expected: String(packages) },
  ];

  const texts = new Map<string, string>();
  const failures: string[] = [];
  for (const claim of claims) {
    if (!texts.has(claim.file)) {
      const text = await read(claim.file);
      // Earlier verification records keep the numbers that were true when they were written.
      texts.set(claim.file, text.split(/^## Earlier record/m)[0]!);
    }
    const quoted = [...texts.get(claim.file)!.matchAll(claim.pattern)].map((match) => match[1]!);
    const wrong = quoted.filter((value) => value !== claim.expected);
    const state = quoted.length === 0 ? "MISSING" : wrong.length > 0 ? "STALE" : "ok";
    console.log(`${state.padEnd(8)}${claim.file.padEnd(22)}${claim.label.padEnd(20)}measured ${claim.expected}${wrong.length > 0 ? `, quoted ${[...new Set(wrong)].join(" and ")}` : ""}`);
    if (state !== "ok") failures.push(`${claim.file}: ${claim.label}`);
  }
  if (failures.length > 0) {
    console.error(`\n${failures.length} quoted figure(s) do not match this checkout. Update the document, or this script if the sentence changed.`);
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
