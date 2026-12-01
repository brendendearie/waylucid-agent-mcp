import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const posix = (path: string) => relative(ROOT, path).split(sep).join("/");

function files(dir: string, extension: RegExp, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, extension, found);
    else if (extension.test(name)) found.push(path);
  }
  return found;
}

/** Width and height from a PNG header, so no image library is needed. */
function pngSize(path: string): [number, number] {
  const header = readFileSync(path).subarray(0, 24);
  expect(header.subarray(1, 4).toString("latin1")).toBe("PNG");
  return [header.readUInt32BE(16), header.readUInt32BE(20)];
}

describe("documentation", () => {
  it("links only to files that exist in the repository", () => {
    const pages = [join(ROOT, "README.md"), join(ROOT, "CONTRIBUTING.md"), join(ROOT, "CHANGELOG.md"), ...files(join(ROOT, "docs"), /\.md$/)];
    const broken: string[] = [];
    for (const page of pages) {
      const targets = [...readFileSync(page, "utf8").matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((match) => match[1] ?? match[2]!);
      for (const target of targets) {
        if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
        const file = target.split("#")[0]!;
        if (!existsSync(join(dirname(page), file))) broken.push(`${posix(page)} -> ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("ships README figures at the sizes the capture script writes", () => {
    const assets = join(ROOT, "docs", "assets");
    expect(pngSize(join(assets, "hero.png"))).toEqual([2560, 1280]);
    expect(pngSize(join(assets, "social-preview.png"))).toEqual([1280, 640]);
    expect(pngSize(join(assets, "architecture.png"))).toEqual([2560, 1200]);
    expect(pngSize(join(assets, "playground-operator.png"))).toEqual([1440, 1000]);
    expect(pngSize(join(assets, "playground-confirmation.png"))).toEqual([1440, 1100]);
    expect(pngSize(join(assets, "schemes.png"))).toEqual([1200, 1128]);
  });
});

/** WCAG relative luminance and contrast, with a translucent ink composited over its ground. */
function contrast(ink: string, ground: string, alpha: number): number {
  const channels = (hex: string) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map((value) => {
      const unit = value / 255;
      return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const under = channels(ground);
  const over = channels(ink).map((value, index) => value * alpha + under[index]! * (1 - alpha));
  const [lighter, darker] = [luminance(over), luminance(under)].sort((a, b) => b - a) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

describe("interface contrast", () => {
  const css = readFileSync(join(ROOT, "playground", "src", "index.css"), "utf8");
  const schemes = [...css.matchAll(/--ink:\s*(#[0-9a-f]{6});\s*--ground:\s*(#[0-9a-f]{6})/gi)].map((match) => [match[1]!, match[2]!] as const);
  const markup = files(join(ROOT, "playground", "src"), /\.tsx$/).map((path) => readFileSync(path, "utf8")).join("\n");
  const faintest = (utility: string) => Math.min(100, ...[...markup.matchAll(new RegExp(`${utility}-ink/(\\d+)`, "g"))].map((match) => Number(match[1]))) / 100;

  it("defines three schemes", () => {
    expect(schemes).toHaveLength(3);
  });

  it("keeps the faintest text at 4.5:1 or better in every scheme", () => {
    for (const [ink, ground] of schemes) expect(contrast(ink, ground, faintest("text"))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the faintest control border at 3:1 or better in every scheme", () => {
    for (const [ink, ground] of schemes) expect(contrast(ink, ground, faintest("border"))).toBeGreaterThanOrEqual(3);
  });

  it("keeps inverted labels, ground on ink, at 4.5:1 or better in every scheme", () => {
    for (const [ink, ground] of schemes) expect(contrast(ink, ground, 1)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("playground source", () => {
  it("references nothing on another origin, so the interface works offline and tells no third party it was opened", () => {
    const sources = [join(ROOT, "playground", "index.html"), ...files(join(ROOT, "playground", "src"), /\.(tsx?|css|html)$/)];
    const remote = sources.flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*/gi)]
        .map((match) => match[0])
        // XML namespaces are identifiers, not requests.
        .filter((url) => !/^https?:\/\/www\.w3\.org\//.test(url))
        .map((url) => `${posix(path)}: ${url}`),
    );
    expect(remote).toEqual([]);
  });

  it("bundles its fonts from installed packages", () => {
    const entry = readFileSync(join(ROOT, "playground", "src", "main.tsx"), "utf8");
    const fonts = [...entry.matchAll(/import "(@fontsource\/[^"]+)"/g)].map((match) => match[1]!);
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) expect(existsSync(join(ROOT, "node_modules", font))).toBe(true);
  });
});
