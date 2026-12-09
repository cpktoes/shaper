/**
 * Starts a download of `data` as `name`. Plain and synchronous on purpose, and called straight from the tap: Safari, an
 * iPhone's above all, refuses a download that starts after the tap has gone stale, so nothing is waited for and nothing is
 * fetched on demand before the link is clicked (research Pitfall 6). It is the board file's own hidden-link idiom
 * (`components/setup/board-file-download.ts`): the bytes in a Blob, a browser address for it, a hidden link that names the
 * file, clicked once and removed, the address let go a minute later because Safari needs it alive while the download starts.
 *
 * The one place every file download starts (Phase 20, UI-SPEC open item 3): the board file, the `.brd`, and the premium
 * files. `data` is the file's bytes, or its text for a text file.
 */
export function download(name: string, data: Uint8Array | string, type: string): void {
  const blob = new Blob([typeof data === "string" ? data : (data as Uint8Array<ArrayBuffer>)], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * The premium files' content types, here beside the download rather than in their builders, so a page can name them
 * without loading a builder (D-15): the long sheet's PDF, the STEP solid and the 3D .dxf.
 */
export const PDF_MIME = "application/pdf";
export const STEP_MIME = "application/step";
export const DXF_MIME = "application/dxf";
