/** T-WEB-14: one light theme, so component colours keep their contrast (AC-NFR-UX-003.5, FE-041). */
import fs from "node:fs";
import path from "node:path";

const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

describe("global theme", () => {
  it("declares a light colour scheme and no dark override of the page colours", () => {
    expect(css).toMatch(/color-scheme:\s*light;/);
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});
