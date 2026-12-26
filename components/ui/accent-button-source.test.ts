import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * No button asks for the accent fill on the shared button's outline look (Phase 27, D-22).
 *
 * The outline look has a fill of its own in the dark themes (`dark:bg-input/30`, and `dark:hover:bg-input/50` under a
 * pointer). A plain `bg-surf-accent` added beside it does not replace either one, so in Slate the button draws grey and
 * in Phosphor its dark letters sit on dark green, while in the light themes it looks right. A button in the accent is
 * built on the shared button's default look instead.
 *
 * This reads every non-test `.tsx` under `app/` and `components/` and finds an element, or a `buttonVariants(...)`, that
 * takes the outline look and also wears an accent fill, typed in place or reached through a class constant of its own or
 * of another file.
 */

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** The accent as a fill: `bg-surf-accent` or the shared `bg-primary`, at any strength, resting or in any state. */
const ACCENT_FILL = /(?:^|\s)(?!(?:\S*:)?dark:)(?:\S*:)?!?bg-(?:surf-accent|primary)(?:\/\S+)?!?(?=\s|$)/;
/** Elements whose look is the outline one when they are not told otherwise. */
const OUTLINE_BY_DEFAULT = new Set(["AlertDialogCancel"]);

/** A repository-relative file's text, or null when there is no such file. */
type Read = (path: string) => string | null;

interface Look {
  outline: boolean;
  accent: boolean;
}
const NOTHING: Look = { outline: false, accent: false };
const both = (a: Look, b: Look): Look => ({ outline: a.outline || b.outline, accent: a.accent || b.accent });

interface Module {
  path: string;
  source: ts.SourceFile;
  /** Every variable's initializers in the file, by name. */
  values: Map<string, ts.Expression[]>;
  /** Every named import, by the name it has here. */
  imports: Map<string, { from: string; name: string }>;
}

function parse(path: string, text: string): Module {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const values = new Map<string, ts.Expression[]>();
  const imports = new Map<string, { from: string; name: string }>();
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      values.set(node.name.text, [...(values.get(node.name.text) ?? []), node.initializer]);
    }
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const named = node.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const element of named.elements) {
          imports.set(element.name.text, { from: node.moduleSpecifier.text, name: (element.propertyName ?? element.name).text });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { path, source, values, imports };
}

/** Every place in one file that asks for the accent fill on the outline look, as `file:line`. */
function findOffenders(path: string, read: Read): string[] {
  const modules = new Map<string, Module | null>();
  const load = (file: string): Module | null => {
    if (!modules.has(file)) {
      const text = read(file);
      modules.set(file, text === null ? null : parse(file, text));
    }
    return modules.get(file)!;
  };

  /** The file an import names, for this project's own two spellings: the alias and a relative path. */
  const importedFile = (from: string, specifier: string): Module | null => {
    if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null;
    const base = specifier.startsWith("@/") ? specifier.slice(2) : join(dirname(from), specifier);
    for (const candidate of [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
      const found = load(candidate);
      if (found) return found;
    }
    return null;
  };

  /** What an expression brings with it as classes, following every name to where it is written. */
  function lookOf(node: ts.Node, module: Module, seen: Set<string>): Look {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      return { outline: false, accent: ACCENT_FILL.test(node.text) };
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "buttonVariants") {
      const options = node.arguments[0];
      const inside = node.arguments.reduce<Look>((look, argument) => both(look, lookOf(argument, module, seen)), NOTHING);
      return both(inside, { outline: options !== undefined && asksForOutline(options), accent: false });
    }
    if (ts.isIdentifier(node)) {
      const key = `${module.path}#${node.text}`;
      if (seen.has(key)) return NOTHING;
      seen.add(key);
      const local = module.values.get(node.text);
      if (local) return local.reduce<Look>((look, value) => both(look, lookOf(value, module, seen)), NOTHING);
      const imported = module.imports.get(node.text);
      const other = imported ? importedFile(module.path, imported.from) : null;
      return other
        ? (other.values.get(imported!.name) ?? []).reduce<Look>((look, value) => both(look, lookOf(value, other, seen)), NOTHING)
        : NOTHING;
    }
    // A property's own name (`COPY.primary`) is not a variable of this file.
    if (ts.isPropertyAccessExpression(node)) return lookOf(node.expression, module, seen);
    let look = NOTHING;
    ts.forEachChild(node, (child) => {
      look = both(look, lookOf(child, module, seen));
    });
    return look;
  }

  /** Whether a `buttonVariants` argument can ask for the outline look. */
  function asksForOutline(options: ts.Node): boolean {
    if (ts.isPropertyAssignment(options) && options.name.getText() === "variant") return namesOutline(options.initializer);
    return ts.forEachChild(options, (child) => asksForOutline(child) || undefined) ?? false;
  }

  /** Whether the word `outline` can come out of this value: typed, or one side of a condition. */
  function namesOutline(value: ts.Node): boolean {
    if (ts.isStringLiteralLike(value)) return value.text === "outline";
    return ts.forEachChild(value, (child) => namesOutline(child) || undefined) ?? false;
  }

  /** An element's own look, with the look of the element it is told to draw itself as (`render={<Button … />}`). */
  function elementLook(element: ts.JsxOpeningLikeElement, module: Module): Look {
    let variant: ts.Node | undefined;
    let look = NOTHING;
    for (const attribute of element.attributes.properties) {
      if (!ts.isJsxAttribute(attribute) || !attribute.initializer) continue;
      const name = attribute.name.getText();
      if (name === "variant") variant = attribute.initializer;
      if (name === "className") look = both(look, lookOf(attribute.initializer, module, new Set()));
      if (name === "render" && ts.isJsxExpression(attribute.initializer)) {
        const drawn = attribute.initializer.expression;
        if (drawn && ts.isJsxSelfClosingElement(drawn)) look = both(look, elementLook(drawn, module));
        else if (drawn && ts.isJsxElement(drawn)) look = both(look, elementLook(drawn.openingElement, module));
      }
    }
    const outline = variant ? namesOutline(variant) : OUTLINE_BY_DEFAULT.has(element.tagName.getText());
    return both(look, { outline, accent: false });
  }

  const root = load(path);
  if (!root) throw new Error(`${path} could not be read`);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    let look = NOTHING;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) look = elementLook(node, root);
    // A `cn(...)` or `buttonVariants(...)` that puts the two together, wherever it is kept or handed on.
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ["cn", "buttonVariants"].includes(node.expression.text)) {
      look = lookOf(node, root, new Set());
    }
    if (look.outline && look.accent) {
      found.push(`${path}:${root.source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(root.source);
  return [...new Set(found)];
}

const readRepo: Read = (path) => {
  try {
    return readFileSync(join(REPO_ROOT, path), "utf8");
  } catch {
    return null;
  }
};

/** Every non-test `.tsx` under `app/` and `components/`, as repository-relative paths. */
function screenFiles(): string[] {
  return ["app", "components"].flatMap((folder) =>
    readdirSync(join(REPO_ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
      .map((file) => `${folder}/${file}`),
  );
}

describe("no button asks for the accent fill on the outline look", () => {
  it("holds across every page and component", () => {
    const files = screenFiles();
    expect(files.length, "the scan found the app's screens").toBeGreaterThan(100);
    expect(files).toContain("components/setup/brd-fit-dialog.tsx");
    expect(files).toContain("components/shop/shop-preview-dialog.tsx");
    expect(files.flatMap((file) => findOffenders(file, readRepo))).toEqual([]);
  });
});

/** Scans one invented screen, beside whatever invented files it imports. */
function scan(screen: string, others: Record<string, string> = {}): string[] {
  const files: Record<string, string> = { "components/invented/screen.tsx": screen, ...others };
  return findOffenders("components/invented/screen.tsx", (path) => files[path] ?? null);
}
const AT = (line: number) => `components/invented/screen.tsx:${line}`;

describe("the scan itself, on invented screens", () => {
  it("finds an accent fill typed in place", () => {
    expect(scan('export const A = () => (\n  <Button variant="outline" className="bg-surf-accent text-surf-on-accent">Go</Button>\n);')).toEqual([
      AT(2),
    ]);
  });

  it("finds one reached through a constant of the same file, inside cn", () => {
    const found = scan(
      'const MAIN = "border-surf-on-accent bg-surf-accent";\nexport const A = () => (\n  <Button variant="outline" className={cn("w-full", MAIN)}>Go</Button>\n);',
    );
    expect(found).toContain(AT(3));
  });

  it("finds one reached through an imported constant, by the alias or a relative path", () => {
    const shared = 'export const MAIN = "bg-surf-accent hover:bg-surf-accent/85";';
    for (const [from, file] of [
      ["@/components/other/classes", "components/other/classes.ts"],
      ["./classes", "components/invented/classes.tsx"],
    ]) {
      const found = scan(`import { MAIN } from "${from}";\nexport const A = () => <Button variant="outline" className={MAIN} />;`, {
        [file]: shared,
      });
      expect(found, from).toEqual([AT(2)]);
    }
  });

  it("finds one on a buttonVariants that asks for the outline look, in place or kept in a constant", () => {
    expect(scan('export const A = () => <a className={cn(buttonVariants({ variant: "outline" }), "bg-primary")}>Go</a>;')).toEqual([AT(1)]);
    expect(scan('export const X = buttonVariants({ variant: "outline", className: "bg-surf-accent" });')).toEqual([AT(1)]);
    const kept = scan(
      'const LINK = cn(buttonVariants({ variant: "outline" }), "w-full");\nexport const A = () => <a className={cn(LINK, "bg-surf-accent")}>Go</a>;',
    );
    expect(kept).toContain(AT(2));
  });

  it("finds one where the outline look is only sometimes taken, or the fill only in a state", () => {
    expect(scan('export const A = () => <Button variant={on ? "default" : "outline"} className="bg-surf-accent" />;')).toEqual([AT(1)]);
    expect(scan('export const A = () => <Button variant="outline" className={cn(on && "bg-surf-accent")} />;')).toContain(AT(1));
    expect(scan('export const A = () => <Button variant="outline" className="hover:bg-surf-accent" />;')).toEqual([AT(1)]);
  });

  it("finds one split between a wrapper and the button it draws, and on an element that is outline by default", () => {
    expect(scan('export const A = () => <DialogClose render={<Button variant="outline" />} className="bg-surf-accent" />;')).toEqual([AT(1)]);
    expect(scan('export const A = () => <DialogClose render={<Button variant="outline" className="bg-surf-accent" />} />;')).toEqual([AT(1)]);
    expect(scan('export const A = () => <AlertDialogCancel className="bg-surf-accent">Keep</AlertDialogCancel>;')).toEqual([AT(1)]);
  });

  it("passes an outline Cancel standing beside an accent button, as in Remove Blank", () => {
    const pair = [
      'const MAIN = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";',
      "export const A = () => (",
      "  <div>",
      '    <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>',
      "    <Button className={cn(MAIN)}>Remove</Button>",
      "  </div>",
      ");",
    ].join("\n");
    expect(scan(pair)).toEqual([]);
  });

  it("passes other colours that only start the same, and accent ink or an edge on an outline button", () => {
    expect(scan('export const A = () => <Button variant="outline" className="bg-surf-accent-ink text-surf-accent border-surf-accent" />;')).toEqual(
      [],
    );
    expect(scan('export const A = () => <Button variant="ghost" className="bg-surf-accent" />;')).toEqual([]);
  });
});
