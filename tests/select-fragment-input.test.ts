import { describe, expect, test } from "vite-plus/test";

import { FragmentContext } from "../src/context.js";
import { JustHTML } from "../src/justhtml.js";
import { toTestFormat } from "../src/serialize.js";

function parseFragment(html: string, context: string) {
  const doc = new JustHTML(html, {
    fragmentContext: new FragmentContext(context),
    collectErrors: true,
  });
  return { tree: toTestFormat(doc.root), errors: doc.errors };
}

// HTML spec, "in body" insertion mode, a start tag whose tag name is "input":
// when the fragment context element is a select element, it is a parse error
// and the token is ignored. html5lib-tests tests_innerHTML_1.dat (upstream
// e446320) pins this case.
describe("input start tag in a select fragment", () => {
  test("is ignored when the fragment context is select", () => {
    const { tree, errors } = parseFragment("<input><option>", "select");
    expect(tree).toBe("| <option>");
    expect(errors.length).toBeGreaterThan(0);
  });

  test("is still inserted when the fragment context is not select", () => {
    const { tree } = parseFragment("<input><option>", "div");
    expect(tree).toBe("| <input>\n| <option>");
  });
});
