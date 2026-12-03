/** Reads the owner docs for the doc-to-data parity tests (intake:testing-features). */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The text of `docs/<name>` in this repo. */
export function readDoc(name: string): string {
  return readFileSync(fileURLToPath(new URL(`../../../docs/${name}`, import.meta.url)), 'utf8');
}

/** The cells of a markdown table row, trimmed; null for a line that is not a table row or is the `---` divider. */
export function cells(line: string): string[] | null {
  if (!line.startsWith('|')) return null;
  const c = line.split('|').slice(1, -1).map((x) => x.trim());
  return c[0]?.startsWith('---') ? null : c;
}

/** Every row of every table whose header row passes `isHeader`, keyed by lower-cased header names. */
export function tableRows(md: string, isHeader: (header: string[]) => boolean): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  let hdr: string[] | null = null;
  for (const line of md.split(/\r?\n/)) {
    if (!line.startsWith('|')) { hdr = null; continue; }
    const c = cells(line);
    if (!c) continue;
    if (!hdr) { const h = c.map((x) => x.toLowerCase()); hdr = isHeader(h) ? h : []; continue; }
    if (hdr.length) rows.push(Object.fromEntries(hdr.map((h, i) => [h, c[i] ?? ''])));
  }
  return rows;
}
