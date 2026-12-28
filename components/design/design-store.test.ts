import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the design store (the lib/db/ownership.test.ts idiom: read the real
 * source file, strip comments, assert it keeps a rule). The store's field lists are written out
 * by hand in four places (RESEARCH Pitfall 7) — a new field missing from any one of them silently
 * drops out of undo, autosave, a preset reset or a reopen — and the side profile has to be the ONE
 * thing RAILS and VOLUME read (Pattern 5). These fail loudly if a later edit breaks either.
 */

/** Strips `//` line comments and `/* *\/` block comments, same helper as lib/db/ownership.test.ts. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const SOURCE = stripComments(readFileSync(new URL("./design-store.tsx", import.meta.url), "utf8"));

/** The text from `start` to the brace/bracket/paren that closes the first opener at or after it. */
function balancedFrom(source: string, start: number): string {
  const open = source.slice(start).search(/[({[]/);
  if (open < 0) throw new Error("no opening bracket");
  let depth = 0;
  for (let i = start + open; i < source.length; i++) {
    const ch = source[i];
    if (ch === "(" || ch === "{" || ch === "[") depth++;
    else if (ch === ")" || ch === "}" || ch === "]") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error("unbalanced source");
}

/** A `useMemo(() => ({ … }), [ … ])` assigned to `const NAME`: its object and its dependency array. */
function memo(name: string): { object: string; deps: string } {
  const start = SOURCE.search(new RegExp(`const ${name}\\b[^=]*=\\s*useMemo\\(`));
  expect(start, `${name}'s useMemo not found`).toBeGreaterThanOrEqual(0);
  const call = balancedFrom(SOURCE, SOURCE.indexOf("useMemo(", start));
  const depsStart = call.lastIndexOf("[");
  return { object: call.slice(0, depsStart), deps: call.slice(depsStart) };
}

/** The whole body of `const NAME = (…) => …;` inside the provider — up to the next statement at the
 * provider's own two-space indent. */
function handler(name: string): string {
  const start = SOURCE.search(new RegExp(`\\n  const ${name} = `));
  expect(start, `${name} not found`).toBeGreaterThanOrEqual(0);
  const rest = SOURCE.slice(start + 1);
  const next = rest.slice(1).search(/\n  (?:const |function |useEffect|return )/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

/** Every design-mutating handler the provider defines (anything that calls setState). */
function allHandlers(): { name: string; body: string }[] {
  const names = [...SOURCE.matchAll(/\n  const ([A-Za-z0-9_]+) = \(/g)].map((m) => m[1]);
  return names.map((name) => ({ name, body: handler(name) })).filter(({ body }) => body.includes("setState("));
}

describe("design-store.tsx — the blank rides in every hand-written field list (Pitfall 7)", () => {
  it("historySnapshot carries `blank` in its object and its dependency array, so undo brings a pick back", () => {
    const { object, deps } = memo("historySnapshot");
    expect(object).toMatch(/\bblank:\s*state\.blank\b/);
    expect(deps).toMatch(/\bstate\.blank\b/);
  });

  it("designSnapshotFields carries `blank` in its object and its dependency array, so autosave writes it", () => {
    const { object, deps } = memo("designSnapshotFields");
    expect(object).toMatch(/\bblank:\s*state\.blank\b/);
    expect(deps).toMatch(/\bstate\.blank\b/);
  });

  it("applyModel restores the saved blank, and applyPreset rebuilds the board from the preset's one mapping (its blank included)", () => {
    expect(handler("applyModel")).toMatch(/\bblank:\s*snapshot\.blank\b/);
    // D-03: a preset opens in its blank — the whole board comes from presetDesignFields, spread over
    // DEFAULT_DESIGN_STATE so every field a preset does not set (new ones included) resets safely.
    expect(handler("applyPreset")).toMatch(/\.\.\.DEFAULT_DESIGN_STATE,\s*\.\.\.presetDesignFields\(preset\)/);
  });

  it("DEFAULT_DESIGN_STATE starts with no blank and still carries the defaults presetSummary assumes", () => {
    const block = SOURCE.match(/const DEFAULT_DESIGN_STATE:\s*DesignState\s*=\s*\{[\s\S]*?\n\};/);
    expect(block, "DEFAULT_DESIGN_STATE block not found").not.toBeNull();
    expect(block![0]).toMatch(/\bblank:\s*null\b/);
    expect(block![0]).toMatch(/railsImportFoilThickness:\s*true/);
    expect(block![0]).toMatch(/volume:\s*DEFAULT_VOLUME_SPEC/);
  });
});

describe("design-store.tsx — BOTTOM's two edits (Phase 17, 17-08)", () => {
  it("historySnapshot carries the bottom, so Undo and Redo take a cut pick or a cut slider back", () => {
    const { object, deps } = memo("historySnapshot");
    expect(object).toMatch(/\bbottom:\s*state\.bottom\b/);
    expect(deps).toMatch(/\bstate\.bottom\b/);
  });

  it("a Cut pick is one undo step through pickCut, so D-42's re-seat rides in the same step", () => {
    const body = handler("pickBottomCut");
    expect(body).toMatch(/noteEdit\(null\)/);
    expect(body).toMatch(/bottom:\s*pickCut\(prev\.bottom,\s*section,\s*name,\s*bottomBoard\)/);
    expect(body.match(/setState\(/g)).toHaveLength(1);
  });

  it("a cut slider keeps Start ≥ Deepest ≥ End in the same step, under one key per field dragged", () => {
    const body = handler("updateBottomCut");
    expect(body).toMatch(/noteEdit\(`bottom:\$\{section\}:\$\{patchKey\(patch\)\}`\)/);
    expect(body).toMatch(/keepStationsInOrder\(section,/);
    expect(body.match(/setState\(/g)).toHaveLength(1);
  });

  it("17-09: the tick box and the three channel menus are one undo step each; the count goes through switchChannelCount", () => {
    for (const name of ["setBottomClosesToPoint", "setChannelCount", "setChannelRun", "setChannelLongest"]) {
      expect(handler(name), name).toMatch(/noteEdit\(null\)/);
    }
    expect(handler("setChannelCount")).toMatch(/switchChannelCount\(channels,\s*count,\s*bottomBoard\)/);
  });

  it("D-44: a Run pick goes through switchChannelRun (so the angle goes back to that run's own), Reset is one undo step, and the Angle slider is a channels slider", () => {
    expect(handler("setChannelRun")).toMatch(/setChannels\(\(channels\)\s*=>\s*switchChannelRun\(channels,\s*run\)\)/);
    const reset = handler("resetChannelAngle");
    expect(reset).toMatch(/lockedRef\.current/);
    expect(reset).toMatch(/noteEdit\(null\)/);
    expect(reset).toMatch(/setChannels\(\(channels\)\s*=>\s*\(\{\s*\.\.\.channels,\s*angle:\s*null\s*\}\)\)/);
    // The slider has no handler of its own: it hands `{ angle }` to updateChannels, whose undo key is the field's name,
    // so one slow drag is one step and never joins a drag of another channels slider.
    expect(SOURCE).not.toMatch(/const setChannelAngle\b/);
    expect(handler("updateChannels")).toMatch(/patchKey\(patch\)/);
    expect(SOURCE).toMatch(/\n\s+resetChannelAngle,\n/);
  });

  it("17-09: a channels slider keeps Start ≥ Deepest ≥ End in the same step, under one key per field dragged", () => {
    const body = handler("updateChannels");
    expect(body).toMatch(/noteEdit\(`bottom:channels:\$\{patchKey\(patch\)\}`\)/);
    expect(body).toMatch(/keepChannelStationsInOrder\(patched,\s*changed,\s*bottomBoard\)/);
  });
});

describe("design-store.tsx — the bottom is saved with the board, and only once it is cut (Phase 17, 17-12, D-24)", () => {
  it("a save carries the bottom only when it is not the opening one, so an untouched board saves key for key as before", () => {
    const { object, deps } = memo("designSnapshotFields");
    expect(object).toMatch(/\.\.\.\(isDefaultBottom\(state\.bottom\)\s*\?\s*\{\}\s*:\s*\{\s*bottom:\s*state\.bottom\s*\}\)/);
    expect(object, "never the bottom written outright").not.toMatch(/^\s*bottom:\s*state\.bottom\b/m);
    expect(deps).toMatch(/\bstate\.bottom\b/);
  });

  it("a saved board opens with its own bottom, or flat when it was saved without one", () => {
    expect(handler("applyModel")).toMatch(/\bbottom:\s*snapshot\.bottom\s*\?\?\s*DEFAULT_BOTTOM\b/);
  });

  it("a board file is spread over the defaults, so a file without a bottom opens flat and one with a bottom keeps it", () => {
    expect(handler("applyBoardFile")).toMatch(/\{\s*\.\.\.DEFAULT_DESIGN_STATE,\s*\.\.\.snapshot,/);
    expect(SOURCE).toMatch(/\n  bottom:\s*DEFAULT_BOTTOM,/);
  });
});

describe("design-store.tsx — one side profile feeds RAILS and VOLUME (Pattern 5)", () => {
  it("the blank is prepared once per blank copy and rocker, inside a useMemo, through the one helper (R14, quick 261016-mkb)", () => {
    const { object, deps } = memo("preparedBlank");
    expect(object).toContain("prepareBoardBlank(");
    expect(object).not.toMatch(/\bprepareBlank\(/);
    expect(object).toMatch(/rocker:\s*blankRocker\b/);
    expect(deps).toMatch(/\bblankCopy\b/);
    expect(deps).toMatch(/\bblankRocker\b/);
    expect(SOURCE).toMatch(/const blankRocker = state\.blank\?\.rocker;/);
  });

  it("the side profile is built once, with buildBoardProfile, inside a useMemo", () => {
    const start = SOURCE.search(/const sideProfile\b[^=]*=\s*useMemo\(/);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(balancedFrom(SOURCE, SOURCE.indexOf("useMemo(", start))).toContain("buildBoardProfile(");
  });

  it("effectiveRails reads the side profile's foil, never the stored foil directly", () => {
    const { object } = memo("effectiveRails");
    expect(object).toMatch(/deriveEffectiveRails\(\s*state\.rails,\s*sideProfile\.effectiveFoil\b/);
  });

  // Since Phase 16 (D-05) the store builds its litres input through `designCrossSectionInput`, the helper
  // `summarizeDesign` uses, handing it the whole side profile; that helper reads the profile's own
  // thickness curve and foil (its own source is checked below), so the rule still holds in one place.
  // Phase 17 (D-05, the checker's W1): the input is one memo, `crossSectionInput`, carrying the store's one bottom;
  // the litres integrate it and `bottomSections` builds the same sections from it.
  it("the cross-section volume integrates the side profile's own thickness curve", () => {
    expect(memo("crossSectionVolume").object).toMatch(/computeCrossSectionVolume\(\s*crossSectionInput\s*\)/);
    expect(memo("bottomSections").object).toMatch(/boardSections\(\s*crossSectionInput\s*\)/);
    const { object, deps } = memo("crossSectionInput");
    expect(object).toMatch(
      /designCrossSectionInput\(\s*outlineGeometry,\s*sideProfile,\s*effectiveRails,\s*state\.outline\.length,\s*\{\s*bottom:\s*state\.bottom,\s*board:\s*bottomBoard,?\s*\}\s*\)/,
    );
    expect(deps).toMatch(/\bstate\.bottom\b/);
    expect(deps).toMatch(/\bbottomBoard\b/);
    const designSource = stripComments(readFileSync(new URL("../../lib/geometry/design.ts", import.meta.url), "utf8"));
    const helperStart = designSource.indexOf("export function designCrossSectionInput");
    expect(helperStart).toBeGreaterThanOrEqual(0);
    const helper = balancedFrom(designSource, designSource.indexOf("return {", helperStart));
    expect(helper).toMatch(/thicknessAt:\s*profile\.thicknessAt\b/);
    expect(helper).toMatch(/foil:\s*profile\.effectiveFoil\b/);
  });

  // The code review's WR-03 (2026-11-10): a section drawn on BOTTOM or printed on the Bottom Contours sheet ends
  // its foam where the litres end it. The store hands out the litres' own section at any one station, built by the
  // pure helper from the one input the litres integrate, and both drawings pass it on as the drawing's `seam` —
  // neither builds a section of its own (the checker's W1).
  it("a drawn section's knife edge comes from the litres' own input, on the screen and on the printed sheet", () => {
    const { object, deps } = memo("bottomSectionAt");
    expect(object).toMatch(/\(station: Mm\)\s*=>\s*builtSectionAt\(\s*crossSectionInput,\s*station\s*\)/);
    expect(deps).toMatch(/^\[\s*crossSectionInput\s*\]/);
    // The screen's section takes the seam from the store in a memo; the printed page's drawing (the order form's PDF pages,
    // quick 261202-v6c) takes it from the very same function handed in as `bottomSectionAt`. Both pass it on as `seam`.
    const screen = "../bottom/bottom-section.tsx";
    const printed = "../print-sheets/drawings/bottom-section.ts";
    for (const [file, seamPattern] of [
      [screen, /const seam = useMemo\(\s*\(\)\s*=>[^;]*\bbottomSectionAt\(/],
      [printed, /const seam = input\.bottomSectionAt\(/],
    ] as const) {
      const source = stripComments(readFileSync(new URL(file, import.meta.url), "utf8"));
      expect(source, file).toMatch(seamPattern);
      const calls = [...source.matchAll(/\bbottomSection\(/g)].map((m) => balancedFrom(source, m.index));
      expect(calls.length, file).toBeGreaterThan(0);
      for (const call of calls) expect(call, file).toMatch(/\{\s*live(?::\s*null)?,\s*seam\s*\}\s*\)$/);
      expect(source, file).not.toMatch(/\bboardSections\(|\bbuiltSectionAt\(/);
    }
  });
});

describe("design-store.tsx — nothing but the shaper's own pick or removal changes the blank (R6, store half)", () => {
  const MAY_ASSIGN_BLANK = new Set([
    "pickBlank",
    "removeBlank",
    "setPlacement",
    "setDeckSkin",
    "setTipStyle",
    "setFineTuneSurface",
    "setFineTune",
    "resetFineTune",
    "setThinningStart",
    "setThinningStartAutomatic",
    "setBlankRocker",
    "applyCustomRocker",
    "applyPreset",
    "applyModel",
  ]);

  it("the blank moves each write the blank", () => {
    for (const name of [
      "pickBlank",
      "removeBlank",
      "setPlacement",
      "setDeckSkin",
      "setTipStyle",
      "setFineTuneSurface",
      "setFineTune",
      "resetFineTune",
      "setThinningStart",
      "setThinningStartAutomatic",
      "applyCustomRocker",
    ]) {
      expect(handler(name), name).toMatch(/\bblank:/);
    }
  });

  it("setBlankRocker starts with the lock check, writes one undo step and never an empty one (quick 261016-mkb)", () => {
    // The rule lives once, in applyCustomRocker; setBlankRocker is that move with no Natural copy.
    expect(handler("setBlankRocker")).toMatch(
      /const setBlankRocker = \(spec: BlankRockerSpec \| undefined\) => applyCustomRocker\(spec\);/,
    );
    const body = handler("applyCustomRocker");
    const afterArrow = body.slice(body.indexOf("=>") + 2).replace(/^\s*\{\s*/, "");
    expect(afterArrow).toMatch(/^if \(lockedRef\.current\) return;/);
    expect(body).toMatch(/if \(!swapTo && sameRockerSpec\(next,\s*state\.blank\.rocker\)\)\s*return;/);
    expect(body).toContain("noteEdit(null)");
    expect(body).toMatch(/const base = naturalCopy \?\? state\.blank\.copy;/);
    expect(body).toMatch(/normalizeSpec\(spec,\s*base\.lengthMm\)/);
    expect(body).toMatch(/delete blank\.rocker/);
  });

  it("applyCustomRocker swaps a plug board to its Natural copy and sets the bend in ONE setState — one undo step (Phase 22 D-10)", () => {
    const body = handler("applyCustomRocker");
    expect(body).toMatch(
      /const applyCustomRocker = \(spec: BlankRockerSpec \| undefined, naturalCopy\?: BlankRecord\) =>/,
    );
    // Swaps only when a Natural copy is given and it is not already the board's copy.
    expect(body).toMatch(
      /const swapTo = naturalCopy !== undefined && naturalCopy !== state\.blank\.copy \? naturalCopy : undefined;/,
    );
    // One noteEdit and one setState: the copy and the bend land together.
    expect(body.match(/noteEdit\(/g)).toHaveLength(1);
    expect(body.match(/setState\(/g)).toHaveLength(1);
    const update = balancedFrom(body, body.indexOf("setState("));
    expect(update).toMatch(/if \(swapTo\) blank\.copy = swapTo;/);
    expect(update).toMatch(/blank\.rocker = next/);
    expect(update).toMatch(/boardStarted:\s*true,\s*dirty:\s*true/);
    // The copy is the given Natural entry, whole — no plug name, no catalogue rockers added back.
    expect(body).not.toMatch(/rockerName/);
    expect(body).not.toMatch(/\brockers\b/);
  });

  it("applyCustomRocker and setBlankRocker are on the store's context", () => {
    expect(SOURCE).toMatch(/applyCustomRocker: \(spec: BlankRockerSpec \| undefined, naturalCopy\?: BlankRecord\) => void;/);
    expect(SOURCE).toMatch(/\n    setBlankRocker,\n    applyCustomRocker,\n/);
  });

  it("toggleImportDesignedBoard is VOLUME's one box: lock check, one undo step, both flags together (quick 261017-vdh)", () => {
    const body = handler("toggleImportDesignedBoard");
    const afterArrow = body.slice(body.indexOf("=>") + 2).replace(/^\s*\{\s*/, "");
    expect(afterArrow).toMatch(/^if \(lockedRef\.current\) return;/);
    expect(body).toContain("noteEdit(null)");
    expect(body).toMatch(/importTemplateDimensions:\s*true,\s*importRailThickness:\s*true/);
    expect(body).toMatch(/importTemplateDimensions:\s*false,\s*importRailThickness:\s*false/);
    expect(body).toMatch(/length:\s*effectiveVolume\.length/);
    expect(body).toMatch(/width:\s*effectiveVolume\.width/);
    expect(body).toMatch(/centerThickness:\s*effectiveVolume\.centerThickness/);
    expect(SOURCE).not.toContain("toggleImportTemplateDimensions");
    expect(SOURCE).not.toContain("toggleImportRailThickness");
  });

  it("pickBlank takes the rocker only from its own argument — a plain pick writes none (D-10)", () => {
    const body = handler("pickBlank");
    expect(body).toMatch(/const pickBlank = \(record: BlankRecord, placement: Mm, rocker\?: BlankRockerSpec\)/);
    expect(body).toMatch(/normalizeSpec\(rocker,\s*record\.lengthMm\)/);
    expect(body).toMatch(/\{\s*rocker:\s*ordered\s*\}/);
    expect(body).not.toMatch(/prev\.blank\??\.rocker/);
    expect(body).not.toMatch(/\.\.\.prev\.blank\b/);
  });

  it("pickBlank stores the record less its other plug rockers, so a board never carries them (Phase 22 review WR-01)", () => {
    const body = handler("pickBlank");
    // The stored copy is entry 0 of the record — `entryRecord` drops `rockers` key for key (its own
    // behaviour is proven in lib/geometry/blank-rockers.test.ts) — never the record itself.
    expect(body).toMatch(/const copy = entryRecord\(record,\s*0\);/);
    expect(body).toMatch(/blank:\s*\{\s*copy,/);
    expect(body).not.toMatch(/copy:\s*record\b/);
  });

  it("no other state-setting handler assigns `blank:` — not the foil, outline, rocker, rails, fins, volume or a setting", () => {
    const handlers = allHandlers();
    // The lookup itself must find the ordinary mutators, or this test would pass vacuously.
    for (const name of ["updateFoil", "updateOutline", "updateRocker", "updateRailSection", "updateFins", "updateVolume"]) {
      expect(handlers.map((h) => h.name), name).toContain(name);
    }
    for (const { name, body } of handlers) {
      if (MAY_ASSIGN_BLANK.has(name)) continue;
      expect(body, `${name} assigns the blank`).not.toMatch(/\bblank:/);
    }
  });

  it("Remove This Blank seeds the hand-set rocker and foil through the tested handSetFromProfile (WR-01)", () => {
    // The five-station guarantee itself is proven in lib/geometry/board-profile.test.ts; this pins
    // that the store's move delegates to that pure function rather than copying stations inline.
    const body = handler("removeBlank");
    expect(body).toMatch(/handSetFromProfile\(\s*profileNow,\s*prev\.foil\s*\)/);
    expect(body).toMatch(/rocker:\s*handSet\.rocker/);
    expect(body).toMatch(/foil:\s*handSet\.foil/);
  });

  it("undo and redo restore the blank only through the history snapshot, never by name", () => {
    for (const name of ["undoEdit", "redoEdit"]) {
      const body = handler(name);
      expect(body).toContain("...result.restored");
      expect(body).not.toMatch(/\bblank:/);
    }
  });

});

describe("design-store.tsx — the board's cut rides on its blank (Phase 12, D-01, D-04, D-13)", () => {
  it("reads the live Deck Skin and Tip Style from Fit & Tip Defaults into liveCutRef, kept current like the tips", () => {
    expect(SOURCE).toMatch(/const liveDeckSkin = fitDefaults\.deckSkin;/);
    expect(SOURCE).toMatch(/const liveTipStyle = fitDefaults\.tipStyle;/);
    expect(SOURCE).toMatch(/liveCutRef\.current = \{ deckSkin: liveDeckSkin, tipStyle: liveTipStyle \}/);
  });

  it("a first pick bakes in the live cut; a switch keeps the board's own", () => {
    const body = handler("pickBlank");
    expect(body).toMatch(/deckSkin:\s*prev\.blank\?\.deckSkin\s*\?\?\s*liveCutRef\.current\.deckSkin/);
    expect(body).toMatch(/tipStyle:\s*prev\.blank\?\.tipStyle\s*\?\?\s*liveCutRef\.current\.tipStyle/);
    expect(body).toMatch(/fineTuneSurface:\s*prev\.blank\?\.fineTuneSurface\s*\?\?\s*DEFAULT_BLANK_CUT\.fineTuneSurface/);
  });

  it("setDeckSkin is a slider: a no-op with no blank, one coalescing key, writes only the skin", () => {
    const body = handler("setDeckSkin");
    expect(body.indexOf("if (!state.blank) return;")).toBeGreaterThanOrEqual(0);
    expect(body.indexOf("if (!state.blank) return;")).toBeLessThan(body.indexOf("noteEdit("));
    expect(body).toContain('noteEdit("blank:deckSkin")');
    expect(body).toMatch(/blank:\s*\{\s*\.\.\.prev\.blank,\s*deckSkin\s*\}/);
  });

  it("the side profile is built with the blank's own cut", () => {
    const start = SOURCE.search(/const sideProfile\b[^=]*=\s*useMemo\(/);
    const body = balancedFrom(SOURCE, SOURCE.indexOf("useMemo(", start));
    expect(body).toMatch(/deckSkin:\s*state\.blank\.deckSkin/);
    expect(body).toMatch(/tipStyle:\s*state\.blank\.tipStyle/);
    expect(body).toMatch(/fineTuneSurface:\s*state\.blank\.fineTuneSurface/);
  });

  it("setDeckSkin is on the context value, beside the other blank moves", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(balancedFrom(SOURCE, start + "const value: DesignContextValue =".length)).toMatch(/\n\s+setDeckSkin,/);
  });

  it("setTipStyle is a discrete choice: a no-op with no blank or on the style already on, one undo step per tap, writes only the style", () => {
    const body = handler("setTipStyle");
    const guard = body.indexOf("if (!state.blank || sideProfile.blank?.cut.tipStyle === tipStyle) return;");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(body.indexOf("noteEdit("));
    expect(body).toContain("noteEdit(null)");
    expect(body).toMatch(/blank:\s*\{\s*\.\.\.prev\.blank,\s*tipStyle\s*\}/);
  });

  it("setTipStyle is on the context value", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    expect(balancedFrom(SOURCE, start + "const value: DesignContextValue =".length)).toMatch(/\n\s+setTipStyle,/);
  });

  it("setFineTuneSurface is a discrete choice: a no-op with no blank or on the surface already on, one undo step per tap, writes only the surface", () => {
    const body = handler("setFineTuneSurface");
    const guard = body.indexOf("if (!state.blank || sideProfile.blank?.cut.fineTuneSurface === surface) return;");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(body.indexOf("noteEdit("));
    expect(body).toContain("noteEdit(null)");
    expect(body).toMatch(/blank:\s*\{\s*\.\.\.prev\.blank,\s*fineTuneSurface:\s*surface\s*\}/);
    // It moves no tweak and no other part of the cut: the geometry decides what the surface moves.
    expect(body).not.toMatch(/Offset|deckSkin|tipStyle:/);
  });

  it("setFineTuneSurface is on the context value", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    expect(balancedFrom(SOURCE, start + "const value: DesignContextValue =".length)).toMatch(/\n\s+setFineTuneSurface,/);
  });
});

describe("design-store.tsx — each tip's Thinning Start rides on the blank (Phase 14 D-02, D-11, D-24)", () => {
  /** The context value object, so a move can be proven to reach the screens. */
  function contextValue(): string {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    expect(start).toBeGreaterThanOrEqual(0);
    return balancedFrom(SOURCE, start + "const value: DesignContextValue =".length);
  }

  it("the side profile is built with the board's own starts, through thinningStartsOf (Pitfall 5)", () => {
    const start = SOURCE.search(/const sideProfile\b[^=]*=\s*useMemo\(/);
    const body = balancedFrom(SOURCE, SOURCE.indexOf("useMemo(", start));
    expect(body).toMatch(/\.\.\.thinningStartsOf\(\s*state\.blank\s*\)/);
  });

  it("setThinningStart is a slider: a no-op with no blank, one coalescing key per tip", () => {
    const body = handler("setThinningStart");
    const guard = body.indexOf("if (!state.blank) return;");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(body.indexOf("noteEdit("));
    expect(body).toContain("noteEdit(`blank:thinningStart:${end}`)");
    expect(body).toMatch(/blank:\s*\{\s*\.\.\.prev\.blank,\s*\[key\]:\s*start\s*\}/);
  });

  it("setThinningStartAutomatic removes the stored key: a no-op on Automatic, one undo step, never stores an empty value", () => {
    const body = handler("setThinningStartAutomatic");
    const guard = body.indexOf("if (!state.blank || state.blank[key] === undefined) return;");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(body.indexOf("noteEdit("));
    expect(body).toContain("noteEdit(null)");
    expect(body).toMatch(/delete blank\[key\]/);
    expect(body).not.toContain(": undefined");
  });

  it("a switch of blanks keeps a hand-set start; a first pick has none", () => {
    expect(handler("pickBlank")).toMatch(/\.\.\.thinningStartsOf\(\s*prev\.blank\s*\)/);
  });

  it("↺ Reset Fine-Tune leaves both starts alone (D-06)", () => {
    expect(handler("resetFineTune")).not.toMatch(/ThinningStart/);
  });

  it("both moves are on the context value", () => {
    const value = contextValue();
    expect(value).toMatch(/\n\s+setThinningStart,/);
    expect(value).toMatch(/\n\s+setThinningStartAutomatic,/);
  });

  it("no store move is named like a hook (the hooks lint rule would read it as one)", () => {
    const names = [...SOURCE.matchAll(/\n  const ([A-Za-z0-9_]+) = \(/g)].map((m) => m[1]);
    expect(names).toContain("setThinningStartAutomatic");
    for (const name of names) {
      expect(name).not.toMatch(/^use(?:Automatic|Thinning)/);
    }
  });
});

describe("design-store.tsx — an untouched new board follows the live tip defaults, until its first edit (D-19)", () => {
  /** Every handler that edits the board — the first of any of them bakes the tips in. */
  const STARTS_THE_BOARD = [
    "updateOutline",
    "updateRocker",
    "updateFoil",
    "updateRailSection",
    "toggleTailHardEdge",
    "updateFins",
    "updateVolume",
    "setFinsImportTemplate",
    "toggleRailsImportFoilThickness",
    "setBoardName",
    "setFinSystem",
    "pickBlank",
    "setPlacement",
    "setDeckSkin",
    "setTipStyle",
    "setFineTuneSurface",
    "setFineTune",
    "resetFineTune",
    "setThinningStart",
    "setThinningStartAutomatic",
    "applyCustomRocker",
    "removeBlank",
    "toggleImportDesignedBoard",
    "markSaved",
  ];

  it("reads the gear menu's tip defaults through useFitDefaults", () => {
    expect(SOURCE).toMatch(/import \{ useFitDefaults \} from "@\/components\/fit-defaults-provider"/);
    expect(SOURCE).toMatch(/=\s*useFitDefaults\(\)/);
  });

  it("the foil every consumer reads is the stored foil once started, else the stored foil with the live tips", () => {
    const { object, deps } = memo("foil");
    expect(object).toMatch(/state\.boardStarted\s*\?\s*state\.foil\s*:/);
    expect(object).toMatch(/noseTip:\s*liveNoseTip/);
    expect(object).toMatch(/tailTip:\s*liveTailTip/);
    expect(deps).toMatch(/state\.boardStarted/);
    expect(deps).toMatch(/liveNoseTip/);
    expect(deps).toMatch(/liveTailTip/);
  });

  it("the undo snapshot, the save snapshot and the side profile read that foil, never state.foil", () => {
    for (const name of ["historySnapshot", "designSnapshotFields", "sideProfile"]) {
      const { object, deps } = memo(name);
      expect(object, name).not.toMatch(/state\.foil\b/);
      expect(deps, name).not.toMatch(/state\.foil\b/);
      expect(deps, name).toMatch(/\bfoil\b/);
    }
    expect(SOURCE).not.toMatch(/\n    foil: state\.foil,/);
  });

  it("every edit starts from startedFrom(…), so the first one bakes the live tips into the board's own", () => {
    for (const name of STARTS_THE_BOARD) {
      expect(handler(name), name).toContain("startedFrom(");
    }
  });

  it("no handler that sets state skips startedFrom except opening a preset or a saved board, the save bookkeeping and undo", () => {
    const exempt = new Set(["applyPreset", "applyModel", "applyBoardFile", "setModelId", "setOpenBoardLocked", "setOpenBoardShop", "unlinkDeletedBoard", "noteBoardRenamed", "noteRenamed", "flushAutosave", "performSave", "undoEdit", "redoEdit"]);
    for (const { name, body } of allHandlers()) {
      if (exempt.has(name)) continue;
      expect(body, `${name} edits the board without startedFrom`).toContain("startedFrom(");
    }
  });

  it("opening a preset, a saved board or a board file sets its own tips, so none calls startedFrom", () => {
    for (const name of ["applyPreset", "applyModel", "applyBoardFile"]) {
      expect(handler(name), name).not.toContain("startedFrom(");
    }
  });

  it("markSaved starts the board (a saved board never follows a live setting, D-09)", () => {
    expect(handler("markSaved")).toMatch(/boardStarted:\s*true/);
  });

  it("startedFrom only ever touches the two tips, and only on an unstarted board", () => {
    const start = SOURCE.indexOf("function startedFrom(");
    expect(start).toBeGreaterThanOrEqual(0);
    const body = balancedFrom(SOURCE, SOURCE.indexOf("{", start));
    expect(body).toMatch(/if \(prev\.boardStarted\) return prev;/);
    expect(body).toMatch(/foil:\s*\{\s*\.\.\.prev\.foil,\s*noseTip:\s*liveTips\.noseTip,\s*tailTip:\s*liveTips\.tailTip\s*\}/);
  });
});

describe("design-store.tsx — the board lock is the real guard (quick 261008-lsy)", () => {
  it("every handler that marks the board dirty, except applyPreset and applyBoardFile, starts with `if (lockedRef.current) return;`", () => {
    const editors = allHandlers().filter(({ body }) => /\bdirty:\s*true\b/.test(body));
    expect(editors.length).toBeGreaterThan(20);
    for (const { name, body } of editors) {
      // Both start a NEW board (a board file: quick 261103-k8o), leaving the locked one untouched.
      if (name === "applyPreset" || name === "applyBoardFile") continue;
      const afterArrow = body.slice(body.indexOf("=>") + 2);
      expect(afterArrow.replace(/^\s*\{\s*/, ""), `${name} does not start with the lock check`).toMatch(
        /^if \(lockedRef\.current\) return;/,
      );
    }
  });

  it("applyPreset starts a new board and so does not check the lock", () => {
    expect(handler("applyPreset")).not.toContain("if (lockedRef.current) return;");
    expect(handler("applyPreset")).toContain("lockedRef.current = false;");
  });

  it("performSave does nothing while locked", () => {
    expect(handler("performSave")).toMatch(/if \(lockedRef\.current\) return;/);
  });

  it("canUndo and canRedo are false while locked, so the Undo pair hides itself", () => {
    expect(SOURCE).toMatch(/canUndo:\s*!state\.locked\s*&&\s*canUndo\(history\)/);
    expect(SOURCE).toMatch(/canRedo:\s*!state\.locked\s*&&\s*canRedo\(history\)/);
  });

  it("the lock is in neither the saved fields nor the undo history", () => {
    expect(memo("designSnapshotFields").object).not.toMatch(/locked/);
    expect(memo("designSnapshotFields").deps).not.toMatch(/locked/);
    expect(memo("historySnapshot").object).not.toMatch(/locked/);
    expect(memo("historySnapshot").deps).not.toMatch(/locked/);
  });

  it("the bookkeeping handlers never mark the board dirty", () => {
    for (const name of ["setOpenBoardLocked", "setOpenBoardShop", "unlinkDeletedBoard", "noteBoardRenamed", "noteRenamed", "flushAutosave"]) {
      expect(handler(name), name).not.toMatch(/\bdirty:\s*true\b/);
    }
  });

  it("a save the server refuses as locked turns the editor's lock on and leaves the edit unsaved", () => {
    const body = handler("performSave");
    expect(body).toMatch(/result\.locked/);
    expect(body).toMatch(/lockedRef\.current = true/);
  });
});

describe("design-store.tsx — the open board's Shop state, beside its lock (quick 261213-fah, sketch 025)", () => {
  it("the Shop state is in neither the saved fields nor the undo history", () => {
    expect(memo("designSnapshotFields").object).not.toMatch(/\bshop\b/);
    expect(memo("designSnapshotFields").deps).not.toMatch(/\bshop\b/);
    expect(memo("historySnapshot").object).not.toMatch(/\bshop\b/);
    expect(memo("historySnapshot").deps).not.toMatch(/\bshop\b/);
  });

  it("a new board has no Shop state: there is no saved board to have one (Phase 27, D-28)", () => {
    const start = SOURCE.indexOf("const DEFAULT_DESIGN_STATE: DesignState =");
    expect(start).toBeGreaterThanOrEqual(0);
    expect(balancedFrom(SOURCE, SOURCE.indexOf("{", start))).toMatch(/\bshop:\s*null,/);
  });

  it("setOpenBoardShop is bookkeeping: it writes only the Shop state, never marks the board dirty and never starts it", () => {
    const body = handler("setOpenBoardShop");
    expect(body).toMatch(/shop:\s*next/);
    expect(body).not.toMatch(/\bdirty:/);
    expect(body).not.toContain("startedFrom(");
    expect(body).not.toContain("noteEdit(");
  });

  it("applyModel writes the Shop state from its fourth argument", () => {
    const body = handler("applyModel");
    expect(body).toMatch(/const applyModel = \(id: string, snapshot: DesignSnapshotFields, locked: boolean, shop: RackShopState\)/);
    expect(body).toMatch(/\n\s+locked,\s*\n\s+shop,\s*\n/);
  });

  it("the Shop state and its setter are on the context value", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    const value = balancedFrom(SOURCE, start + "const value: DesignContextValue =".length);
    expect(value).toMatch(/\n\s+shop: state\.shop,/);
    expect(value).toMatch(/\n\s+setOpenBoardShop,/);
  });
});

describe("design-store.tsx — the open board's Shop state is kept, dropped and answered (quick 261213-fah)", () => {
  /** The whole `useEffect(…)` call that holds `token`. */
  function effectHolding(token: string): string {
    const at = SOURCE.indexOf(token);
    expect(at, `${token} not found`).toBeGreaterThanOrEqual(0);
    const start = SOURCE.lastIndexOf("useEffect(", at);
    return balancedFrom(SOURCE, start);
  }

  it("the browser's copy carries the Shop state and is written again when it changes", () => {
    const body = effectHolding("openBoardCopyJson(");
    expect(body).toMatch(/shop:\s*state\.shop/);
    expect(body.slice(body.lastIndexOf("["))).toContain("state.shop");
  });

  it("the read-back brings the Shop state back with the board", () => {
    expect(effectHolding("readOpenBoardCopy(")).toMatch(/shop:\s*copy\.shop/);
  });

  it("the owner rule's drop takes the Shop state away along with the row and the lock", () => {
    expect(effectHolding("reconcileOpenBoardOwner(")).toMatch(/modelId:\s*null,\s*locked:\s*false,\s*shop:\s*null\b/);
  });

  it("a board whose saved row goes (setModelId(null)) has no Shop state", () => {
    expect(handler("setModelId")).toMatch(/shop:\s*next === null \? null : prev\.shop/);
  });

  it("the first save takes the server's answer: saveForFirstTime hands result.isPublic to markSaved, which writes shop", () => {
    // An answer with no word of it is not known, never private.
    expect(handler("saveForFirstTime")).toMatch(
      /const shop = result\.isPublic === undefined \? null : result\.isPublic \? "public" : "private";/,
    );
    expect(handler("saveForFirstTime")).toMatch(/markSaved\(result\.id,\s*name,\s*shop,/);
    expect(handler("markSaved")).toMatch(
      /const markSaved = \(id: string, name: string, shop: RackShopState \| null, editedSince: boolean\)/,
    );
    expect(handler("markSaved")).toMatch(/\n\s+shop,\s*\n/);
  });

  it("the server's first save answers whether the new board joined the Shop, and only its insert does", () => {
    const actions = stripComments(readFileSync(new URL("../../app/design/actions.ts", import.meta.url), "utf8"));
    expect(actions).toMatch(/\|\s*\{\s*ok:\s*true;\s*id:\s*string;\s*locked\?:\s*true;\s*isPublic\?:\s*boolean;\s*shop\?:\s*RackShopState\s*\}/);
    expect(actions).toContain("return { ok: true, id: row.id, isPublic };");
    // Phase 28: a first save is written one of two ways, today's insert or (with a saved-board limit in force) the
    // guarded one, and each answers it. Both sit in saveModel's first-save branch, ahead of the save over a saved board,
    // and nothing else in the file answers it.
    expect(actions).toContain("return { ok: true, id, isPublic };");
    expect(actions.split("isPublic };").length - 1).toBe(2);
    const firstSave = actions.slice(actions.indexOf("if (modelId === null) {", actions.indexOf("export async function saveModel(")));
    const saveOver = firstSave.indexOf("db.update(models)");
    expect(saveOver).toBeGreaterThan(0);
    expect(firstSave.slice(0, saveOver).split("isPublic };").length - 1).toBe(2);
  });

  it("every save of a saved board takes where it stands from the answer, and keeps what it knew when there is none (Phase 27, D-28)", () => {
    expect(handler("performSave")).toMatch(/shop:\s*result\.shop \?\? prev\.shop,/);
    // The locked answer changes the lock and the status alone.
    const body = handler("performSave");
    expect(balancedFrom(body, body.indexOf("if (result.locked)"))).not.toMatch(/\bshop\b/);
    expect(body.slice(body.indexOf("if (result.locked)"), body.indexOf("shop: result.shop"))).toContain("return;");
  });

  it("an answer for a board that is no longer the open one changes nothing about the new one", () => {
    const body = handler("performSave");
    const guard = /if \(openModelIdRef\.current !== modelIdAtSaveTime\) return;/g;
    // One for the server's answer and one for a failure, each before anything is changed.
    expect([...body.matchAll(guard)]).toHaveLength(2);
    const answered = body.slice(body.indexOf(".then("), body.indexOf(".catch("));
    const failed = body.slice(body.indexOf(".catch("), body.indexOf(".finally("));
    for (const part of [answered, failed]) {
      const at = part.search(guard);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(part.slice(0, at)).not.toMatch(/setState\(|lockedRef\.current =|consecutiveFailuresRef\.current/);
    }
    expect(SOURCE).toMatch(/useEffect\(\(\) => \{\s*openModelIdRef\.current = state\.modelId;/);
  });
});

describe("design-store.tsx — private is written only where a server said so (Phase 27, D-28)", () => {
  it("never stands in for no saved board or for no word from the server", () => {
    expect(SOURCE).not.toMatch(/shop:[^,;\n]*"private"/);
  });
});

describe("design-store.tsx — a first save's answer lands only on the board it was sent for", () => {
  const BUMP = /boardOnScreenRef\.current \+= 1;/g;

  it("every path that replaces the whole board counts it, and nothing else does", () => {
    for (const name of ["applyPreset", "applyModel", "applyBoardFile"]) {
      expect([...handler(name).matchAll(BUMP)], name).toHaveLength(1);
    }
    const restore = balancedFrom(SOURCE, SOURCE.lastIndexOf("useEffect(", SOURCE.indexOf("readOpenBoardCopy(")));
    expect([...restore.matchAll(BUMP)]).toHaveLength(1);
    // Those four are the only writes of a whole board; an edit, a rename, Undo, a lock and a Shop change never count.
    expect([...SOURCE.matchAll(/setState\(\(\) =>/g)]).toHaveLength(4);
    expect([...SOURCE.matchAll(BUMP)]).toHaveLength(4);
  });

  it("the number is state too, raised with the ref in those four places, so the page can draw from it (Phase 28)", () => {
    // Read as one line pair: wherever the ref counts, the state takes the same number, and nothing else ever sets it.
    const pair = /boardOnScreenRef\.current \+= 1;\s*setBoardOnScreen\(boardOnScreenRef\.current\);/g;
    expect([...SOURCE.matchAll(pair)]).toHaveLength(4);
    expect([...SOURCE.matchAll(/setBoardOnScreen\(/g)]).toHaveLength(4);
    expect(SOURCE).toMatch(/const \[boardOnScreen, setBoardOnScreen\] = useState\(0\);/);
    expect(SOURCE).toMatch(/\n    boardOnScreen,\n/);
  });

  it("an answer for a board that has left the screen marks nothing, asks nothing and refuses nothing", () => {
    const body = handler("saveForFirstTime");
    expect(body).toMatch(/const board = boardOnScreenRef\.current;/);
    const guard = body.indexOf("if (boardOnScreenRef.current !== board) return;");
    expect(guard).toBeGreaterThan(body.indexOf("await saveModel("));
    for (const later of ["askForDisplayName()", "new NoDisplayNameError()", "new BlockedNameError()", "markSaved("]) {
      expect(body.indexOf(later), later).toBeGreaterThan(guard);
    }
    // A request that fails late is kept from the board on screen too.
    expect(body).toMatch(/catch \(error\) \{\s*if \(boardOnScreenRef\.current === board\) throw error;/);
  });

  it("a first save refused for room asks for the limit window, throws BoardLimitError and sets nothing (Phase 28, D-02)", () => {
    const body = handler("saveForFirstTime");
    const guard = body.indexOf("if (boardOnScreenRef.current !== board) return;");
    const shows = body.indexOf('showLimit({ kind: "save", reason: result.reason, room: result.room, name,');
    const throws = body.indexOf("throw new BoardLimitError()");
    // An answer for a board that has left the screen opens no window: the guard comes first.
    expect(guard).toBeGreaterThan(0);
    expect(shows).toBeGreaterThan(guard);
    expect(throws).toBeGreaterThan(shows);
    // The window is handed the fields that were sent, under the name that was typed, so it can keep the work as a file.
    expect(body).toMatch(/fields: \{ \.\.\.sent, boardName: name \}/);
    // Every reason the server can answer is named: a new one fails to compile at the never.
    const refusal = body.slice(body.indexOf("if (!result.ok) {"), body.indexOf("const shop ="));
    expect(refusal).toMatch(/switch \(result\.reason\) \{/);
    for (const reason of ["no-display-name", "blocked-name", "board-limit", "private-limit"]) {
      expect(refusal, reason).toContain(`case "${reason}":`);
    }
    expect(refusal).toMatch(/default: \{[\s\S]*const unhandled: never = result;/);
    // A refusal changes nothing in the store: the board on screen is the never-saved board it was.
    expect(refusal).not.toMatch(/setState\(|markSaved\(|lockedRef\.current =/);
    expect(SOURCE).toMatch(/const \{ showLimit \} = useBoardLimit\(\);/);
  });

  it("snapshotFields is the board as that save would send it, and only reads (Phase 28, D-14)", () => {
    expect(SOURCE).toMatch(/const snapshotFields = useCallback\(\(\): DesignSnapshotFields => designSnapshotFieldsRef\.current, \[\]\);/);
    expect(SOURCE).toMatch(/\n    snapshotFields,\n/);
    expect(allHandlers().map(({ name }) => name)).not.toContain("snapshotFields");
  });

  it("boardOnScreenNow reads that number after a wait, never a draw behind it, and only reads (Phase 28)", () => {
    expect(SOURCE).toMatch(/const boardOnScreenNow = useCallback\(\(\): number => boardOnScreenRef\.current, \[\]\);/);
    expect(SOURCE).toMatch(/\n    boardOnScreenNow,\n/);
    expect(allHandlers().map(({ name }) => name)).not.toContain("boardOnScreenNow");
  });

  it("a second press joins the save on its way only for the same board", () => {
    const body = handler("saveForFirstTime");
    expect(body).toMatch(/if \(firstSaveRef\.current\?\.board === board\) return firstSaveRef\.current\.running;/);
    expect(body).toMatch(/firstSaveRef\.current = \{ board, running \};/);
    // An older save finishing never clears a newer board's.
    expect(body).toMatch(/if \(firstSaveRef\.current\?\.board === board\) firstSaveRef\.current = null;/);
  });

  it("an edit made between the press and the answer stays unsaved, for autosave to send", () => {
    const body = handler("saveForFirstTime");
    expect(body).toMatch(/const sent = designSnapshotFieldsRef\.current;/);
    expect(body).toMatch(/\{ \.\.\.sent, boardName: name \}/);
    expect(body).toMatch(/markSaved\(result\.id,\s*name,\s*shop,\s*designSnapshotFieldsRef\.current !== sent\)/);
    expect(handler("markSaved")).toMatch(/\n\s+dirty: editedSince,/);
  });
});

describe("design-store.tsx — a late answer about a saved board changes only the board it was about", () => {
  it("all four setters take the board's id and do nothing unless it is the board open now", () => {
    const guard = /^[^{]*\{\s*if \(openModelIdRef\.current !== modelId\) return;/;
    const signatures = {
      setOpenBoardLocked: "modelId: string, next: boolean",
      setOpenBoardShop: "modelId: string, next: RackShopState",
      unlinkDeletedBoard: "modelId: string",
      noteBoardRenamed: "modelId: string, name: string, locked: boolean",
    };
    for (const [name, signature] of Object.entries(signatures)) {
      const body = handler(name);
      expect(body, name).toContain(`const ${name} = (${signature}) => {`);
      expect(body.slice(body.indexOf("=>")), name).toMatch(guard);
      expect(SOURCE, `${name} is on the store's value`).toMatch(new RegExp(`\\n    ${name},\\n`));
    }
  });

  it("a deleted open board becomes a never-saved one, and nothing else about it changes (Phase 28)", () => {
    const body = handler("unlinkDeletedBoard");
    expect(body.slice(body.indexOf("return;") + "return;".length).trim()).toMatch(/^setModelId\(null\);\s*\};$/);
  });

  it("a renamed open board takes the name by noteRenamed when locked and by setBoardName when not (Phase 28)", () => {
    const body = handler("noteBoardRenamed");
    expect(body.slice(body.indexOf("return;") + "return;".length).trim()).toMatch(
      /^if \(locked\) noteRenamed\(name\);\s*else setBoardName\(name\);\s*\};$/,
    );
  });

  it("every caller names the board it is about, rather than checking for itself", () => {
    const files = ["../setup/board-rack.tsx", "../setup/setup-screen.tsx", "./save-button.tsx"];
    for (const file of files) {
      const source = stripComments(readFileSync(new URL(file, import.meta.url), "utf8"));
      const calls = [...source.matchAll(/(?:setOpenBoard(?:Locked|Shop)|unlinkDeletedBoard|noteBoardRenamed)\(([^,()]*)/g)];
      expect(calls.length, file).toBeGreaterThan(0);
      for (const [call, first] of calls) expect(first, `${file}: ${call}`).toMatch(/^(model\.id|id|deleted\.id|renamingModel\.id)$/);
      // A ref read when the rack was left is stale by the time a late answer arrives.
      expect(source, file).not.toContain("openId");
    }
  });

  it("the rack's Delete and Rename hand their answers to the store and compare nothing (Phase 28)", () => {
    const rack = stripComments(readFileSync(new URL("../setup/board-rack.tsx", import.meta.url), "utf8"));
    const between = (from: string, to: string) => {
      expect(rack.indexOf(from), from).toBeGreaterThan(0);
      return rack.slice(rack.indexOf(from), rack.indexOf(to, rack.indexOf(from)));
    };
    const rename = between("const handleRenameConfirm =", "const handleDeleteConfirm =");
    const remove = between("const handleDeleteConfirm =", "const askBefore =");
    expect(rename).toContain("noteBoardRenamed(renamingModel.id, name, openBoardLocked);");
    expect(remove).toContain("unlinkDeletedBoard(deleted.id);");
    // The answer first, then the store: a rename or a delete that failed never reaches it.
    expect(rename.indexOf("noteBoardRenamed(")).toBeGreaterThan(rename.indexOf("if (!result.ok) return result;"));
    expect(remove.indexOf("unlinkDeletedBoard(")).toBeGreaterThan(remove.indexOf("await deleteModel("));
    for (const body of [rename, remove]) expect(body).not.toMatch(/\bmodelId\b/);
    // The three setters that name no board are the store's own business here.
    expect(rack).not.toMatch(/\b(?:setModelId|setBoardName|noteRenamed)\b/);
  });
});

describe("design-store.tsx — the open board is kept in the browser (quick 261019-ep5)", () => {
  /** The whole `useEffect(…)` call that holds `token`. */
  function effectHolding(token: string): string {
    const at = SOURCE.indexOf(token);
    expect(at, `${token} not found`).toBeGreaterThanOrEqual(0);
    const start = SOURCE.lastIndexOf("useEffect(", at);
    expect(start, `no useEffect before ${token}`).toBeGreaterThanOrEqual(0);
    const call = balancedFrom(SOURCE, start);
    expect(call, `${token} is not inside the nearest useEffect`).toContain(token);
    return call;
  }

  it("the kept board is read once, in a microtask an effect queues, and restored the way a rack card opens one", () => {
    expect(SOURCE.split("readOpenBoardCopy(").length - 1).toBe(1);
    const body = effectHolding("readOpenBoardCopy(");
    for (const piece of [
      "queueMicrotask(",
      "parseOpenBoardCopy(readOpenBoardCopy())",
      "pendingEditKeyRef.current = undefined",
      "setHistory(emptyHistory())",
      "...DEFAULT_DESIGN_STATE",
      "...copy.snapshot",
      "modelId: copy.modelId",
      "locked: copy.locked",
      "dirty: copy.dirty",
      "boardStarted: true",
      "lockedRef.current = copy.locked",
      "openBoardOwnerRef.current = copy.ownerId",
    ]) {
      expect(body, piece).toContain(piece);
    }
    // The restore is never an undo step.
    expect(body).not.toContain("noteEdit(");
    // And the board still starts as the stock board, so the server's page and the first drawing agree.
    expect(SOURCE).toContain("useState<DesignState>(DEFAULT_DESIGN_STATE)");
  });

  it("the copy is written only for a started board, and follows every part of the board and its bookkeeping", () => {
    const body = effectHolding("openBoardCopyJson(");
    const guard = body.indexOf("if (!state.boardStarted) return;");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(body.indexOf("openBoardCopyJson("));
    expect(body).toContain("openBoardCopyJson(designSnapshotFields");
    expect(body).toContain("OPEN_BOARD_WRITE_DEBOUNCE_MS");
    const deps = body.slice(body.lastIndexOf("["));
    for (const dep of ["state.boardStarted", "designSnapshotFields", "state.modelId", "state.locked", "state.dirty", "userId"]) {
      expect(deps, dep).toContain(dep);
    }
  });

  it("the waiting copy is written as the page goes away or is hidden", () => {
    const body = effectHolding('addEventListener("pagehide"');
    expect(body).toContain('window.addEventListener("pagehide"');
    expect(body).toContain('window.removeEventListener("pagehide"');
    expect(body).toContain('document.addEventListener("visibilitychange"');
    expect(body).toContain('document.removeEventListener("visibilitychange"');
    expect(body).toMatch(/document\.visibilityState === "hidden"/);
    expect(body).toContain("flushOpenBoardCopy(openBoardPendingRef)");
  });

  it("a new preset or a board from the rack replaces the kept board at once", () => {
    for (const name of ["applyPreset", "applyModel"]) {
      const body = handler(name);
      expect(body, name).toContain("clearOpenBoardCopy()");
      expect(body, name).toContain("openBoardPendingRef.current = null");
      expect(body, name).toContain("openBoardRestoredRef.current = true");
    }
    // A new board has no owner; a rack board belongs to the account signed in when it is opened —
    // set there, because re-opening the board already open changes nothing the owner effect follows.
    expect(handler("applyPreset")).toContain("openBoardOwnerRef.current = null");
    expect(handler("applyModel")).toContain('openBoardOwnerRef.current = typeof userId === "string" ? userId : null');
  });

  it("the owner rule decides; its effect drops the row and the lock, and runs before the write", () => {
    const body = effectHolding("reconcileOpenBoardOwner(");
    expect(body).toMatch(/reconcileOpenBoardOwner\(\s*\{\s*modelId:\s*state\.modelId,\s*ownerId:\s*openBoardOwnerRef\.current,\s*locked:\s*state\.locked\s*\},\s*userId,?\s*\)/);
    expect(body).toContain("lockedRef.current = false");
    expect(body).toMatch(/modelId:\s*null,\s*locked:\s*false/);
    expect(SOURCE.indexOf("reconcileOpenBoardOwner(")).toBeLessThan(SOURCE.indexOf("openBoardCopyJson("));
  });

  it("Clerk's account id is read for the owner rule", () => {
    expect(SOURCE).toMatch(/const \{ isSignedIn, userId \} = useAuth\(\);/);
  });
});

describe("design-store.tsx — a board opened from a file is a new, unsaved board (quick 261103-k8o, PC8)", () => {
  it("applyBoardFile spreads the file's board over the defaults: never saved, never locked, started and unsaved", () => {
    expect(handler("applyBoardFile")).toMatch(
      /\.\.\.DEFAULT_DESIGN_STATE,\s*\.\.\.snapshot,\s*modelId:\s*null,\s*locked:\s*false,\s*boardStarted:\s*true,\s*dirty:\s*true/,
    );
  });

  it("applyBoardFile makes applyPreset's resets and applyModel's failure-count reset", () => {
    const body = handler("applyBoardFile");
    for (const piece of [
      "consecutiveFailuresRef.current = 0;",
      "pendingEditKeyRef.current = undefined;",
      "setHistory(emptyHistory());",
      "lockedRef.current = false;",
      "openBoardOwnerRef.current = null;",
      "openBoardPendingRef.current = null;",
      "openBoardRestoredRef.current = true;",
      "clearOpenBoardCopy();",
    ]) {
      expect(body, piece).toContain(piece);
    }
  });

  it("applyBoardFile never opens the file as a saved board with a made-up id", () => {
    expect(handler("applyBoardFile")).not.toMatch(/\bapplyModel\b/);
  });

  it("applyBoardFile is on the context value", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(balancedFrom(SOURCE, start + "const value: DesignContextValue =".length)).toMatch(/\n\s+applyBoardFile,/);
  });
});

describe("design-store.tsx — the nose rail's two blend settings, set and put back like the tail's (quick 261127-kkw, D-06)", () => {
  const SETTERS = [
    { name: "setNoseRailBlendsFrom", key: "noseRailBlendsFrom", edit: "rails:nose:railBlendsFrom" },
    { name: "setNoseRailEndsAt", key: "noseRailEndsAt", edit: "rails:nose:railEndsAt" },
  ] as const;

  for (const { name, key, edit } of SETTERS) {
    it(`${name} checks the lock first, is its own undo step, and writes only its own key`, () => {
      const body = handler(name);
      const afterArrow = body.slice(body.indexOf("=>") + 2).replace(/^\s*\{\s*/, "");
      expect(afterArrow).toMatch(/^if \(lockedRef\.current\) return;\s*noteEdit\(/);
      expect(body).toContain(`noteEdit("${edit}")`);
      expect(body).toMatch(new RegExp(`rails:\\s*\\{\\s*\\.\\.\\.prev\\.rails,\\s*${key}:\\s*value\\s*\\}`));
      for (const other of ["noseRailBlendsFrom", "noseRailEndsAt", "tailHardEdgeBlendsFrom", "tailHardEdgeEndsAt"]) {
        if (other !== key) expect(body, other).not.toContain(other);
      }
      expect(body).toMatch(/\bdirty:\s*true\b/);
    });
  }

  it("the four blend sliders each have an undo key of their own", () => {
    const keys = ["setTailHardEdgeBlendsFrom", "setTailHardEdgeEndsAt", "setNoseRailBlendsFrom", "setNoseRailEndsAt"].map(
      (name) => handler(name).match(/noteEdit\("([^"]+)"\)/)?.[1],
    );
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(4);
  });

  it("resetRailAdvanced takes both nose keys out for the nose, both tail keys out for the tail, and never sets one to undefined", () => {
    const body = handler("resetRailAdvanced");
    expect(body).toMatch(/noteEdit\(null\)/);
    const noseRest = body.match(/\{\s*noseRailBlendsFrom:\s*_\w+,\s*noseRailEndsAt:\s*_\w+,\s*\.\.\.(\w+)\s*\}\s*=\s*prev\.rails/)?.[1];
    const tailRest = body.match(/\{\s*tailHardEdgeBlendsFrom:\s*_\w+,\s*tailHardEdgeEndsAt:\s*_\w+,\s*\.\.\.(\w+)\s*\}\s*=\s*prev\.rails/)?.[1];
    expect(noseRest, "the nose's pair destructured out of prev.rails").toBeTruthy();
    expect(tailRest, "the tail's pair destructured out of prev.rails").toBeTruthy();
    // Each card's Reset rebuilds the rails without its OWN pair; the centre's keeps them as they were.
    expect(body).toMatch(
      new RegExp(`key === "tail"\\s*\\?\\s*${tailRest}\\s*:\\s*key === "nose"\\s*\\?\\s*${noseRest}\\s*:\\s*prev\\.rails`),
    );
    expect(body).not.toMatch(/(noseRail\w+|tailHardEdge(BlendsFrom|EndsAt)):\s*undefined/);
    expect(body.match(/setState\(/g)).toHaveLength(1);
  });

  it("both setters are on the context value", () => {
    const start = SOURCE.search(/const value: DesignContextValue = \{/);
    const value = balancedFrom(SOURCE, start + "const value: DesignContextValue =".length);
    for (const { name } of SETTERS) expect(value, name).toMatch(new RegExp(`\\n\\s+${name},`));
  });
});
