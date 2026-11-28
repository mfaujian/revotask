/**
 * T-WEB-15: repeatable frontend inspections (design §11.6).
 * AC-FR-FE-001.1, AC-FR-FE-007.1, .3, AC-FR-FE-016.2, .5, AC-FR-FE-017.1, .5, AC-FR-FE-018.1, .2,
 * AC-FR-FE-019.3, AC-FR-FE-020.4, .5, AC-FR-FE-014.3, AC-FR-FE-010.5, AC-NFR-SEC-006.4,
 * AC-NFR-SEC-009.1, .2, .4, AC-NFR-MNT-005.3, AC-EXT-001.3.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(__dirname, "..");
const DIRECTORIES = ["app", "components", "context", "hooks", "lib", "types"];

function walk(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Source without comments, so a rule named in a comment is not a hit. */
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|(?<![:"'])\/\/.*$/gm, "");

const SOURCES = [...DIRECTORIES.flatMap((name) => walk(path.join(ROOT, name))), path.join(ROOT, "proxy.ts")].map(
  (file) => {
    const raw = fs.readFileSync(file, "utf8");
    return { file: path.relative(ROOT, file).split(path.sep).join("/"), raw, code: withoutComments(raw) };
  },
);
const isClient = (code: string) => /^\s*["']use client["']/.test(code);
const offenders = (pattern: RegExp, allowed: string[] = []) =>
  SOURCES.filter(({ file, code }) => !allowed.includes(file) && pattern.test(code)).map(({ file }) => file);

describe("frontend structure", () => {
  it("has the six App Router pages, the mandatory files and no pages/ directory", () => {
    const required = [
      "app/page.tsx", "app/register/page.tsx", "app/login/page.tsx", "app/boards/[id]/page.tsx",
      "app/my-tasks/page.tsx", "app/profile/page.tsx",
      "hooks/useDragAndDrop.ts", "hooks/useNotifications.ts", "hooks/useErrorHandler.ts",
      "lib/apiClient.ts", "lib/errors.ts", "lib/toast.ts",
      "components/shared/BaseButton.tsx", "components/shared/BaseBadge.tsx", "components/shared/BaseModal.tsx",
    ];
    expect(required.filter((file) => !fs.existsSync(path.join(ROOT, file)))).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, "pages"))).toBe(false);
  });

  it("no page or layout is a Client Component", () => {
    expect(SOURCES.filter((s) => /(page|layout)\.tsx$/.test(s.file) && isClient(s.code))).toEqual([]);
  });

  it("every 'use client' module under components needs the client: hooks or event handlers", () => {
    const unneeded = SOURCES.filter(
      (s) => s.file.startsWith("components/") && isClient(s.code) && !/\buse[A-Z]\w*\(|\son[A-Z]\w*=/.test(s.code),
    ).map((s) => s.file);
    expect(unneeded).toEqual([]);
  });

  it("Server Components use no client auth state and no browser globals", () => {
    const serverFiles = SOURCES.filter((s) => /(page|layout|loading)\.tsx$/.test(s.file));
    const bad = serverFiles.filter((s) => /\buseAuth\b|\bwindow\.|\bdocument\.|localStorage/.test(s.code));
    expect(bad.map((s) => s.file)).toEqual([]);
  });

  it("only lib/apiClient.ts calls fetch and reads the base URL variables", () => {
    expect(offenders(/\bfetch\(|\baxios\b/, ["lib/apiClient.ts"])).toEqual([]);
    expect(offenders(/API_BASE_URL/, ["lib/apiClient.ts"])).toEqual([]);
  });

  it("the only NEXT_PUBLIC_ variable is the API base URL", () => {
    const names = new Set(SOURCES.flatMap((s) => s.code.match(/NEXT_PUBLIC_\w+/g) ?? []));
    expect([...names]).toEqual(["NEXT_PUBLIC_API_BASE_URL"]);
  });

  it("no browser storage, console output, raw HTML or temporary workaround", () => {
    expect(offenders(/localStorage|sessionStorage/)).toEqual([]);
    expect(offenders(/\bconsole\.\w+\(/)).toEqual([]);
    expect(offenders(/dangerouslySetInnerHTML/)).toEqual([]);
    expect(SOURCES.filter((s) => /temporary|\bTODO\b|\bFIXME\b|\bHACK\b/i.test(s.raw)).map((s) => s.file)).toEqual([]);
  });

  it("toasts for API errors come only from the shared boundary", () => {
    expect(offenders(/from ["']react-hot-toast/, ["lib/toast.ts"])).toEqual([]);
    expect(offenders(/\bshowError\(/, ["lib/toast.ts", "hooks/useErrorHandler.ts"])).toEqual([]);
  });

  it("no one-off button, dialog or badge exists beside the shared components", () => {
    expect(offenders(/<button\b/, ["components/shared/BaseButton.tsx"])).toEqual([]);
    expect(offenders(/role=["'](alert)?dialog["']|<dialog\b/, ["components/shared/BaseModal.tsx"])).toEqual([]);
    expect(offenders(/<span[^>]*rounded-full/, ["components/shared/BaseBadge.tsx"])).toEqual([]);
  });

  it("every file with a form renders it inside BaseModal, directly or through its parent", () => {
    const inside: Record<string, string> = {
      "components/CardForm.tsx": "components/CardDetailModal.tsx",
      "components/CommentForm.tsx": "components/CommentList.tsx",
    };
    const forms = SOURCES.filter((s) => /<form\b/.test(s.code)).map((s) => s.file).sort();
    expect(forms).toEqual(
      ["AddCardForm", "AddColumnForm", "CardForm", "CommentForm", "CreateBoardForm", "InviteMemberForm",
        "LoginForm", "ProfileForm", "RegisterForm"].map((n) => `components/${n}.tsx`),
    );
    for (const file of forms) {
      const owner = SOURCES.find((s) => s.file === (inside[file] ?? file))!;
      if (file === "components/CommentForm.tsx") {
        // CommentList is rendered by CardDetailModal, inside its BaseModal.
        expect(SOURCES.find((s) => s.file === "components/CardDetailModal.tsx")!.code).toContain("<CommentList");
      } else {
        expect(owner.code).toContain("<BaseModal");
      }
    }
  });

  it("every exported hook declares its return type", () => {
    const hooks = SOURCES.filter((s) => s.file.startsWith("hooks/"));
    expect(hooks.length).toBe(6);
    for (const { file, code } of hooks) {
      const name = path.basename(file, ".ts");
      expect(code).toMatch(new RegExp(`export function ${name}\\([\\s\\S]*?\\)\\s*:\\s*\\w+`));
    }
  });

  it("uses no 'any' type", () => {
    expect(offenders(/:\s*any\b|\bas any\b|<any>|any\[\]/)).toEqual([]);
  });

  it("defines WIP_LIMIT once and has no stored WIP or Next Up field or request", () => {
    expect(SOURCES.filter((s) => /const WIP_LIMIT\b/.test(s.code)).map((s) => s.file)).toEqual(["lib/constants.ts"]);
    // Case-sensitive: the frontend constant WIP_LIMIT is required; a stored field or route is not allowed.
    expect(offenders(/\bwip_limit\b|\/wip\b|\bnext_up\b|\/next-up\b/)).toEqual([]);
  });

  it("has no third-party drag-and-drop dependency", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
    expect(names.filter((n) => /dnd|drag|sortable/i.test(n))).toEqual([]);
  });
});
