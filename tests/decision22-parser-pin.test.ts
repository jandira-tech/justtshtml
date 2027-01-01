import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

import { FragmentContext } from "../src/context.js";
import { JustHTML } from "../src/justhtml.js";
import { toTestFormat } from "../src/serialize.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PINNED_REF = "9329e64694e7835d0dcff9811e22856ef6ad16f9";

function parseFragment(html: string, context: string, namespace: string | null = null) {
  const doc = new JustHTML(html, {
    fragmentContext: new FragmentContext(context, namespace),
    collectErrors: true,
  });
  return {
    tree: toTestFormat(doc.root),
    errors: doc.errors.map((error: { code?: string }) => error?.code ?? error),
  };
}

function parseDocument(html: string) {
  const doc = new JustHTML(html, { collectErrors: true });
  return {
    tree: toTestFormat(doc.root),
    errors: doc.errors.map((error: { code?: string }) => error?.code ?? error),
  };
}

function errorCodes(errors: unknown[]) {
  return errors.map((error) => String(error));
}

// Extra coverage for Decision 22 / PR #1: ignore <input> in HTML select
// fragments (in body and in select), keep ordinary select parsing, and keep
// the html5lib-tests pin documented in the README checkout command.
describe("select fragment input handling", () => {
  test("ignores input when the fragment context tag is uppercase SELECT", () => {
    const { tree, errors } = parseFragment("<input><option>", "SELECT");
    expect(tree).toBe("| <option>");
    expect(errorCodes(errors)).toContain("unexpected-start-tag-ignored");
  });

  test("ignores a lone input start tag and records a parse error", () => {
    const { tree, errors } = parseFragment("<input>", "select");
    expect(tree).toBe("");
    expect(errorCodes(errors)).toEqual(["unexpected-start-tag-ignored"]);
  });

  test("ignores input after an option in a select fragment", () => {
    const { tree, errors } = parseFragment("<option><input>", "select");
    expect(tree).toBe("| <option>");
    expect(errorCodes(errors)).toContain("unexpected-start-tag-ignored");
  });

  test("ignores input with attributes and a self-closing flag", () => {
    expect(parseFragment('<input type="hidden" name="q"><option>', "select").tree).toBe(
      "| <option>",
    );
    expect(parseFragment("<input/><option>", "select").tree).toBe("| <option>");
  });

  test("drops ignored input between character tokens so the text coalesces", () => {
    const { tree, errors } = parseFragment("x<input>y", "select");
    expect(tree).toBe('| "xy"');
    expect(errorCodes(errors)).toContain("unexpected-start-tag-ignored");
  });

  test("ignores input in the in-select path after a nested select start tag", () => {
    const { tree, errors } = parseFragment("<select><input><option>", "select");
    expect(tree).toBe("| <select>\n|   <option>");
    expect(errorCodes(errors)).toContain("unexpected-start-tag-ignored");
  });

  test("still inserts textarea and keygen in a select fragment", () => {
    expect(parseFragment("<textarea><option>", "select").tree).toBe('| <textarea>\n|   "<option>"');
    expect(parseFragment("<keygen><option>", "select").tree).toBe("| <keygen>\n| <option>");
  });

  test("does not ignore input when the select fragment context is SVG", () => {
    const { tree, errors } = parseFragment("<input><option>", "select", "svg");
    expect(tree).toContain("input");
    expect(errorCodes(errors)).not.toContain("unexpected-start-tag-ignored");
  });

  test("still pops a select and inserts input in a full document", () => {
    const { tree, errors } = parseDocument("<select><input>");
    expect(tree).toBe("| <html>\n|   <head>\n|   <body>\n|     <select>\n|     <input>");
    expect(errorCodes(errors)).toContain("unexpected-start-tag-implies-end-tag");
    expect(errorCodes(errors)).not.toContain("unexpected-start-tag-ignored");
  });
});

describe("html5lib-tests pin documentation", () => {
  test("README checkout command uses the same full sha as HTML5LIB_TESTS_REF", () => {
    const readme = readFileSync(path.join(ROOT, "README.md"), "utf8");
    const readmeRef = readme.match(/HTML5LIB_TESTS_REF` = `([0-9a-f]{40})`/)?.[1];
    expect(readmeRef).toBe(PINNED_REF);
    expect(readme).toContain(`git -C html5lib-tests checkout ${PINNED_REF}`);
  });

  test("workflow pins are lowercase 40-character commit shas", () => {
    for (const file of [".github/workflows/ci.yml", ".github/workflows/publish.yml"]) {
      const text = readFileSync(path.join(ROOT, file), "utf8");
      const refs = [
        ...text.matchAll(/repository: html5lib\/html5lib-tests[\s\S]*?ref:\s*(\S+)/g),
      ].map((match) => match[1]);
      expect(refs.length, file).toBeGreaterThan(0);
      for (const ref of refs) expect(ref, file).toMatch(/^[0-9a-f]{40}$/);
    }
  });
});
