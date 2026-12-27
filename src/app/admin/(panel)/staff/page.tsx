import type { Metadata } from "next";
import { removeStaff, saveStaff } from "@/app/actions/admin";
import { Box, Head } from "@/components/admin/bits";
import { ActButton } from "@/components/admin/client";
import { ActionForm, Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Staff" };
const ROLE: [string, string, string][] = [["owner", "Owner", "everything, including staff and launch"], ["administrator", "Administrator", "everything except staff and launch"], ["order_manager", "Order manager", "orders, customers and emails"], ["inventory_manager", "Inventory manager", "products and stock"]];
export default async function Staff() {
  const me = await requireStaff("staff"), rows = await sql<{ id: string; email: string; full_name: string; role: string }[]>`select id, email, full_name, role from users where role <> 'customer' and disabled_at is null order by created_at`;
  return <><Head title="Staff" /><div className="grid gap-12 lg:grid-cols-2"><Box title="People with access"><ul>{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"><span><b>{r.full_name || r.email}</b><span className="block break-all text-mute">{r.email}</span><span>{ROLE.find(([k]) => k === r.role)?.[1]}</span></span>{r.id !== me.id && <ActButton action={removeStaff.bind(null, r.id)} label="Remove" confirm={`Remove ${r.full_name || r.email} from the admin?`} />}</li>)}</ul></Box>
    <Box title="Add someone or change a role"><ActionForm action={saveStaff} submit="Save" hideOnDone={false}><Field label="Name" name="full_name" maxLength={120} /><Field label="Email" name="email" type="email" required hint="New people get a temporary password, shown to you once. They can change it under Password in the admin menu." /><Field label="Role" name="role" defaultValue="order_manager" choices={ROLE.map(([k, l]) => [k, l])} /><ul className="text-mute">{ROLE.map(([k, l, d]) => <li key={k}><b>{l}:</b> {d}</li>)}</ul></ActionForm></Box></div></>;
}
