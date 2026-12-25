import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { announceCollection, deleteResource, saveResource } from "@/app/actions/admin";
import { Box, Head, lagos } from "@/components/admin/bits";
import { ActButton, MediaField } from "@/components/admin/client";
import { ActionForm, Field } from "@/components/forms";
import { resource, type FieldDef } from "@/lib/admin-resources";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
type P = { params: Promise<{ resource: string; id: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: resource((await params).resource)?.title ?? "Admin" });
const words: Record<string, string> = { percent: "Percent off", fixed: "Amount off", free_shipping: "Free delivery", demo: "Demo", confirmed: "Confirmed" };
const nice = (o: string) => words[o] ?? o.replace(/^./, (c) => c.toUpperCase());
function Input({ d, v, refs }: { d: FieldDef; v: unknown; refs: { id: string; l: string }[] }) {
  const p = { label: d.label, name: d.name, hint: d.hint, required: d.required };
  if (d.readOnly) return <div><p className="font-semibold">{d.label}</p><p className="whitespace-pre-line">{d.type === "ref" ? refs.find((r) => r.id === v)?.l : String(v ?? "") || "None"}{d.name === "email" && !!v && <> <a className="link" href={`mailto:${v}`}>Write to them</a></>}</p></div>;
  switch (d.type) {
    case "bool": return <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name={d.name} defaultChecked={!!v} className="size-5 accent-ink" />{d.label}</label>;
    case "textarea": return <Field {...p} area={5} defaultValue={String(v ?? "")} />;
    case "sizes": return <Field {...p} area={7} defaultValue={((v ?? []) as { size: string; values: (number | null)[] }[]).map((r) => `${r.size}: ${r.values.map((x) => x ?? "").join(", ")}`).join("\n")} />;
    case "select": return <Field {...p} defaultValue={String(v ?? d.options![0])} choices={d.options!.map((o) => [o, nice(o)])} />;
    case "ref": return <Field {...p} defaultValue={String(v ?? "")} choices={[["", d.required ? "Choose one" : "None"], ...refs.map((r): [string, string] => [r.id, r.l])]} />;
    case "image": return <MediaField name={d.name} label={d.label} hint={d.hint} value={v as string | null} />;
    case "colour": return <Field {...p} type="color" className="h-12 w-20" defaultValue={String(v ?? "#D9DAD6")} />;
    case "date": return <Field {...p} type="datetime-local" defaultValue={lagos(v as Date | null)} />;
    case "money": return <Field {...p} inputMode="decimal" defaultValue={v == null ? "" : String((v as number) / 100)} />;
    case "tags": return <Field {...p} defaultValue={((v ?? []) as string[]).join(", ")} />;
    case "number": return <Field {...p} type="number" step="any" min={d.min} max={d.max} defaultValue={v == null ? "" : String(v)} />;
    default: return <Field {...p} defaultValue={String(v ?? "")} />;
  }
}
export default async function Edit({ params }: P) {
  const { resource: key, id } = await params, r = resource(key); if (!r) notFound(); await requireStaff(r.permission); const isNew = id === "new"; if (isNew ? !r.create : !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = isNew ? [Object.fromEntries(r.fields.map((d) => [d.name, d.initial ?? null]))] : await sql`select * from ${sql(r.table)} where id = ${id}`; if (!row) notFound();
  const refs: Record<string, { id: string; l: string }[]> = {}; for (const d of r.fields) if (d.ref) refs[d.name] = await sql<{ id: string; l: string }[]>`select id, ${sql(d.ref.label)} l from ${sql(d.ref.table)} ${d.readOnly ? sql`where id = ${row[d.name]}` : sql``} order by 2`;
  const editable = r.fields.some((d) => !d.readOnly), body = r.fields.map((d) => <Input key={d.name} d={d} v={row[d.name]} refs={refs[d.name] ?? []} />);
  return <><Link className="link" href={`/admin/${key}`}>{r.title}</Link><Head title={isNew ? `New ${r.one}` : String(row.name ?? row.title ?? row.code ?? r.one)} />{editable ? <ActionForm action={saveResource.bind(null, key, isNew ? null : id)} submit="Save" className="max-w-2xl space-y-5" hideOnDone={false}>{body}</ActionForm> : <div className="max-w-2xl space-y-5">{body}</div>}
    {!isNew && key === "collections" && <Box title="Announce it" className="mt-12 max-w-2xl"><p className="mb-4 text-mute">Emails everyone on the newsletter. Nobody gets the same announcement twice.</p><ActButton action={announceCollection.bind(null, id)} label="Send announcement" confirm="Email all subscribers about this collection?" /></Box>}
    {!isNew && r.remove && <div className="mt-12"><ActButton action={deleteResource.bind(null, key, id)} label="Delete" confirm={`Delete this ${r.one} for good?`} btn="link text-red-deep" /></div>}</>;
}
