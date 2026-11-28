/** Covers AC-FR-FE-018.7: lib/toast.ts is the only module importing react-hot-toast. */
import fs from "fs";
import path from "path";

const FRONTEND_ROOT = path.join(__dirname, "..", "..");
const ALLOWED = "lib/toast.ts";
const SKIPPED_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "__tests__",
  "e2e",
  "coverage",
  "test-results",
  "playwright-report",
]);
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const DECLARATION_FILE = /\.d\.ts$/;
// Static import/export-from, side-effect import, require() and dynamic import() of the package or its subpaths.
const LIBRARY_IMPORT =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']react-hot-toast(?:\/[^"']*)?["']/;

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) {
        files.push(...collectSourceFiles(path.join(dir, entry.name)));
      }
    } else if (
      SOURCE_FILE.test(entry.name) &&
      !TEST_FILE.test(entry.name) &&
      !DECLARATION_FILE.test(entry.name)
    ) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

describe("react-hot-toast import boundary", () => {
  it("AC-FR-FE-018.7: only lib/toast.ts imports react-hot-toast", () => {
    const files = collectSourceFiles(FRONTEND_ROOT);
    const relative = files.map((file) => path.relative(FRONTEND_ROOT, file).split(path.sep).join("/"));

    // Guard against a vacuous pass if the scan root is wrong.
    expect(relative).toContain(ALLOWED);
    expect(relative).toContain("app/layout.tsx");

    const offenders = files
      .map((file, index) => ({ file: relative[index], source: fs.readFileSync(file, "utf8") }))
      .filter(({ file, source }) => file !== ALLOWED && LIBRARY_IMPORT.test(source))
      .map(({ file }) => file);

    expect(offenders).toEqual([]);
  });

  it("AC-FR-FE-018.7: lib/toast.ts itself still imports react-hot-toast", () => {
    const source = fs.readFileSync(path.join(FRONTEND_ROOT, ALLOWED), "utf8");
    expect(LIBRARY_IMPORT.test(source)).toBe(true);
  });
});
