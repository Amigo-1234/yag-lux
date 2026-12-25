import type { Metadata } from "next";
import { importCsv } from "@/app/actions/admin";
import { Box, Head } from "@/components/admin/bits";
import { PriceTable } from "@/components/admin/tables";
import { ActionForm, Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Prices" };
export default async function Prices() {
  await requireStaff("products"); const rows = await sql<{ id: string; name: string; price_minor: number | null; compare_at_minor: number | null; price_status: string }[]>`select id, name, price_minor, compare_at_minor, price_status from products where status <> 'archived' order by sort, name`;
  return <><Head title="Prices" note="Demo prices work only while the store is in preview. Tick “confirmed” once a price is final." /><PriceTable rows={rows.map((r) => ({ id: r.id, name: r.name, price: r.price_minor == null ? "" : String(r.price_minor / 100), compare_at: r.compare_at_minor == null ? "" : String(r.compare_at_minor / 100), confirmed: r.price_status === "confirmed" }))} />
    <Box title="Spreadsheet" className="mt-12 max-w-xl"><p className="mb-4 text-mute">Export, edit the price or stock columns, then import the same file. Rows are matched by SKU. If any row has a problem, nothing changes.</p><a className="btn btn-line mb-6" href="/api/admin/export/products" download>Export CSV</a><ActionForm action={importCsv} submit="Import CSV" hideOnDone={false}><Field label="CSV file" name="file" type="file" accept=".csv,text/csv" required /></ActionForm></Box></>;
}
