import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKFLOWS = [".github/workflows/ci.yml", ".github/workflows/publish.yml"];

function html5libRefs(file: string): string[] {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  const refs: string[] = [];
  const steps = text.split(/\n\s*- name:/);
  for (const step of steps) {
    if (!step.includes("repository: html5lib/html5lib-tests")) continue;
    const match = step.match(/^\s*ref:\s*(\S+)\s*$/m);
    refs.push(match ? match[1] : "");
  }
  return refs;
}

// An unpinned html5lib-tests checkout follows upstream master, which dropped
// tree-construction/ and added processing-instruction tokenizer fixtures in
// 2026, breaking CI. Every workflow must pin the same commit as the README.
describe("html5lib-tests checkout pin", () => {
  test("every workflow pins one full commit sha, matching the README", () => {
    const readme = readFileSync(path.join(ROOT, "README.md"), "utf8");
    const readmeRef = readme.match(/HTML5LIB_TESTS_REF` = `([0-9a-f]{40})`/)?.[1];
    expect(readmeRef).toMatch(/^[0-9a-f]{40}$/);
    for (const file of WORKFLOWS) {
      const refs = html5libRefs(file);
      expect(refs.length, file).toBeGreaterThan(0);
      for (const ref of refs) expect(ref, file).toBe(readmeRef);
    }
  });
});
