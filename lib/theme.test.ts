import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  SYSTEM_TILE_HALVES,
  THEMES,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  THEME_TILE_IDS,
  THEME_TILE_ROLES,
  applyThemePreference,
  getTheme,
  isThemePreference,
  parseThemePreference,
  rampVar,
  resolveTheme,
  systemTileName,
  themeClassesFor,
} from "./theme";

/** Minimal stand-in for `document.documentElement`, tracking the class set as a Set. */
function fakeRoot(initial: string[] = []) {
  const classes = new Set(initial);
  return {
    classes,
    classList: {
      add: (t: string) => void classes.add(t),
      remove: (t: string) => void classes.delete(t),
    },
  };
}

describe("theme registry", () => {
  it("offers two light themes and two dark ones", () => {
    expect(THEMES.filter((t) => t.mode === "light").map((t) => t.id)).toEqual(["daylight", "chalk"]);
    expect(THEMES.filter((t) => t.mode === "dark").map((t) => t.id)).toEqual(["slate", "phosphor"]);
  });

  it("gives every theme a unique id", () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
  });

  it("names system defaults that actually exist, one per mode", () => {
    expect(getTheme(DEFAULT_LIGHT_THEME)?.mode).toBe("light");
    expect(getTheme(DEFAULT_DARK_THEME)?.mode).toBe("dark");
  });

  /**
   * The constants above and the CSS are two statements of the same fact, and the CSS is the
   * one that paints — before any of this module runs. If they disagree, the first frame shows
   * one theme and the menu claims another, which is invisible until someone notices the flash.
   * Changing the default is a two-file edit, so this asserts the two files agree.
   */
  describe("agreement with globals.css", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

    /**
     * Which ramp a theme block assigns, read from its first --surf-ground line.
     *
     * Anchored on the generated `DEFAULT LIGHT` / `DEFAULT DARK` comments rather than on the
     * selectors themselves. `@media (prefers-color-scheme: dark)` appears twice in the file —
     * the first is inside `@custom-variant dark` near the top — and anchoring there walks
     * forward into the wrong block entirely.
     */
    function rampAssignedIn(marker: string): string | undefined {
      const at = css.indexOf(marker);
      if (at < 0) return undefined;
      return css.slice(at).match(/--surf-ground:\s*var\(--ramp-([a-z0-9-]+)-ground\)/)?.[1];
    }

    it("bare :root assigns the default LIGHT theme", () => {
      expect(rampAssignedIn("/* DEFAULT LIGHT")).toBe(DEFAULT_LIGHT_THEME);
    });

    it("the prefers-color-scheme block assigns the default DARK theme", () => {
      expect(rampAssignedIn("/* DEFAULT DARK")).toBe(DEFAULT_DARK_THEME);
    });

    it("every registered theme has a ramp and a block", () => {
      for (const t of THEMES) {
        expect(css, `--ramp-${t.id}-ground missing`).toContain(`--ramp-${t.id}-ground:`);
        expect(css, `:root.theme-${t.id} missing`).toContain(`:root.theme-${t.id} {`);
      }
    });

    /** The block that starts at `marker`, up to its closing brace. */
    const block = (marker: string) => {
      const at = css.indexOf(marker);
      expect(at, marker).toBeGreaterThanOrEqual(0);
      return css.slice(at, css.indexOf("}", at));
    };

    /** Every block that assigns a theme: the bare default, the OS-dark default and the four explicit ones. */
    const blocks: [string, string][] = [
      ["/* DEFAULT LIGHT", DEFAULT_LIGHT_THEME],
      ["/* DEFAULT DARK", DEFAULT_DARK_THEME],
      ...THEMES.map((t): [string, string] => [`:root.theme-${t.id} {`, t.id]),
    ];

    /**
     * Not a theme value, but it lives in the same file and was swept away once by a
     * regeneration of the theme blocks — taking every rounded corner in the app with it,
     * silently, because `rounded-full` is a literal and kept working.
     */
    it("still defines --radius, which the whole rounded-* scale is built from", () => {
      expect(css).toMatch(/--radius:\s*[\d.]+rem/);
    });

    /**
     * The Customize Rocker popup's two adjustment colours (quick 261016-mkb, P-16) are contract roles
     * like any other: every theme carries both ramps, and every block that assigns a theme — the bare
     * default, the OS-dark default and the four explicit ones — assigns both roles from its own ramp.
     */
    it("every theme has both rocker-adjust ramps and every theme block assigns both roles", () => {
      for (const t of THEMES) {
        for (const n of [1, 2]) {
          expect(css, `--ramp-${t.id}-rocker-adjust-${n} missing`).toMatch(new RegExp(`--ramp-${t.id}-rocker-adjust-${n}:\\s*#[0-9a-fA-F]{6};`));
        }
      }
      for (const [marker, id] of blocks) {
        const body = block(marker);
        for (const n of [1, 2]) {
          expect(body, `${marker} --surf-rocker-adjust-${n}`).toContain(`--surf-rocker-adjust-${n}: var(--ramp-${id}-rocker-adjust-${n});`);
        }
      }
      expect(css).toContain("--color-rocker-adjust-1: var(--surf-rocker-adjust-1);");
      expect(css).toContain("--color-rocker-adjust-2: var(--surf-rocker-adjust-2);");
    });

    /**
     * The 3D room's walls and ceiling (quick 261106-ni6, the founder's table of 2026-11-06). This is the guard for the
     * block a dark computer falls back to, which no browser test reaches: a role missing there would leave the scene on
     * its fallback colours with nothing to show for it.
     */
    it("every theme carries the founder's two 3D room colours and every theme block assigns both roles", () => {
      const room: Record<string, { wall: string; ceiling: string }> = {
        daylight: { wall: "#123630", ceiling: "#081715" },
        chalk: { wall: "#133445", ceiling: "#08161d" },
        slate: { wall: "#0f3446", ceiling: "#07161e" },
        phosphor: { wall: "#0f380f", ceiling: "#061806" },
      };
      expect(Object.keys(room).sort()).toEqual(THEMES.map((t) => t.id).sort());
      for (const t of THEMES) {
        expect(css, `--ramp-${t.id}-3d-room-wall`).toContain(`--ramp-${t.id}-3d-room-wall: ${room[t.id].wall};`);
        expect(css, `--ramp-${t.id}-3d-room-ceiling`).toContain(`--ramp-${t.id}-3d-room-ceiling: ${room[t.id].ceiling};`);
      }
      for (const [marker, id] of blocks) {
        const body = block(marker);
        expect(body, `${marker} --surf-3d-room-wall`).toContain(`--surf-3d-room-wall: var(--ramp-${id}-3d-room-wall);`);
        expect(body, `${marker} --surf-3d-room-ceiling`).toContain(`--surf-3d-room-ceiling: var(--ramp-${id}-3d-room-ceiling);`);
      }
    });

    /**
     * The pricing page's three plan bands (Phase 27, D-03, D-20, D-21), named by tier id. Every block that assigns a
     * theme sets all six, paper included, so no theme falls back to another's. The values are the founder's.
     */
    describe("the pricing page's plan bands", () => {
      type Band = readonly [band: string, ink: string];
      const BANDS: Record<string, { free: Band; low: Band; high: Band }> = {
        daylight: { free: ["#dfdcd3", "#1f2a3b"], low: ["#8ec1b8", "#1f2a3b"], high: ["#1f2a3b", "#ffffff"] },
        chalk: { free: ["#dfdcd3", "#1f2a3b"], low: ["#3490bc", "#090e16"], high: ["#1f2a3b", "#ffffff"] },
        slate: { free: ["#1b1f26", "#f2f4f7"], low: ["#18526d", "#f2f4f7"], high: ["#d2b887", "#12141a"] },
        phosphor: { free: ["#142414", "#26d026"], low: ["#2ca62c", "#050805"], high: ["#6dff6d", "#050805"] },
      };
      const TIERS = ["free", "low", "high"] as const;
      /** Paper prints in the default light theme, whatever is on the screen. */
      const mapped: [string, string][] = [...blocks, [":root:root:root {", DEFAULT_LIGHT_THEME]];

      /** The hex colour a role comes to inside one theme block: the role's ramp, then that ramp's own value. */
      function colourIn(marker: string, role: string): string | undefined {
        const ramp = block(marker).match(new RegExp(`--surf-${role}:\\s*var\\((--ramp-[a-z0-9-]+)\\);`))?.[1];
        return ramp && css.match(new RegExp(`${ramp}:\\s*(#[0-9a-fA-F]{6});`))?.[1];
      }

      /** WCAG contrast between two hex colours, 1 to 21. */
      function contrast(one: string, other: string): number {
        const luminance = (hex: string) => {
          const [r, g, b] = [1, 3, 5].map((at) => {
            const c = parseInt(hex.slice(at, at + 2), 16) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
        return (light + 0.05) / (dark + 0.05);
      }

      it("every theme is listed, and every block sets all six from its own theme", () => {
        expect(Object.keys(BANDS).sort()).toEqual(THEMES.map((t) => t.id).sort());
        for (const [marker, id] of mapped) {
          for (const tier of TIERS) {
            for (const part of ["band", "ink"]) expect(block(marker), marker).toMatch(new RegExp(`--surf-tier-${tier}-${part}: var\\(--ramp-${id}-`));
            expect([colourIn(marker, `tier-${tier}-band`), colourIn(marker, `tier-${tier}-ink`)], `${marker} ${tier}`).toEqual(BANDS[id][tier]);
          }
        }
        for (const tier of TIERS) {
          for (const part of ["band", "ink"]) expect(css).toContain(`--color-surf-tier-${tier}-${part}: var(--surf-tier-${tier}-${part});`);
        }
      });

      it("the contrast sum is right on two known pairs", () => {
        expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
        expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
      });

      it.each(THEMES.flatMap((t) => TIERS.map((tier) => [t.id, tier] as const)))("%s, %s: the letters read at 4.5 to 1 or better on their band", (id, tier) => {
        const marker = `:root.theme-${id} {`;
        const band = colourIn(marker, `tier-${tier}-band`)!;
        const ink = colourIn(marker, `tier-${tier}-ink`)!;
        expect(contrast(band, ink), `${ink} on ${band}`).toBeGreaterThanOrEqual(4.5);
      });
    });

    it("has no theme block for an id the registry does not know", () => {
      const inCss = [...css.matchAll(/:root\.theme-([a-z0-9-]+)\s*\{/g)].map((m) => m[1]);
      expect(inCss.sort()).toEqual(THEMES.map((t) => t.id).sort());
    });
  });

  describe("parseThemePreference", () => {
    it("passes through a known theme id", () => {
      expect(parseThemePreference("slate")).toBe("slate");
    });

    it("migrates the two-theme era's stored values instead of dropping them", () => {
      expect(parseThemePreference("light")).toBe(DEFAULT_LIGHT_THEME);
      expect(parseThemePreference("dark")).toBe(DEFAULT_DARK_THEME);
    });

    it("falls back to system for a removed theme, junk, or nothing stored", () => {
      for (const junk of [null, undefined, "", "midnight", "Slate", 0, {}]) {
        expect(parseThemePreference(junk)).toBe("system");
      }
    });
  });

  describe("isThemePreference", () => {
    it("accepts system and every registered id", () => {
      expect(isThemePreference("system")).toBe(true);
      for (const t of THEMES) expect(isThemePreference(t.id)).toBe(true);
    });

    it("rejects the legacy values, which are input but not a preference", () => {
      // They parse (see above) but must not be treated as ids in their own right.
      expect(isThemePreference("light")).toBe(false);
      expect(isThemePreference("dark")).toBe(false);
    });
  });

  describe("themeClassesFor", () => {
    it("maps system to no classes at all", () => {
      // Not a placeholder: bare :root IS the default light theme and the media block covers
      // OS dark, so absence is the correct encoding of "follow the OS".
      expect(themeClassesFor("system")).toEqual([]);
    });

    it("pairs the palette class with a bare mode class", () => {
      // The mode class sets no tokens — it is what lets Tailwind's `dark:` variant fire for
      // any dark theme without knowing its name.
      expect(themeClassesFor("phosphor")).toEqual(["theme-phosphor", "dark"]);
      expect(themeClassesFor("chalk")).toEqual(["theme-chalk", "light"]);
    });

    it("yields nothing for an unknown id rather than inventing a class", () => {
      expect(themeClassesFor("midnight")).toEqual([]);
    });
  });

  describe("resolveTheme", () => {
    it("follows the OS when the preference is system", () => {
      expect(resolveTheme("system", true).id).toBe(DEFAULT_DARK_THEME);
      expect(resolveTheme("system", false).id).toBe(DEFAULT_LIGHT_THEME);
    });

    it("ignores the OS when the preference is explicit, in both directions", () => {
      expect(resolveTheme("chalk", true).id).toBe("chalk");
      expect(resolveTheme("slate", false).id).toBe("slate");
    });

    it("falls back to the OS default if the stored theme no longer exists", () => {
      expect(resolveTheme("midnight", true).id).toBe(DEFAULT_DARK_THEME);
    });
  });

  describe("applyThemePreference", () => {
    it("adds both classes for an explicit theme", () => {
      const root = fakeRoot();
      applyThemePreference(root, "slate");
      expect([...root.classes].sort()).toEqual(["dark", "theme-slate"]);
    });

    it("clears everything for system", () => {
      const root = fakeRoot(["theme-phosphor", "dark"]);
      applyThemePreference(root, "system");
      expect([...root.classes]).toEqual([]);
    });

    it("never leaves another theme's classes behind when switching", () => {
      const root = fakeRoot(["theme-phosphor", "dark"]);
      applyThemePreference(root, "chalk");
      expect([...root.classes].sort()).toEqual(["light", "theme-chalk"]);
    });

    it("leaves unrelated classes alone", () => {
      // The root element also carries next/font variables and layout classes.
      const root = fakeRoot(["h-full", "antialiased"]);
      applyThemePreference(root, "daylight");
      expect([...root.classes]).toEqual(["h-full", "antialiased", "theme-daylight", "light"]);
    });
  });

  /**
   * The pre-hydration script cannot import from theme.ts — it ships as a raw string in the
   * HTML and runs before any bundle. That makes it a second implementation of
   * `applyThemePreference`, and second implementations drift.
   *
   * These run the actual exported string against a fake document and assert it agrees with
   * the module for every registered theme, so adding a theme without regenerating the script
   * fails the suite rather than silently shipping a flash of the wrong one.
   */
  describe("THEME_INIT_SCRIPT", () => {
    function runScript(stored: string | null | (() => never), initial: string[] = ["h-full"]) {
      const root = fakeRoot(initial);
      const localStorage = {
        getItem: (key: string) => {
          if (typeof stored === "function") stored();
          return key === THEME_STORAGE_KEY ? (stored as string | null) : null;
        },
      };
      const document = { documentElement: { classList: root.classList } };
      new Function("localStorage", "document", THEME_INIT_SCRIPT)(localStorage, document);
      return root;
    }

    it.each(THEMES.map((t) => [t.id] as const))(
      "stored %s produces the same classes as the module",
      (id) => {
        const fromScript = runScript(id);
        const fromModule = fakeRoot(["h-full"]);
        applyThemePreference(fromModule, id);
        expect([...fromScript.classes].sort()).toEqual([...fromModule.classes].sort());
      },
    );

    it("agrees with the module on system, and on junk", () => {
      expect([...runScript(null).classes]).toEqual(["h-full"]);
      expect([...runScript("midnight").classes]).toEqual(["h-full"]);
    });

    it("migrates the legacy values exactly as the module does", () => {
      expect([...runScript("dark").classes].sort()).toEqual(["dark", "h-full", `theme-${DEFAULT_DARK_THEME}`].sort());
      expect([...runScript("light").classes].sort()).toEqual(["h-full", "light", `theme-${DEFAULT_LIGHT_THEME}`].sort());
    });

    it("clears a stale theme rather than stacking on the server-rendered markup", () => {
      // Guards the ordering inside the script: it must remove before it adds.
      const root = runScript("chalk", ["theme-phosphor", "dark"]);
      expect([...root.classes].sort()).toEqual(["light", "theme-chalk"]);
    });

    it("survives localStorage throwing", () => {
      // Safari private mode and blocked-cookie contexts throw on access rather than
      // returning null. Swallowing lands on `system`, which is still flash-free.
      expect(() =>
        runScript(() => {
          throw new Error("SecurityError");
        }),
      ).not.toThrow();
    });

    it("carries every registered theme, so a new one cannot be left out", () => {
      for (const t of THEMES) expect(THEME_INIT_SCRIPT).toContain(t.id);
      expect(THEME_INIT_SCRIPT).toContain(JSON.stringify(THEME_STORAGE_KEY));
    });
  });
});

/**
 * The App Default Settings pop-up's theme tiles (quick 261003-uwi). Each tile is a small picture of
 * one theme painted from that theme's OWN ramp, so all five show at once whichever theme is on
 * screen. These pin the pure helpers the tiles are built from, and that the tile file paints only
 * through them.
 */
describe("theme tiles", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  it("rampVar names a theme's own ramp token", () => {
    expect(rampVar("slate", "ground")).toBe("var(--ramp-slate-ground)");
    expect(rampVar("daylight", "ink-muted")).toBe("var(--ramp-daylight-ink-muted)");
  });

  it("every theme declares every role a tile paints, so a tile never points at a missing token", () => {
    for (const theme of THEMES) {
      for (const role of THEME_TILE_ROLES) {
        expect(css, `--ramp-${theme.id}-${role} missing`).toContain(`--ramp-${theme.id}-${role}:`);
      }
    }
  });

  it("lists System first, then every theme in registry order", () => {
    expect(THEME_TILE_IDS).toEqual(["system", "daylight", "chalk", "slate", "phosphor"]);
    expect(THEME_TILE_IDS.slice(1)).toEqual(THEMES.map((t) => t.id));
  });

  it("splits System's tile between the default light and dark themes", () => {
    expect(SYSTEM_TILE_HALVES).toEqual({ light: DEFAULT_LIGHT_THEME, dark: DEFAULT_DARK_THEME });
    expect(getTheme(SYSTEM_TILE_HALVES.light)?.mode).toBe("light");
    expect(getTheme(SYSTEM_TILE_HALVES.dark)?.mode).toBe("dark");
  });

  it("speaks System's tile as what the device picks right now", () => {
    expect(systemTileName(getTheme("slate")!)).toBe("System — follows your device, Slate right now");
    expect(systemTileName(getTheme("daylight")!)).toMatch(/Daylight right now$/);
  });

  it("the tile file paints only through rampVar — no hand-copied colour", () => {
    const source = readFileSync(new URL("../components/theme-tiles.tsx", import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
    expect(source).toContain("rampVar(");
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
