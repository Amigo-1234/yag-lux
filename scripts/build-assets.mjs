// Builds web assets from the untouched originals in /yag-images.
// Cutouts come from macOS Vision (scripts/cutout.swift); garments are never redrawn or recoloured.
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const SRC = "yag-images", CUT = ".data/cut", OUT = "public/products";
for (const d of [CUT, OUT, "public/brand"]) mkdirSync(d, { recursive: true });
const src = (id) => `${SRC}/${id.startsWith("PHOTO") ? "" : "snaptik-app-"}${id}.jpg`;

// id, output name, kind
const JOBS = [
  ["7698304852107005202-slide-1", "contour-indigo", "stack"],
  ["7698304852107005202-slide-2", "contour-red", "stack"],
  ["7698304852107005202-slide-3", "contour-black", "stack"],
  ["7701823496795688199-slide-2", "acid-stripe-blue", "stack"],
  ["7701498999454534920-slide-2", "win-or-die-black-stone", "pair"],
  ["7702411809919126802-slide-2", "patchwork-denim", "pair"],
  ["7702411809919126802-slide-3", "win-or-die-cream-orange", "pair"],
  ["7702411809919126802-slide-4", "win-or-die-olive", "pair"],
  ["7702411809919126802-slide-5", "win-or-die-royal", "pair"],
  ["7702411809919126802-slide-6", "win-or-die-burgundy", "pair"],
  ["7702411809919126802-slide-8", "cargo-desert-camo", "pair"],
  ["7702411809919126802-slide-9", "win-or-die-navy-sky", "pair"],
  ["7702411809919126802-slide-10", "win-or-die-black-red", "pair"],
  ["7702411809919126802-slide-11", "win-or-die-pink", "pair"],
  ["7716343391600119048-slide-1", "bubble-jacket-green", "one"],
  ["7716343391600119048-slide-2", "bubble-flares-green", "one"],
  ["7716343391600119048-slide-3", "bubble-flares-checker", "one"],
  ["7716343391600119048-slide-4", "bubble-jacket-checker", "one"],
  ["7700722306158480648-slide-1", "snapback", "caps"],
  ["PHOTO-2026-12-25-17-24-05 7", "win-or-die-grey-charcoal", "pair"],
  ["PHOTO-2026-12-25-17-24-04 2", "win-or-die-grey-black", "pair", { clearBelow: 0 }],
  // screenshots with black bars: crop to the picture, then clear the white between hem and waistband and between the legs
  ["PHOTO-2026-12-25-17-24-06 8", "woodland-camo", "stack", { crop: [312, 978], clear: [[0, 740, 396, 400], [340, 412, 560, 978]] }],
  ["PHOTO-2026-12-25-17-24-06 9", "woodland-camo-back", "one", { crop: [312, 978], clear: [[340, 412, 560, 978]] }],
  ["PHOTO-2026-12-25-17-23-59 2", "raglan-crop-black-white", "one"],
  ["PHOTO-2026-12-25-17-23-58 2", "script-long-sleeve-white", "one"],
  ["PHOTO-2026-12-25-17-23-59", "studded-flares-black", "one"],
  ["PHOTO-2026-12-25-17-29-28", "worldwide-polo-white-black", "one"],
  ["PHOTO-2026-12-25-17-29-32", "v-neck-white-navy", "one"],
  ["PHOTO-2026-12-25-17-24-06", "portrait-tee-black", "one"],
  ["PHOTO-2026-12-25-17-24-06 5", "portrait-tee-white", "one"],
];

const rgba = async (f) => {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
/** Label pixels matching `test` into 4-connected regions. */
function regions(w, h, test) {
  const label = new Int32Array(w * h), out = [], stack = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (label[i] || !test(i)) continue;
    const id = out.length + 1; let top = 0, n = 0, border = false, minY = h, maxY = 0;
    stack[top++] = i; label[i] = id;
    while (top) {
      const p = stack[--top], x = p % w, y = (p / w) | 0; n++;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (!x || !y || x === w - 1 || y === h - 1) border = true;
      for (const q of [x && p - 1, x < w - 1 && p + 1, y && p - w, y < h - 1 && p + w])
        if (q !== false && q !== 0 && !label[q] && test(q)) { label[q] = id; stack[top++] = q; }
    }
    out.push({ id, n, border, minY, maxY });
  }
  return { label, out };
}
function clean(img, raw, { fill = true, clearBelow, gap, clear = [] } = {}) {
  const { data, w, h } = img;
  for (const [x0, x1, y0, y1] of clear) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; if (Math.min(raw.data[i], raw.data[i + 1], raw.data[i + 2]) > 225) data[i + 3] = 0; }
  if (clearBelow) for (let y = clearBelow; y < h; y++) for (let x = 0; x < 726; x++) data[(y * w + x) * 4 + 3] = 0;
  if (gap) { // clear backdrop showing between jacket hem and waistband
    const isBg = (i) => { const y = (i / w) | 0; if (y < gap[0] || y > gap[1]) return false;
      const r = raw.data[i * 4], g = raw.data[i * 4 + 1], b = raw.data[i * 4 + 2];
      return Math.min(r, g, b) > gap[2] && Math.max(r, g, b) - Math.min(r, g, b) < gap[3]; };
    const { label, out } = regions(w, h, (i) => isBg(i) || data[i * 4 + 3] < 40);
    const outside = new Set(out.filter((o) => o.border || o.n > 900).map((o) => o.id));
    for (let i = 0; i < w * h; i++) if (outside.has(label[i])) data[i * 4 + 3] = 0;
  }
  if (fill) { // restore original pixels where the mask punched holes inside a garment
    const { label, out } = regions(w, h, (i) => data[i * 4 + 3] < 250);
    const holes = new Set(out.filter((o) => !o.border).map((o) => o.id));
    for (let i = 0; i < w * h; i++) if (holes.has(label[i])) { for (let c = 0; c < 3; c++) data[i * 4 + c] = raw.data[i * 4 + c]; data[i * 4 + 3] = 255; }
  }
  // tighten the soft edge so no backdrop halo survives
  for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.min(255, (data[i] - 110) * 2));
  return img;
}
function split(img) { // largest components, ordered top to bottom
  const { data, w, h } = img;
  const { label, out } = regions(w, h, (i) => data[i * 4 + 3] > 20);
  return out.sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.minY - b.minY).map(({ id }) => {
    const d = Buffer.from(data);
    for (let i = 0; i < w * h; i++) if (label[i] !== id) d[i * 4 + 3] = 0;
    return { data: d, w, h };
  });
}
const biggest = (img) => { const { label, out } = regions(img.w, img.h, (i) => img.data[i * 4 + 3] > 20);
  const id = out.sort((a, b) => b.n - a.n)[0].id; for (let i = 0; i < img.w * img.h; i++) if (label[i] !== id) img.data[i * 4 + 3] = 0; return img; };

const manifest = {};
async function save(img, name) {
  const buf = await sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
  const info = await sharp(buf).webp({ quality: 88, alphaQuality: 95, effort: 5 }).toFile(`${OUT}/${name}.webp`);
  manifest[name] = { w: info.width, h: info.height };
  return { buf, w: info.width, h: info.height };
}
/** Top above bottoms on a 4:5 transparent canvas: used for thumbnails and share images. */
async function compose(top, bottom, name) {
  const W = 1000, H = 1250, s = Math.min((H - 40) / (top.h + bottom.h * 0.985), (W - 40) / Math.max(top.w, bottom.w));
  const r = async (p) => sharp(p.buf).resize(Math.round(p.w * s)).png().toBuffer({ resolveWithObject: true });
  const [t, b] = [await r(top), await r(bottom)];
  const y0 = Math.round((H - (t.info.height + b.info.height * 0.985)) / 2);
  await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } }).composite([
    { input: b.data, left: Math.round((W - b.info.width) / 2), top: y0 + t.info.height - Math.round(b.info.height * 0.015) },
    { input: t.data, left: Math.round((W - t.info.width) / 2), top: y0 },
  ]).webp({ quality: 86 }).toFile(`${OUT}/${name}.webp`);
  manifest[name] = { w: W, h: H };
}

if (!existsSync(".data/cutout")) execFileSync("swiftc", ["-O", "scripts/cutout.swift", "-o", ".data/cutout"]);
await Promise.all(JOBS.map(async ([id, name, kind, opt = {}]) => {
  let input = src(id);
  if (opt.crop) { input = `${CUT}/${id}-input.png`; await sharp(src(id)).extract({ left: 0, top: opt.crop[0], width: 740, height: opt.crop[1] }).png().toFile(input); }
  if (!existsSync(`${CUT}/${id}-1.png`)) execFileSync(".data/cutout", [input, `${CUT}/${id}`]);
  const raw = await rgba(input);
  const cut = (n) => rgba(`${CUT}/${id}-${n}.png`);
  const photo = await sharp(input).webp({ quality: 84 }).toFile(`${OUT}/${name}-photo.webp`);
  manifest[`${name}-photo`] = { w: photo.width, h: photo.height };
  if (kind === "one") await save(biggest(clean(await cut(1), raw, { clear: opt.clear, fill: !opt.clear })), name);
  if (kind === "pair") {
    const top = await save(biggest(clean(await cut(1), raw)), `${name}-top`);
    const bottom = await save(biggest(clean(await cut(2), raw, { clearBelow: opt.clearBelow ?? 682 })), `${name}-bottom`);
    await compose(top, bottom, `${name}-set`);
  }
  if (kind === "stack") {
    const gap = opt.clear ? undefined : name.startsWith("acid") ? [855, 915, 105, 30] : [672, 716, 110, 110];
    const [a, b] = split(clean(await cut(1), raw, { gap, clear: opt.clear, fill: false }));
    await compose(await save(a, `${name}-top`), await save(b, `${name}-bottom`), `${name}-set`);
  }
  if (kind === "caps") for (const [n, label] of [[1, "white-blue-front"], [2, "black-red-front"], [3, "white-blue-side"], [4, "black-red-side"], [5, "white-blue-back"], [6, "black-red-back"]])
    await save(biggest(clean(await cut(n), raw, { fill: n !== 5 })), `${name}-${label}`);
}));

// Brand patch, lifted from the front of the black cap by flooding inwards to its white outline.
{
  const box = { left: 236, top: 182, width: 164, height: 134 }, k = 4;
  const { data, info } = await sharp(src("7700722306158480648-slide-1")).extract(box).resize(box.width * k, null, { kernel: "lanczos3" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, lum = (i) => Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const { label, out } = regions(w, h, (i) => lum(i) < 128);
  const bg = new Set(out.filter((o) => o.border).map((o) => o.id));
  for (let i = 0; i < w * h; i++) if (bg.has(label[i])) data[i * 4 + 3] = 0;
  const patch = biggest({ data, w, h });
  const png = await sharp(patch.data, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 1 }).blur(0.6).png().toBuffer();
  await sharp(png).resize({ height: 220 }).webp({ quality: 92 }).toFile("public/brand/yl-patch.webp");
  await sharp(png).resize({ height: 220 }).png().toFile("public/brand/yl-patch.png");
  const icon = (s, f) => sharp(png).resize(Math.round(s * 0.84), Math.round(s * 0.84), { fit: "contain", background: "#0000" }).toBuffer()
    .then((b) => sharp({ create: { width: s, height: s, channels: 4, background: "#090909" } }).composite([{ input: b }]).png({ palette: true, quality: 90 }).toFile(f));
  mkdirSync("src/app", { recursive: true });
  await icon(64, "src/app/icon.png"); await icon(180, "src/app/apple-icon.png"); await icon(192, "public/brand/icon-192.png"); await icon(512, "public/brand/icon-512.png");
}
writeFileSync("scripts/asset-manifest.json", JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 1));
console.log(Object.keys(manifest).length, "assets");

// Social sharing card: four real sets on their stage colours.
{
  const looks = [["win-or-die-black-red-set", "#FF4A3D"], ["acid-stripe-blue-set", "#F3E04B"], ["contour-indigo-set", "#B9A6FF"], ["win-or-die-royal-set", "#9DB7F5"]];
  const cells = await Promise.all(looks.map(async ([n, background], i) => ({ left: i * 300, top: 0, input: await sharp({ create: { width: 300, height: 630, channels: 3, background } }).composite([{ input: await sharp(`${OUT}/${n}.webp`).resize({ height: 560 }).extract({ left: 74, top: 0, width: 300, height: 560 }).toBuffer(), top: 35, left: 0 }]).png().toBuffer() })));
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#090909" } }).composite(cells).jpeg({ quality: 84 }).toFile("public/brand/share.jpg");
}
