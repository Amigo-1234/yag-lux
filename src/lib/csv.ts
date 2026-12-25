/** Cells starting with = + - @ are quoted with an apostrophe so spreadsheets never run them as formulas. */
const cell = (v: unknown) => { let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows: Record<string, unknown>[], cols: string[]) => [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]; let cur = "", q = false; const t = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ",") { rows.at(-1)!.push(cur); cur = ""; } else if (c === "\n") { rows.at(-1)!.push(cur); cur = ""; rows.push([]); } else if (c !== "\r") cur += c; }
  rows.at(-1)!.push(cur); const [head, ...body] = rows.filter((r) => r.some((x) => x.trim())); return head ? body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), r[i] ?? ""]))) : [];
}
