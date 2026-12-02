/** Save persistence in browser localStorage (ARCHITECTURE.md §Save): read and migrate, write, clear, and the base64 export/import
 *  strings. Holds the module-level load-failed flag that blocks writes after a bad load (TB-199). Used by `src/game.ts`. */
import { migrate } from './migrate';
import { Save } from './schema';

/** The localStorage key the save lives under. The `-v1` suffix is historical; the schema version is inside the save. */
export const SAVE_KEY = 'tide-of-orcs-v1';
/** A save that failed to load is copied here before anything can overwrite it (TB-199). */
export const SAVE_BACKUP_KEY = `${SAVE_KEY}-backup`;

/** True while the stored save failed to load: writes are blocked until the player wipes or imports (TB-199). */
let loadFailed = false;
/** Whether the stored save failed to load this session, so `writeSave` refuses to write. */
export const saveLoadFailed = (): boolean => loadFailed;
/** Wipe or import: the player chose to replace the unreadable save, so writes resume. */
export function clearLoadFailed(): void { loadFailed = false; }

/** The stored save, migrated to the current version, or null when there is none or localStorage throws. A save that fails to
 *  parse or migrate also returns null, but first sets the load-failed flag and copies the raw string to `SAVE_BACKUP_KEY`.
 *  Never throws. */
export function readSave(): Save | null {
  let raw: string | null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { return null; }
  if (!raw) return null;
  try { return migrate(JSON.parse(raw)); } catch {
    loadFailed = true;
    try { localStorage.setItem(SAVE_BACKUP_KEY, raw); } catch { /* the original stays under SAVE_KEY; writes are blocked */ }
    return null;
  }
}
/** The stored save parsed and migrated but could not be loaded (TB-216b): same as a failed read, back it up and block writes. */
export function markLoadFailed(): void {
  loadFailed = true;
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) localStorage.setItem(SAVE_BACKUP_KEY, raw); } catch { /* writes are blocked */ }
}
/** Writes the save as JSON under `SAVE_KEY`. Returns false without writing while the load-failed flag is set, or when
 *  localStorage throws (quota, private mode); true on success. */
export function writeSave(s: Save): boolean {
  if (loadFailed) return false;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
/** Removes the stored save and clears the load-failed flag (the player chose a wipe). The backup key is left in place. */
export function clearSave(): void { loadFailed = false; try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

/** The save as a base64 string of its UTF-8 JSON, for Settings › Export. Pure: writes nothing. */
export const exportSave = (s: Save): string => btoa(unescape(encodeURIComponent(JSON.stringify(s))));
/** Decodes an export string (surrounding whitespace trimmed) and migrates it. Throws on bad base64 (`atob`), bad UTF-8 or JSON,
 *  or anything `migrate` rejects. Writes nothing; the caller (`GameController.importSave`) loads and saves it. */
export function importSave(str: string): Save { return migrate(JSON.parse(decodeURIComponent(escape(atob(str.trim()))))); }
