import type { Metadata } from "next";
import { saveContent } from "@/app/actions/admin";
import { Box, Head } from "@/components/admin/bits";
import { MediaField } from "@/components/admin/client";
import { ActionForm, Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { getContent } from "@/lib/settings";
export const metadata: Metadata = { title: "Pages and text" };
export default async function ContentPage() {
  await requireStaff("content"); const c = await getContent(), p = { className: "max-w-2xl space-y-4", hideOnDone: false, submit: "Save" };
  const area = (name: string, label: string, v: string, rows = 6, hint?: string) => <Field label={label} name={name} hint={hint} area={rows} defaultValue={v} maxLength={20000} />;
  return <><Head title="Pages and text" note="Changes go live as soon as you save. Links and sections with no text stay hidden." /><div className="space-y-12">
    <Box title="Announcement bar"><ActionForm {...p} action={saveContent.bind(null, "announcement")}><Field label="Text" name="text" defaultValue={c.announcement.text} maxLength={120} /><Field label="Link (optional)" name="href" defaultValue={c.announcement.href} placeholder="/shop" /><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="enabled" defaultChecked={c.announcement.enabled} className="size-5 accent-ink" />Show it</label></ActionForm></Box>
    <Box title="Homepage opening"><ActionForm {...p} action={saveContent.bind(null, "hero")}><Field label="Headline" name="headline" defaultValue={c.hero.headline} required maxLength={60} /><Field label="Line underneath" name="sub" defaultValue={c.hero.sub} maxLength={200} /><div className="grid gap-4 sm:grid-cols-2"><Field label="Button text" name="cta_label" defaultValue={c.hero.cta_label} maxLength={40} /><Field label="Button link" name="cta_href" defaultValue={c.hero.cta_href} /></div><MediaField name="image_url" label="Campaign photo" value={c.hero.image_url ?? null} hint="Shows as a full-width band under the opening" /><MediaField name="video_url" label="Campaign video" value={c.hero.video_url ?? null} video hint="MP4, up to 40 MB. Plays without sound." /></ActionForm></Box>
    <Box title="About"><ActionForm {...p} action={saveContent.bind(null, "about")}><Field label="Title" name="title" defaultValue={c.about.title} maxLength={80} />{area("body", "Story", c.about.body, 8)}</ActionForm></Box>
    <Box title="Community section"><ActionForm {...p} action={saveContent.bind(null, "community")}><Field label="Title" name="title" defaultValue={c.community.title} maxLength={80} />{area("body", "Text", c.community.body, 3)}</ActionForm></Box>
    <Box title="Policies"><ActionForm {...p} action={saveContent.bind(null, "policies")}>{area("shipping", "Delivery", c.policies.shipping)}{area("returns", "Returns and exchanges", c.policies.returns)}{area("terms", "Terms", c.policies.terms)}{area("privacy", "Privacy", c.policies.privacy)}</ActionForm></Box></div></>;
}
