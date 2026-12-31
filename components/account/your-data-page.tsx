"use client";

/**
 * The Your data page inside Clerk's account panel (quick 261006-g4u, 2026-10-06, D-01): the place
 * the Privacy Policy points a shaper to export their designs. Clerk draws this page's body inside
 * its own panel, reached from the avatar menu's Your data row or from Manage account.
 *
 * Colours: this page once pinned the Daylight colours, because Clerk's panel was white in every app
 * theme (D-05, quick 261006-g4u). That was retired on 2026-12-15 (quick 261215-qip, the founder's
 * ruling) once Clerk's panel had begun to follow the page's colour scheme and turned its own dark
 * grey in a dark theme, leaving the Daylight words near-invisible on it. Clerk now takes the app's own
 * theme colours from app/globals.css, so this page draws in the live theme colours too. The buttons
 * and the field stay plain elements rather than the shared Button and Input, the smallest change:
 * `components/ui/input.css.test.ts` counts the shared Input's importers exactly. Every button grows
 * to a 44-dot row under a touch pointer (`coarse:min-h-11`), the pointer rule from CLAUDE.md's Layout
 * section.
 *
 * D-04: Delete my account confirms in place, in this page, never in a pop-up. Clerk's panel is a
 * full-screen modal of its own that keeps keyboard focus inside itself, so an app dialog drawn on
 * the page body would sit behind it or fight it for focus. Clerk's own Delete account, on the same
 * panel's Security page, confirms in place with a typed word too. The browser's built-in yes/no
 * prompt is never used.
 *
 * Quick 261103-k8o (2026-11-03, R1b, R3): Import my designs stands between Export and Delete
 * (`import-designs-section.tsx`). It takes an Export my designs file back, says before anything is
 * written what will be added and what is already on the account, and never changes a board already
 * there. Everything happens in place on this page for the reason D-04 gives, and its file picker's
 * hidden input lives inside this page's root, because Clerk's panel treats anything outside itself
 * as out of reach while it is open.
 *
 * Phase 29 (plan 29-07): deleting an account ends its paid plan at once, so the confirmation says so to a
 * shaper who has one. Once charging has started (the go-live switch on), the box asks the server what the
 * plan is as it opens (`readMyPlan`, the same read Your plan draws from) and shows one more line for a plan
 * Stripe is still running; for everyone else, and with the switch off or at interim, the box reads exactly
 * as it always has and the server is not asked. The line is for reading only: whether a plan is ended is
 * decided by the server when Delete is pressed, never by what this page was told.
 *
 * Phase 32 (plan 32-07, D-11, D-12): under the page's first words, what the shaper told us: their answer about news and
 * offers by email, and the plan they chose when plans started, each with its day in the shaper's own time zone. The page
 * asks for its signed-in shaper once, as it opens, and draws nothing until it hears or when it couldn't be read. Every
 * line is the words file's (`lib/launch/choose-plan-copy.ts`). The answer is changed in App Default Settings, not here.
 */

import { useEffect, useRef, useState } from "react";
import { useClerk } from "@clerk/nextjs";
import { deleteMyAccount, exportMyDesigns } from "@/app/actions/account";
import { readMyPlan } from "@/app/actions/billing";
import { myKeptAnswers } from "@/app/actions/email-answer";
import { designsExportFileName, isDeleteConfirmed } from "@/lib/account/account-data";
import { ImportDesignsSection } from "@/components/account/import-designs-section";
import { YOUR_DATA_CLASSES as CLASSES } from "@/components/account/your-data-classes";
import { YOUR_DATA_COPY as COPY, deletePlanLine } from "@/components/account/your-data-copy";
import { useEntitlements } from "@/components/entitlements-provider";
import { planDayText } from "@/lib/billing/plan-view";
import { CHOOSE_PLAN_COPY } from "@/lib/launch/choose-plan-copy";

// The page's class strings, shared with Import my designs' section since quick 261103-k8o.
const SECTION_CLASS = CLASSES.section;
const TITLE_CLASS = CLASSES.title;
const BODY_CLASS = CLASSES.body;
const BUTTON_BASE_CLASS = CLASSES.buttonBase;

type ExportStatus = { text: string } | null;
type DeleteStatus = { text: string; tone: "plain" | "warning" } | null;

type KeptAnswers = Awaited<ReturnType<typeof myKeptAnswers>>;

/** The lines that say what is kept: one for each of the two that is there, or the one that says neither is. */
function keptLines(kept: Extract<KeptAnswers, { known: true }>): string[] {
  const words = CHOOSE_PLAN_COPY.yourData;
  const { email, plan } = kept;
  if (email === null && plan === null) return [words.nothing];
  const lines: string[] = [];
  if (email !== null) lines.push(email.saidYes ? words.emailYes(planDayText(email.answeredAt) ?? "") : words.emailNo);
  if (plan !== null) lines.push(words.plan(plan.name, planDayText(plan.chosenAt) ?? ""));
  return lines;
}

/** What the shaper told us, in the words file's lines. Nothing for a visitor, while the server is asked, and when it can't say. */
function KeptLines() {
  const { signedIn } = useEntitlements();
  const [lines, setLines] = useState<string[] | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let gone = false;
    myKeptAnswers().then(
      (answers) => {
        if (!gone && answers.known) setLines(keptLines(answers));
      },
      () => {
        // The server couldn't be reached: no lines.
      },
    );
    return () => {
      gone = true;
    };
  }, [signedIn]);

  if (lines === null) return null;
  return (
    <div data-kept-answers="" className={`mt-1 flex flex-col gap-1 ${BODY_CLASS}`}>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

export function YourDataPage() {
  // The page's own root: the export's temporary download link is placed inside it, never on the
  // page body, because Clerk's panel treats everything outside itself as out of reach while open.
  const rootRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportStatus>(null);

  const { signOut, closeUserProfile } = useClerk();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  // Once the account is gone, nothing on the page can be pressed again while sign-out runs.
  const [deleted, setDeleted] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>(null);

  // Phase 29: the confirmation's line about a paid plan, or null for none. Asked of the server each time the box opens.
  const { live } = useEntitlements();
  const [planLine, setPlanLine] = useState<string | null>(null);
  // Counts the asks, so an answer that arrives after the box was closed or opened again is dropped.
  const planAsk = useRef(0);

  // D-04: the field takes focus the moment the confirmation opens, so the shaper can type at once.
  useEffect(() => {
    if (confirming) fieldRef.current?.focus();
  }, [confirming]);

  const askAboutPlan = () => {
    setPlanLine(null);
    if (!live) return;
    const asked = (planAsk.current += 1);
    readMyPlan().then(
      (view) => {
        if (planAsk.current === asked) setPlanLine(deletePlanLine(view));
      },
      () => {
        // The plan couldn't be read: the box stays as it is. The server still ends the plan when Delete is pressed.
      },
    );
  };

  const openConfirmation = () => {
    setDeleteStatus(null);
    setConfirming(true);
    askAboutPlan();
  };

  const keepAccount = () => {
    setTyped("");
    setDeleteStatus(null);
    setConfirming(false);
    planAsk.current += 1;
    setPlanLine(null);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteStatus(null);
    let result: Awaited<ReturnType<typeof deleteMyAccount>>;
    try {
      result = await deleteMyAccount(typed);
    } catch {
      setDeleteStatus({ text: COPY.delete.failed, tone: "warning" });
      setDeleting(false);
      return;
    }
    if (result.deleted) {
      setDeleted(true);
      setDeleteStatus({ text: COPY.delete.done, tone: "plain" });
      try {
        await signOut({ redirectUrl: "/" });
        // Clerk's account panel is its own layer; make sure it never stays open over the home page.
        closeUserProfile();
      } catch {
        // The session may already have gone with the account; a plain trip home finishes it. A
        // full page load on purpose (the plan's fallback), so the sign-in state starts fresh.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      }
      return;
    }
    setDeleting(false);
    if (result.reason === "account-not-closed") {
      // The typed word stays, so pressing again finishes the job (D-03).
      setDeleteStatus({ text: COPY.delete.accountNotClosed, tone: "warning" });
    } else if (result.reason === "plan-not-ended") {
      // Nothing was deleted. The typed word stays, so pressing again tries the plan again.
      setDeleteStatus({ text: COPY.delete.planNotEnded, tone: "warning" });
    } else if (result.reason === "signed-out") {
      setDeleteStatus({ text: COPY.delete.signedOut, tone: "plain" });
    } else {
      // not-confirmed cannot come from this page, which only arms the button on the right word.
      setDeleteStatus({ text: COPY.delete.failed, tone: "warning" });
    }
  };

  const busy = deleting || deleted;

  const handleExport = async () => {
    setExporting(true);
    setExportStatus(null);
    try {
      const result = await exportMyDesigns();
      if (!result.exported) {
        setExportStatus({ text: COPY.export.signedOut });
        return;
      }
      const fileName = designsExportFileName(new Date());
      const blob = new Blob([JSON.stringify(result.file, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.hidden = true;
      (rootRef.current ?? document.body).appendChild(link);
      link.click();
      link.remove();
      // Safari needs the address alive while the download starts, so it is let go a minute later.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      const boardCount = result.file.boards.length;
      setExportStatus({
        text: boardCount === 0 ? COPY.export.doneNone(fileName) : COPY.export.done(fileName, boardCount),
      });
    } catch {
      setExportStatus({ text: COPY.export.failed });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-4 text-surf-ink">
      <div className="flex flex-col gap-1">
        <h1 className="text-base font-semibold text-surf-ink">{COPY.heading}</h1>
        <p className={BODY_CLASS}>{COPY.intro}</p>
        <KeptLines />
      </div>

      <section className={SECTION_CLASS} aria-labelledby="your-data-export-title">
        <h2 id="your-data-export-title" className={TITLE_CLASS}>
          {COPY.export.title}
        </h2>
        <p className={BODY_CLASS}>{COPY.export.body}</p>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          className={`${BUTTON_BASE_CLASS} ${CLASSES.accentButton}`}
        >
          {exporting ? COPY.export.busy : COPY.export.button}
        </button>
        <p className={BODY_CLASS} role="status" aria-live="polite">
          {exportStatus?.text ?? ""}
        </p>
      </section>

      <ImportDesignsSection />

      <section className={SECTION_CLASS} aria-labelledby="your-data-delete-title">
        {confirming ? (
          <>
            <h2 id="your-data-delete-title" className={TITLE_CLASS}>
              {COPY.delete.confirmHeading}
            </h2>
            <ul className={`${BODY_CLASS} flex list-disc flex-col gap-1 pl-5`}>
              {COPY.delete.consequences.map((line) => (
                <li key={line}>{line}</li>
              ))}
              {planLine !== null && <li data-delete-plan-line>{planLine}</li>}
            </ul>
            <label htmlFor="your-data-delete-word" className={`${TITLE_CLASS} mt-1`}>
              {COPY.delete.fieldLabel}
            </label>
            {/* 16px text, so an iPhone does not zoom the page when the field takes focus. */}
            <input
              id="your-data-delete-word"
              ref={fieldRef}
              type="text"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="min-h-9 w-full max-w-xs rounded-md border border-surf-line bg-surf-panel px-3 text-base text-surf-ink outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink focus-visible:ring-offset-surf-panel disabled:opacity-60 coarse:min-h-11"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={busy || !isDeleteConfirmed(typed)}
                className={`${BUTTON_BASE_CLASS} bg-surf-warning-ink text-surf-on-ink hover:brightness-110`}
              >
                {busy ? COPY.delete.busy : COPY.delete.confirmButton}
              </button>
              <button
                type="button"
                onClick={keepAccount}
                disabled={busy}
                className={`${BUTTON_BASE_CLASS} ${CLASSES.outlinedButton}`}
              >
                {COPY.delete.cancel}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id="your-data-delete-title" className={TITLE_CLASS}>
              {COPY.delete.title}
            </h2>
            <p className={BODY_CLASS}>{COPY.delete.body}</p>
            <button
              type="button"
              onClick={openConfirmation}
              className={`${BUTTON_BASE_CLASS} border border-surf-warning-ink text-surf-warning-ink hover:bg-surf-well`}
            >
              {COPY.delete.button}
            </button>
          </>
        )}
        <p
          className={`text-sm ${
            deleteStatus?.tone === "warning" ? "text-surf-warning-ink" : "text-surf-ink-muted"
          }`}
          role="status"
          aria-live="polite"
        >
          {deleteStatus?.text ?? ""}
        </p>
      </section>
    </div>
  );
}
