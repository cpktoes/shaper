import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The lock parts stay away from the board (Phase 27, SRV-03), pinned on the source in the idiom of
 * `lib/entitlements/switch-source.test.ts`: read the real files, strip comments (so a sentence in a comment can never
 * trip an assertion), check a structural property, and try each detector on an invented offender before trusting it.
 *
 * Why it matters: a lock only ever hides a control behind a small window. It must never change or remove a value on a
 * board, never drop a traced photo and never write to the server. The surest way to hold that is that no file under
 * `components/locks/` can even reach the board's state, a photo, a Server Action or the billing code. So a lock window
 * opened on a board that uses a locked feature leaves that board exactly as it was.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOCKS_FOLDER = "components/locks";

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8");
}

/** A file's code with comments stripped. */
function code(relativePath: string): string {
  return stripComments(read(relativePath));
}

/** Every non-test `.ts`/`.tsx` file under `components/locks/`, as repository-relative paths. */
function lockFiles(): string[] {
  return readdirSync(join(REPO_ROOT, LOCKS_FOLDER))
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts"))
    .map((name) => `${LOCKS_FOLDER}/${name}`)
    .sort();
}

/**
 * Every module a file reaches, as written: `import … from`, `export … from`, a bare `import "…"`, a dynamic
 * `import("…")` and a `require("…")`, in single, double or back-tick quotes. Handed code with comments stripped.
 */
function importsOf(stripped: string): string[] {
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/**
 * The photo's modules, as `lib/photo-isolation.test.ts` lists them. Read from that file's own source, so the list is
 * never typed twice and a photo module added there is refused here the same day.
 */
function photoModuleNames(): string[] {
  const listed = read("lib/photo-isolation.test.ts").match(/const PHOTO_MODULE_NAMES = \[([\s\S]*?)\];/);
  if (!listed) throw new Error("lib/photo-isolation.test.ts no longer lists PHOTO_MODULE_NAMES: update this reader");
  return [...listed[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

const PHOTO_MODULES = photoModuleNames();

/** True when a module specifier names a photo module: its last path part, or the pick view's own prefix. */
function namesPhotoModule(specifier: string): boolean {
  const last = (specifier.split("/").pop() ?? "").replace(/\.(ts|tsx)$/, "");
  return PHOTO_MODULES.includes(last) || last.startsWith("pick-tips-");
}

/** What a lock file may never import, each with the plain reason the failure gives. */
const FORBIDDEN: { what: string; names: (specifier: string) => boolean; why: string }[] = [
  {
    what: "the design store",
    names: (specifier) => /(?:^|\/)design-store(?:\.tsx?)?$/.test(specifier),
    why: "a lock must never be able to change or remove a value on a board",
  },
  {
    what: "a photo module",
    names: namesPhotoModule,
    why: "a lock must never be able to drop or carry a traced photo",
  },
  {
    what: "a Server Action",
    names: (specifier) => /(?:^|\/)app\/design\/actions(?:\.ts)?$/.test(specifier) || /(?:^|\/)app\/actions\//.test(specifier),
    why: "a lock only opens a window, it never writes to the server",
  },
  {
    what: "the billing folder",
    names: (specifier) => /(?:^|\/)lib\/billing(?:\/|$)/.test(specifier) || /^(?:\.\.\/)+billing\//.test(specifier),
    why: "the lock windows read names and normal prices from the tier table, never from the catalogue that holds the founders' prices",
  },
];

/** Judges one lock file. Answers a plain sentence for the first thing it must not import, or null when it is fine. */
function lockFileViolation(path: string, stripped: string): string | null {
  const specifiers = importsOf(stripped);
  for (const rule of FORBIDDEN) {
    const reached = specifiers.filter(rule.names);
    if (reached.length > 0) return `${path} imports ${rule.what} (${reached.join(", ")}): ${rule.why}`;
  }
  if (/["']use server["']/.test(stripped)) return `${path} is marked use server: a lock only opens a window, it never writes to the server`;
  return null;
}

describe("no lock part can reach the board, a photo, a Server Action or the billing code (SRV-03)", () => {
  const files = lockFiles();

  it("the walk really reads the lock parts: the words, the hook, the padlock and the two windows among them", () => {
    expect(files).toEqual(
      expect.arrayContaining([
        `${LOCKS_FOLDER}/lock-copy.ts`,
        `${LOCKS_FOLDER}/padlock.tsx`,
        `${LOCKS_FOLDER}/plan-lock-dialog.tsx`,
        `${LOCKS_FOLDER}/print-account-dialog.tsx`,
        `${LOCKS_FOLDER}/use-lock.ts`,
      ]),
    );
    for (const file of files) expect(importsOf(code(file)).length, `${file} has imports to judge`).toBeGreaterThan(0);
  });

  it("the photo modules are read from lib/photo-isolation.test.ts, and the photo store is among them", () => {
    expect(PHOTO_MODULES.length).toBeGreaterThanOrEqual(5);
    expect(PHOTO_MODULES).toContain("photo-guide-store");
  });

  for (const file of lockFiles()) {
    it(`${file} imports none of them`, () => {
      expect(lockFileViolation(file, code(file))).toBeNull();
    });
  }

  it.each([
    ["the design store", 'import { useDesign } from "@/components/design/design-store";', "imports the design store"],
    ["the design store, by a relative path", 'import { useDesign } from "../design/design-store";', "imports the design store"],
    ["the photo store", 'import { dropTemplatePhoto } from "@/components/outline/photo-guide-store";', "imports a photo module"],
    ["the Camera's own button", 'import { PhotoGuideButton } from "@/components/outline/photo-guide-button";', "imports a photo module"],
    ["the Pick the Tips view", 'const m = await import("@/components/outline/pick-tips-dialog");', "imports a photo module"],
    ["the design screens' Server Actions", 'import { saveModel } from "@/app/design/actions";', "imports a Server Action"],
    ["an account Server Action", 'import { deleteAccount } from "@/app/actions/account";', "imports a Server Action"],
    ["the Stripe catalogue", 'import { PRICES } from "@/lib/billing/stripe-catalog";', "imports the billing folder"],
    ["the billing folder, by a relative path", 'import { PRICES } from "../../lib/billing/stripe-catalog";', "imports the billing folder"],
  ])("an invented lock file that imports %s is caught with a plain sentence", (_name, line, expected) => {
    const invented = `"use client";\n\nimport { useState } from "react";\n${line}\nexport function Lock() { return useState(false); }\n`;
    const said = lockFileViolation(`${LOCKS_FOLDER}/invented.tsx`, stripComments(invented));
    expect(said).toContain(`${LOCKS_FOLDER}/invented.tsx`);
    expect(said).toContain(expected);
  });

  it("an invented lock file marked use server is caught too", () => {
    const said = lockFileViolation(`${LOCKS_FOLDER}/invented.ts`, '"use server";\nexport async function unlock() {}\n');
    expect(said).toContain("marked use server");
  });

  it("a sentence in a comment is never mistaken for an import, and an honest lock file passes", () => {
    const honest =
      '"use client";\n\n/** Never import { useDesign } from "@/components/design/design-store" here. */\n' +
      '// import { PRICES } from "@/lib/billing/stripe-catalog";\n' +
      'import { useEntitlements } from "@/components/entitlements-provider";\nexport const x = useEntitlements;\n';
    expect(lockFileViolation(`${LOCKS_FOLDER}/invented.tsx`, stripComments(honest))).toBeNull();
  });
});

describe("the lock window leads to the pricing page by a link, never by a push (D-07)", () => {
  const WINDOW = `${LOCKS_FOLDER}/plan-lock-dialog.tsx`;
  const source = code(WINDOW);

  it("imports Next's Link and the pricing page's one address", () => {
    expect(source).toMatch(/import\s+Link\s+from\s+"next\/link"/);
    expect(source).toMatch(/import\s*\{\s*PRICING_ROUTE\s*\}\s*from\s*"@\/lib\/pricing\/pricing-route"/);
  });

  it("See Plans is a Link to PRICING_ROUTE, so the board, its undo history and a traced photo survive the visit", () => {
    const link = source.match(/<Link\b[\s\S]*?>/);
    expect(link, "the window's Link").not.toBeNull();
    expect(link![0]).toMatch(/href=\{PRICING_ROUTE\}/);
    expect(link![0]).toContain("data-plan-lock-see-plans");
  });

  it("types no address of its own and never pushes the router", () => {
    expect(source).not.toMatch(/["'`]\/pricing/);
    expect(source).not.toMatch(/router\s*\.\s*push|useRouter|window\s*\.\s*location|location\s*\.\s*(?:href|assign|replace)/);
  });
});

/** The text between a component's opening tag and its matching closing tag, or null when either is missing. */
function insideOf(stripped: string, tag: string): string | null {
  const open = stripped.indexOf(`<${tag}`);
  const close = stripped.lastIndexOf(`</${tag}>`);
  return open === -1 || close === -1 || close < open ? null : stripped.slice(open, close);
}

/** The body of a `const name = (…) => { … };` handler declared at a component's top level, or null. */
function handlerBody(stripped: string, name: string): string | null {
  const start = stripped.search(new RegExp(`const\\s+${name}\\s*=\\s*\\(`));
  if (start === -1) return null;
  const end = stripped.indexOf("\n  };", start);
  return end === -1 ? null : stripped.slice(start, end);
}

describe("a visitor is told apart by the server's own word, never by asking Clerk in the lock parts (D-11, D-12)", () => {
  const LOCK_WINDOW = `${LOCKS_FOLDER}/plan-lock-dialog.tsx`;
  const PRINT_WINDOW = `${LOCKS_FOLDER}/print-account-dialog.tsx`;

  it.each([[LOCK_WINDOW], [PRINT_WINDOW]])("%s reads signedIn from useEntitlements()", (file) => {
    const source = code(file);
    expect(source).toMatch(/import\s*\{[^}]*\buseEntitlements\b[^}]*\}\s*from\s*"@\/components\/entitlements-provider"/);
    expect(source).toMatch(/const\s*\{[^}]*\bsignedIn\b[^}]*\}\s*=\s*useEntitlements\(\)/);
  });

  it("no lock part asks Clerk who is signed in: the one answer comes from the server, at first paint", () => {
    for (const file of lockFiles()) {
      const source = code(file);
      expect(importsOf(source).filter((specifier) => specifier.startsWith("@clerk/")), file).toEqual([]);
      expect(source, file).not.toMatch(/\buseUser\s*\(|\buseAuth\s*\(|\bisSignedIn\b/);
    }
  });

  it("the print window renders the one sign-in card inside its own content, so the two never fight over Escape or focus", () => {
    const inside = insideOf(code(PRINT_WINDOW), "DialogContent");
    expect(inside, "the print window's DialogContent").not.toBeNull();
    expect(inside).toContain("<SignInDialog");
    expect(code(PRINT_WINDOW).match(/<SignInDialog\b/g) ?? []).toHaveLength(1);
  });

  it("the lock window renders its sign-in card inside its own content too, and only for a visitor", () => {
    const source = code(LOCK_WINDOW);
    const inside = insideOf(source, "DialogContent");
    expect(inside).toContain("<SignInDialog");
    expect(source.match(/<SignInDialog\b/g) ?? []).toHaveLength(1);
    expect(source).toMatch(/\{!signedIn\s*&&\s*\(?\s*<SignInDialog/);
    expect(inside).toContain("data-plan-lock-sign-in");
  });

  it("the print window's two buttons open the card under their own headings, and Sign Up asks for the create side", () => {
    const source = code(PRINT_WINDOW);
    expect(source).toContain("data-print-account-sign-in");
    expect(source).toContain("data-print-account-sign-up");
    expect(source).toContain("LOCK_COPY.print.signInHeading");
    expect(source).toContain("LOCK_COPY.print.signUpHeading");
    expect(source).toMatch(/"sign-up"/);
    expect(source).toMatch(/start=\{/);
  });

  it("the print window prints nothing by itself: it opens no tab and builds no file", () => {
    const source = code(PRINT_WINDOW);
    expect(source).not.toMatch(/openPrintTab|window\s*\.\s*open|\.print\s*\(|jspdf|print-pdf/i);
  });

  it("the insideOf and handlerBody readers work on an invented file", () => {
    const invented = "function W() {\n  const go = () => {\n    first();\n    second();\n  };\n  return (\n    <DialogContent a>\n      <SignInDialog />\n    </DialogContent>\n  );\n}\n";
    expect(insideOf(invented, "DialogContent")).toContain("<SignInDialog");
    expect(insideOf("<SignInDialog />\n<DialogContent></DialogContent>", "DialogContent")).not.toContain("<SignInDialog");
    expect(insideOf(invented, "Missing")).toBeNull();
    expect(handlerBody(invented, "go")).toContain("second();");
    expect(handlerBody(invented, "stop")).toBeNull();
  });
});

describe("Print Overview on the .brd preview asks the account rule before it opens anything (D-12, D-15)", () => {
  const PREVIEW = "components/setup/brd-fit-dialog.tsx";
  const source = code(PREVIEW);
  const body = handlerBody(source, "handlePrint");

  it("the preview reads usePrintNeedsAccount() from the lock parts' hook", () => {
    expect(source).toMatch(/import\s*\{[^}]*\busePrintNeedsAccount\b[^}]*\}\s*from\s*"@\/components\/locks\/use-lock"/);
    expect(source.match(/usePrintNeedsAccount\(\)/g) ?? []).toHaveLength(1);
    expect(source).toMatch(/const\s+needsAccount\s*=\s*usePrintNeedsAccount\(\)/);
  });

  it("handlePrint checks it, opens the window and returns, all before openPrintTab( is reached", () => {
    expect(body, "handlePrint's body").not.toBeNull();
    const check = body!.search(/if\s*\(\s*needsAccount\s*\)/);
    const tab = body!.indexOf("openPrintTab(");
    expect(check).toBeGreaterThan(-1);
    expect(tab).toBeGreaterThan(-1);
    expect(check).toBeLessThan(tab);
    const stopped = body!.slice(check, tab);
    expect(stopped).toMatch(/setAccountWindowOpen\(true\)/);
    expect(stopped).toMatch(/\breturn\b/);
    // Nothing is started for a visitor who is only being asked to sign in: no Preparing… and no print in flight.
    expect(body!.slice(0, check)).not.toMatch(/setPreparing\(|preparingRef\.current\s*=\s*true/);
  });

  it("an invented handler that opens the tab first is caught by the same comparison", () => {
    const wrong = "  const handlePrint = () => {\n    const tab = openPrintTab();\n    if (needsAccount) {\n      setAccountWindowOpen(true);\n      return;\n    }\n  };\n";
    const wrongBody = handlerBody(wrong, "handlePrint")!;
    expect(wrongBody.search(/if\s*\(\s*needsAccount\s*\)/)).toBeGreaterThan(wrongBody.indexOf("openPrintTab("));
  });

  it("the print window is rendered inside the preview's own tree, and openPrintTab( is still called exactly once", () => {
    expect(source.match(/<PrintAccountDialog\b/g) ?? []).toHaveLength(1);
    expect(source.match(/openPrintTab\(/g) ?? []).toHaveLength(1);
  });

  it("a window whose reason has gone is closed for good: signing in, or a plan that now has the feature, never leaves one waiting to reopen", () => {
    expect(source).toMatch(/if\s*\(\s*lockWindowOpen\s*&&\s*openLock\s*!==\s*"padlock"\s*\)\s*setLockWindowOpen\(false\)/);
    expect(source).toMatch(/if\s*\(\s*accountWindowOpen\s*&&\s*!needsAccount\s*\)\s*setAccountWindowOpen\(false\)/);
  });

  it("Print Overview carries no padlock: the Overview is free on every plan, and only Open as a Board is locked here", () => {
    expect(source.match(/<PadlockInline\b/g) ?? []).toHaveLength(1);
    expect(source.match(/useLock\(/g) ?? []).toHaveLength(1);
    expect(source).toContain('useLock("brd-open")');
  });
});

describe("there is still one sign-in card (the file's own header says why)", () => {
  const source = code("components/auth/sign-in-dialog.tsx");

  it("exactly one <SignIn, the combined one, and never a <SignUp", () => {
    expect(source.match(/<SignIn\s/g) ?? []).toHaveLength(1);
    expect(source).toContain('<SignIn routing="hash" withSignUp forceRedirectUrl={here} signUpForceRedirectUrl={here} />');
    expect(source).not.toMatch(/<SignUp\b/);
    expect(importsOf(source)).toContain("@clerk/nextjs");
    expect(source).not.toMatch(/import\s*\{[^}]*\bSignUp\b[^}]*\}\s*from\s*"@clerk\/nextjs"/);
  });

  it("start is optional and sign-in by default, so every caller that passes none behaves as before", () => {
    expect(source).toMatch(/start\?\s*:/);
    expect(source).toMatch(/start\s*=\s*"sign-in"/);
  });
});

/** Every non-test `.tsx` file under `components/` and `app/`, as repository-relative paths. */
function screenFiles(): string[] {
  return ["components", "app"].flatMap((folder) =>
    readdirSync(join(REPO_ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
      .map((name) => `${folder}/${name}`),
  );
}

/** True when a file asks a window for a ground of its own. */
const asksForAGround = (stripped: string) => /<DialogContent\b[^<]*?\soverlay=/.test(stripped) || /<DialogOverlay\b/.test(stripped);

/** True when a file hands the sign-in card `prop`. */
const handsTheCard = (stripped: string, prop: string) => new RegExp(`<SignInDialog\\b[^<]*?\\s${prop}\\b`).test(stripped);

describe("a lock window stands clear of what is under it, and no other window in the app changes", () => {
  const WINDOWS = [`${LOCKS_FOLDER}/plan-lock-dialog.tsx`, `${LOCKS_FOLDER}/print-account-dialog.tsx`];
  /** Phase 28's full-rack window, drawn on the lock window's pattern: the same dimmed ground and the same edge. */
  const LIMIT_WINDOW = "components/limits/board-limit-window.tsx";
  /** The one sign-in card. It asks for nothing of its own: it hands on what a lock window gives it. */
  const CARD = "components/auth/sign-in-dialog.tsx";
  /** The app's own window for the Your plan page. It can be open over a design page, so it is kept off paper. */
  const YOUR_PLAN_WINDOW = "components/billing/your-plan-dialog.tsx";
  /** The choose-a-plan window (Phase 32). It opens over a design page by itself, so it is kept off paper the same way. */
  const CHOOSE_PLAN_WINDOW = "components/launch/choose-plan-window.tsx";

  it("only the two lock windows and the full-rack window ask for a ground of their own, the Your plan and choose-a-plan windows only keep the ordinary one off paper, and the sign-in card only hands one on", () => {
    const files = screenFiles();
    expect(files.length).toBeGreaterThan(100);
    expect(files).toEqual(expect.arrayContaining([CARD, LIMIT_WINDOW, ...WINDOWS]));
    const asking = files.filter((file) => file !== "components/ui/dialog.tsx" && asksForAGround(code(file)));
    expect(asking.sort()).toEqual([YOUR_PLAN_WINDOW, CHOOSE_PLAN_WINDOW, CARD, LIMIT_WINDOW, ...WINDOWS].sort());
    // Both stand on the ordinary ground: all they ask is that the ground is never printed (plan 29-12).
    for (const file of [YOUR_PLAN_WINDOW, CHOOSE_PLAN_WINDOW]) expect(code(file).match(/overlay=\{[^}]*\}\}?/g), file).toEqual(['overlay={{ className: "print:hidden" }}']);

    const card = code(CARD);
    // What it hands on is the optional prop's own value, with no default, so left out there is no ground and no edge.
    expect(card.match(/overlay=\{[^}]*\}/g)).toEqual(["overlay={overWindow?.ground}"]);
    expect(card).toContain("overWindow?.edge");
    expect(card).not.toMatch(/overWindow\s*=\s*\{?[A-Z_{]/);
    expect(card).not.toMatch(/<DialogOverlay\b|forceRender|bg-black|LOCK_OVERLAY|LOCK_EDGE/);
    // The card never reaches into the lock windows: they hand their look to it.
    expect(importsOf(card).filter((path) => path.includes("locks"))).toEqual([]);
  });

  it("of everything that opens the sign-in card, only the two lock windows hand it a ground or ask it to read the page again", () => {
    const openers = screenFiles().filter((file) => file !== CARD && /<SignInDialog\b/.test(code(file)));
    expect(openers.length).toBeGreaterThan(WINDOWS.length + 3);
    for (const prop of ["overWindow", "refreshOnSignIn"]) {
      expect(openers.filter((file) => handsTheCard(code(file), prop)).sort(), prop).toEqual(WINDOWS);
    }
  });

  it("both lock windows hand the card the same look: a ground drawn inside another window, and the lock windows' edge", () => {
    for (const file of WINDOWS) expect(code(file), file).toContain("overWindow={CARD_OVER_LOCK}");
    expect(code(WINDOWS[0])).toMatch(/CARD_OVER_LOCK\s*=\s*\{\s*ground:\s*\{\s*\.\.\.LOCK_OVERLAY\b[^}]*\},\s*edge:\s*LOCK_EDGE\s*\}/);
  });

  it("the check catches an invented opener that hands the card a ground, and passes one that does not", () => {
    expect(handsTheCard('<SignInDialog\n  open={a}\n  title={b === "c" ? d : e}\n  overWindow={f}\n/>', "overWindow")).toBe(true);
    expect(handsTheCard("<SignInDialog open={a} refreshOnSignIn />", "refreshOnSignIn")).toBe(true);
    expect(handsTheCard("<SignInDialog open={a} />\n<Other overWindow={f} refreshOnSignIn />", "overWindow")).toBe(false);
  });

  it("the card reads the page again only for an opener that asked, at the moment it closes itself for a session", () => {
    const card = code(CARD);
    expect(card).toMatch(/refreshOnSignIn\s*=\s*false/);
    expect(card).toMatch(
      /if\s*\(\s*open\s*&&\s*isSignedIn\s*\)\s*\{\s*onOpenChange\(false\);\s*if\s*\(\s*refreshOnSignIn\s*\)\s*router\.refresh\(\);/,
    );
    expect(card.match(/router\.\w+/g)).toEqual(["router.refresh"]);
  });

  it("the check catches an invented window that asks for one, and passes one that does not", () => {
    expect(asksForAGround('<DialogContent\n  showCloseButton={false}\n  overlay={{ forceRender: true }}\n>')).toBe(true);
    expect(asksForAGround('<DialogContent className="p-4"><Drawing overlay={x} /></DialogContent>')).toBe(false);
  });

  it.each([...WINDOWS, LIMIT_WINDOW].map((file) => [file]))("%s asks for the shared dimmed ground, drawn inside another window too, and the stronger edge", (file) => {
    expect(code(file)).toContain("overlay={LOCK_OVERLAY}");
    expect(code(file)).toContain("LOCK_EDGE)}");
  });

  it("the shared window's ground is optional, and left out it is the plain one", () => {
    const source = code("components/ui/dialog.tsx");
    expect(source).toMatch(/overlay\?\s*:/);
    expect(source).toContain("<DialogOverlay {...overlay} />");
    expect(source).not.toContain("forceRender");
  });

  it("neither accent button is built on the outline look, whose dark-theme fill would paint it grey", () => {
    expect(code(WINDOWS[0])).toContain("cn(buttonVariants(), SEE_PLANS_CLASS)");
    const signUp = code(WINDOWS[1]).match(/<Button\b[^<]*data-print-account-sign-up[^<]*>/);
    expect(signUp, "the Sign Up button").not.toBeNull();
    expect(signUp![0]).not.toContain("variant=");
  });
});
