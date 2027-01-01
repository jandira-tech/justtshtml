import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

function installedVersion(name: string): string {
  return JSON.parse(readFileSync(path.join(ROOT, "node_modules", name, "package.json"), "utf8"))
    .version;
}

function parseSemver(version: string): [number, number, number] {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) throw new Error(`unparseable version: ${version}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function gte(version: string, minimum: string): boolean {
  const left = parseSemver(version);
  const right = parseSemver(minimum);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] > right[i]) return true;
    if (left[i] < right[i]) return false;
  }
  return true;
}

// c8 -> test-exclude and typedoc still declare glob ^13 / minimatch ^10.
// Those ranges stop before the patched majors, so package.json overrides
// force glob >=15.0.14 and minimatch >=11.0.8.
describe("dev-tool glob and minimatch overrides", () => {
  test("package.json overrides pin patched glob and minimatch majors", () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    expect(pkg.overrides?.glob).toMatch(/15\./);
    expect(pkg.overrides?.minimatch).toMatch(/11\./);
  });

  test("installed glob and minimatch are past the bun audit patched versions", () => {
    expect(gte(installedVersion("glob"), "15.0.14")).toBe(true);
    expect(gte(installedVersion("minimatch"), "11.0.8")).toBe(true);
  });

  test("c8 and typedoc can still load the overridden glob and minimatch APIs", () => {
    const glob = require("glob");
    const minimatch = require("minimatch");
    expect(typeof glob.glob).toBe("function");
    expect(typeof glob.glob.sync).toBe("function");
    expect(typeof minimatch.minimatch).toBe("function");
    expect(typeof minimatch.Minimatch).toBe("function");
    expect(minimatch.minimatch("src/parser.ts", "src/**")).toBe(true);
  });
});
