// Development seed. Prices marked `quoted` came from the client (Dec 2026). A product without a price shows "Price on request".
// Sizes, stock and delivery rates are still DEMO values and are flagged as such in the database.
// npm run db:seed            fills an empty database
// npm run db:seed -- --reset wipes catalogue, orders and content first (refused once the store is live)
import { readFileSync } from "node:fs";
import { connect } from "./db.mjs";
const size = JSON.parse(readFileSync("scripts/asset-manifest.json", "utf8"));
const naira = (n) => n * 100;

export const CATEGORIES = [
  ["two-piece-sets", "Two-Piece Sets", "Matching tops and bottoms, designed as one fit.", "/products/win-or-die-royal-set.webp", "#9DB7F5"],
  ["tracksuits", "Tracksuits", "Contour-lined zip tops with wide-leg pants.", "/products/contour-indigo-set.webp", "#B9A6FF"],
  ["tops", "Tops", "Tees, a polo and a long sleeve, all with YAGLUX up front.", "/products/worldwide-polo-white-black.webp", "#F7A6C4"],
  ["jackets", "Jackets", "Panelled jackets with the bubble YAGLUX logo.", "/products/bubble-jacket-checker.webp", "#7FCF9A"],
  ["bottoms", "Bottoms", "Flared, panelled, made to be seen.", "/products/bubble-flares-green.webp", "#C4F06A"],
  ["caps", "Caps", "Snapbacks with embroidery on every side.", "/products/snapback-black-red-side.webp", "#FF4A3D"],
];
export const COLLECTIONS = [
  ["win-or-die", "Win or Die", "Nobody cares unless you win or die.", "The statement set. Patched, printed and panelled, with YAGLUX down both sleeves.", "/products/win-or-die-black-red-photo.webp", "#FF4A3D", true],
  ["contour", "Contour", "One line, all the way round.", "Tracksuits drawn with a single white contour line.", "/products/contour-black-photo.webp", "#E4E4DF", false],
  ["bubble", "Bubble Logo", "Wave panels, puffed logo.", "Jackets and flares cut from curved panels and finished with the bubble logo.", "/products/bubble-jacket-green-photo.webp", "#C4F06A", false],
];
const S = ["S", "M", "L", "XL"];
export const PRODUCTS = [
  { slug: "win-or-die-set", name: "Win or Die Set", cat: "two-piece-sets", col: ["win-or-die"], price: 80000, /* awaiting final confirmation */ mode: "together", featured: true, sizes: S, asset: "win-or-die",
    desc: "Zip hoodie and flared pants with contrast panels. “Nobody cares unless you win or die” across the chest and thigh, YAGLUX down both sleeves, and a full set of patches.",
    tags: ["hoodie", "flared", "patches", "matching set", "zip"], colours: [
      ["Royal Blue", "royal", "#0B2A8A", "#F2F2EE", "#9DB7F5"], ["Black / Red", "black-red", "#111111", "#D81E1E", "#FF4A3D"],
      ["Olive", "olive", "#363D22", "#C8B998", "#C9CF8E"], ["Pink", "pink", "#E9A3B5", "#F3EEE4", "#F0668C"],
      ["Cream / Orange", "cream-orange", "#EFE9DD", "#EE9510", "#FFA21F"], ["Navy / Sky", "navy-sky", "#0E1430", "#8DBDE8", "#8FCBF2"],
      ["Burgundy", "burgundy", "#551019", "#E2D8C6", "#F2A7A0"], ["Black / Stone", "black-stone", "#121212", "#C9C9C5", "#BFBFBB"],
      ["Grey / Charcoal", "grey-charcoal", "#B9B9B9", "#38383A", "#FFC2B5"], ["Grey / Black", "grey-black", "#A3A3A5", "#232325", "#F6B94A"]] },
  { slug: "win-or-die-patchwork-set", name: "Win or Die Patchwork Set", cat: "two-piece-sets", col: ["win-or-die"], price: 90000, quoted: true, mode: "together", featured: true, sizes: S, asset: "patchwork",
    desc: "The Win or Die set in a patchwork denim look, with frayed blocks along the sleeves and hems.", tags: ["denim", "patchwork", "flared", "hoodie", "blue"],
    colours: [["Washed Blue", "denim", "#33506F", "#D9D5CB", "#B7C6D6"]] },
  { slug: "win-or-die-cargo-set", name: "Win or Die Cargo Set", cat: "two-piece-sets", col: ["win-or-die"], price: null, mode: "together", featured: false, sizes: S, asset: "cargo",
    desc: "Desert camo zip hoodie with matching cargo flares. Side pockets, drawcord waist, statement print on the leg.", tags: ["camo", "cargo", "hoodie", "brown"],
    colours: [["Desert Camo", "desert-camo", "#B79A74", "#6E4E35", "#A9B59A"]] },
  { slug: "contour-tracksuit", name: "Contour Tracksuit", cat: "tracksuits", col: ["contour"], price: 60000, quoted: true, mode: "together", featured: true, sizes: S, asset: "contour",
    desc: "Funnel-neck zip top and wide-leg pants, traced with white contour lines. YL patch on the chest and hip, toggles at the hem.", tags: ["tracksuit", "zip", "wide leg", "joggers"],
    colours: [["Indigo", "indigo", "#2E0A96", null, "#B9A6FF"], ["Red", "red", "#9B0A05", null, "#FFC2B5"], ["Black", "black", "#090909", null, "#E4E4DF"]] },
  { slug: "acid-stripe-set", name: "Acid Stripe Set", cat: "two-piece-sets", col: [], price: null, mode: "together", featured: true, sizes: S, asset: "acid-stripe",
    desc: "Collared zip jacket and stacked pants in a two-tone blue stripe. Studded collar and waistband, graffiti YAGLUX logo.", tags: ["jacket", "stacked", "blue", "studs", "graffiti"],
    colours: [["Electric Blue", "blue", "#3A4BD0", "#35C8E0", "#F3E04B"]] },
  { slug: "bubble-logo-jacket", name: "Bubble Logo Jacket", cat: "jackets", col: ["bubble"], price: 120000, quoted: true, mode: "single", featured: true, sizes: S, asset: "bubble-jacket", one: true,
    desc: "Collared zip jacket with curved panels and an oversized bubble YAGLUX logo across the chest.", tags: ["jacket", "zip", "collar", "panelled"],
    colours: [["Green", "green", "#3B8A44", "#173F2E", "#C4F06A"], ["Green / Checker", "checker", "#173F2E", "#F4F4F0", "#7FCF9A"]] },
  { slug: "bubble-logo-flares", name: "Bubble Logo Flares", cat: "bottoms", col: ["bubble"], price: null, mode: "single", featured: false, sizes: S, asset: "bubble-flares", one: true,
    desc: "Flared pants with wave panels down both legs and the bubble logo at the hip.", tags: ["pants", "flared", "trousers", "panelled"],
    colours: [["Green", "green", "#3B8A44", "#173F2E", "#C4F06A"], ["Black / Checker", "checker", "#111111", "#F4F4F0", "#7FCF9A"]] },
  { slug: "no-hustle-snapback", name: "No Hustle Snapback", cat: "caps", col: [], price: 50000, quoted: true, mode: "single", featured: true, sizes: ["One size"], asset: "snapback", cap: true,
    desc: "YL patch on the front, dice and dollar on the side, flames over the back. “No hustle, no reward.”", tags: ["cap", "hat", "snapback", "embroidered", "flames"],
    colours: [["Black / Red", "black-red", "#1B1B19", "#C81616", "#FF4A3D"], ["White / Blue", "white-blue", "#EDEDED", "#2140A8", "#9DB7F5"]] },
  { slug: "woodland-camo-set", name: "Woodland Camo Set", cat: "two-piece-sets", col: [], price: 65000, quoted: true, fresh: true, mode: "together", featured: true, sizes: S, asset: "woodland", back: true,
    desc: "Short-sleeve collared top and cargo pants in woodland camo, edged with white piping. YAGLUX on the chest, YL patch across the back.", tags: ["camo", "cargo", "short sleeve", "matching set", "green", "brown"],
    colours: [["Woodland Camo", "camo", "#4B5A22", "#D2B184", "#F39A4A"]] },
  { slug: "worldwide-polo", name: "Worldwide Polo", cat: "tops", col: [], price: 35000, quoted: true, fresh: true, mode: "single", featured: true, sizes: S, asset: "worldwide-polo", one: true,
    desc: "White polo with black raglan sleeves and collar. YAGLUX Worldwide across the front, YL patch on the chest.", tags: ["polo", "collar", "short sleeve", "raglan"],
    colours: [["White / Black", "white-black", "#EEEEEE", "#222222", "#FF4A3D"]] },
  { slug: "v-neck-baby-tee", name: "V-Neck Baby Tee", cat: "tops", col: [], price: 20000, quoted: true, fresh: true, mode: "single", featured: false, sizes: S, asset: "v-neck", one: true,
    desc: "Shaped white tee with a navy V-neck, navy side stripes and YAGLUX across the front.", tags: ["tee", "t-shirt", "baby tee", "v neck", "short sleeve", "blue"],
    colours: [["White / Navy", "white-navy", "#F2F2F2", "#16244F", "#9DB7F5"]] },
  { slug: "studded-flares", name: "Studded Flares", cat: "bottoms", col: [], price: 50000, quoted: true, fresh: true, mode: "single", featured: true, sizes: S, asset: "studded-flares", one: true,
    desc: "Black flared pants with gold-tone studs along the pockets and down both sides. Gold YL logo at the hip.", tags: ["pants", "flared", "trousers", "studs", "gold"],
    colours: [["Black", "black", "#0B0B0C", "#C79A3B", "#F2C230"]] },
  { slug: "raglan-crop-tee", name: "Raglan Crop Tee", cat: "tops", col: [], price: 20000, quoted: true, fresh: true, mode: "single", featured: true, sizes: S, asset: "raglan-crop", one: true,
    desc: "Cropped black tee with white raglan sleeves and the oval YAGLUX badge.", tags: ["tee", "t-shirt", "crop", "cropped", "short sleeve"],
    colours: [["Black / White", "black-white", "#0B0B0B", "#F4F4F4", "#F7A6C4"]] },
  { slug: "script-long-sleeve", name: "Script Long Sleeve", cat: "tops", col: [], price: 30000, quoted: true, fresh: true, mode: "single", featured: false, sizes: S, asset: "script-long-sleeve", one: true,
    desc: "White long sleeve with a wide cuff and Yaglux written up one side in black script.", tags: ["long sleeve", "tee", "script", "wide sleeve"],
    colours: [["White", "white", "#EFF1F0", null, "#FF8A5C"]] },
  { slug: "portrait-tee", name: "Portrait Tee", cat: "tops", col: [], price: null, fresh: true, mode: "single", featured: false, sizes: S, asset: "portrait-tee", one: true,
    desc: "Boxy tee with a large YAG LUX portrait print on the front.", tags: ["tee", "t-shirt", "graphic", "print", "short sleeve", "oversized"],
    colours: [["Black", "black", "#111111", null, "#F2C230"], ["White", "white", "#F4F4F4", null, "#7FCF9A"]] },
];

export async function seed(sql, { reset = false } = {}) {
  const [{ n }] = await sql`select count(*)::int n from products`;
  if (n && !reset) { console.log("Catalogue already has products. Use --reset to start over."); return; }
  if (reset) {
    const [store] = await sql`select value from settings where key = 'store'`;
    if (store?.value.mode === "live") throw new Error("Refusing to reset a live store.");
    await sql`truncate categories, collections, size_charts, products, orders, coupons, shipping_zones, lookbook_entries, faqs, content, settings, emails, enquiries, newsletter_subscribers, payment_events, carts, wishlist_items, rate_limits, audit_logs restart identity cascade`;
  }
  await sql.begin(async (tx) => {
    const cat = {}, col = {}, prod = {}, colour = {};
    for (const [i, [slug, name, description, image_url, stage_hex]] of CATEGORIES.entries())
      cat[slug] = (await tx`insert into categories ${tx({ slug, name, description, image_url, stage_hex, sort: i })} returning id`)[0].id;
    for (const [i, [slug, name, tagline, description, image_url, stage_hex, featured]] of COLLECTIONS.entries())
      col[slug] = (await tx`insert into collections ${tx({ slug, name, tagline, description, image_url, stage_hex, featured, sort: i })} returning id`)[0].id;

    for (const [i, p] of PRODUCTS.entries()) {
      const search_text = [p.name, p.desc, CATEGORIES.find((c) => c[0] === p.cat)[1], ...p.tags, ...p.colours.map((c) => c[0])].join(" ").toLowerCase();
      const [{ id }] = await tx`insert into products ${tx({ slug: p.slug, name: p.name, description: p.desc, category_id: cat[p.cat], status: "active", price_minor: p.price == null ? null : naira(p.price), price_status: p.price == null ? "unconfirmed" : p.quoted ? "confirmed" : "demo",
        created_at: new Date(Date.now() - (p.fresh ? 0 : 864e5)), // "New in" leads with the latest pieces
        set_mode: p.mode, featured: p.featured, tags: p.tags, sort: i, search_text })} returning id`;
      prod[p.slug] = id;
      for (const c of p.col) await tx`insert into product_collections ${tx({ product_id: id, collection_id: col[c] })}`;
      for (const [j, [name, slug, hex, hex2, stage_hex]] of p.colours.entries()) {
        const [{ id: cid }] = await tx`insert into product_colours ${tx({ product_id: id, name, slug, hex, hex2, stage_hex, sort: j })} returning id`;
        colour[`${p.slug}/${slug}`] = cid;
        const base = `${p.asset}-${slug}`;
        const shots = p.cap ? [["front", "cap", "front"], ["side", "cutout", "side"], ["back", "cutout", "back"]]
          : p.one ? [["", p.cat === "bottoms" ? "bottom" : "top", "front"], ["photo", "photo", "product photo"]]
          : [["set", "set", "full set"], ["top", "top", "top"], ["bottom", "bottom", "bottoms"], ...(p.back ? [["back", "cutout", "back"]] : []), ["photo", "photo", "product photo"]];
        for (const [k, [suffix, kind, label]] of shots.entries()) {
          const key = suffix ? `${base}-${suffix}` : base, d = size[key];
          if (!d) throw new Error(`missing asset ${key}`);
          await tx`insert into product_images ${tx({ product_id: id, colour_id: cid, url: `/products/${key}.webp`, alt: `${p.name} in ${name}, ${label}`, width: d.w, height: d.h, kind, sort: k })}`;
        }
        for (const [k, s] of p.sizes.entries()) {
          const stock = slug === "olive" && s === "S" || slug === "red" && s === "XL" ? 0 : 12;
          const sku = `YL-${p.slug.split("-").map((w) => w[0]).join("")}-${slug}-${s === "One size" ? "OS" : s}`.toUpperCase();
          const [{ id: vid }] = await tx`insert into variants ${tx({ product_id: id, colour_id: cid, size: s, sku, stock, stock_status: "demo", sort: k })} returning id`;
          if (stock) await tx`insert into inventory_movements ${tx({ variant_id: vid, delta: stock, stock_after: stock, reason: "seed", note: "Demo stock, not a real count" })}`;
        }
      }
    }
    const rel = (a, b) => tx`insert into product_relations (product_id, related_id) values (${prod[a]}, ${prod[b]}), (${prod[b]}, ${prod[a]})`;
    await rel("bubble-logo-jacket", "bubble-logo-flares"); await rel("win-or-die-set", "no-hustle-snapback"); await rel("portrait-tee", "studded-flares");

    const zone = async (name, countries, states, sort, methods, active = true) => {
      const [{ id }] = await tx`insert into shipping_zones ${tx({ name, countries, states, sort, active })} returning id`;
      for (const [i, m] of methods.entries()) await tx`insert into shipping_methods ${tx({ zone_id: id, sort: i, rate_status: "demo", ...m })}`;
    };
    await zone("Lagos", ["NG"], ["Lagos"], 0, [{ name: "Standard delivery", rate_minor: naira(3500) }, { name: "Express delivery", kind: "express", rate_minor: naira(6000) }]);
    await zone("Rest of Nigeria", ["NG"], [], 1, [{ name: "Standard delivery", rate_minor: naira(6000) }]);
    await zone("West Africa", ["GH", "BJ", "TG", "CI", "SN"], [], 2, [{ name: "International delivery", rate_minor: naira(35000) }]);
    await zone("UK, US and Canada", ["GB", "US", "CA"], [], 3, [{ name: "International delivery", rate_minor: naira(60000) }]);

    await tx`insert into coupons ${tx([
      { code: "PREVIEW10", kind: "percent", value: 10 }, { code: "SHIPFREE", kind: "free_shipping", value: 0 },
    ])}`;

    const look = async (slug, title, caption, stage_hex, sort, img, spots = []) => {
      const [{ id }] = await tx`insert into lookbook_entries ${tx({ slug, title, caption, stage_hex, sort, shoppable: spots.length > 0, image_url: img.one ?? null, image_top_url: img.top ?? null, image_bottom_url: img.bottom ?? null })} returning id`;
      for (const [p, c, x, y] of spots) await tx`insert into lookbook_hotspots ${tx({ entry_id: id, product_id: prod[p], colour_id: colour[`${p}/${c}`], x, y })}`;
    };
    const P = (n) => `/products/${n}.webp`;
    await look("green-on-green", "Green on green", "Wave panels from collar to hem.", "#C4F06A", 0, { top: P("bubble-jacket-green"), bottom: P("bubble-flares-green") }, [["bubble-logo-jacket", "green", 62, 22], ["bubble-logo-flares", "green", 57, 68]]);
    await look("checkmate", "Checkmate", "The checker jacket with the checker flares.", "#7FCF9A", 1, { top: P("bubble-jacket-checker"), bottom: P("bubble-flares-checker") }, [["bubble-logo-jacket", "checker", 62, 22], ["bubble-logo-flares", "checker", 57, 68]]);
    await look("acid-stripe", "Acid stripe", "Studs on the collar, stacks at the ankle.", "#F3E04B", 2, { one: P("acid-stripe-blue-set") }, [["acid-stripe-set", "blue", 50, 30]]);
    await look("win-or-die-orange", "Win or die", "Cream and orange, front and centre.", "#FFA21F", 3, { one: P("win-or-die-cream-orange-set") }, [["win-or-die-set", "cream-orange", 50, 30]]);
    await look("contour-indigo", "Contour", "One white line does all the talking.", "#B9A6FF", 4, { one: P("contour-indigo-set") }, [["contour-tracksuit", "indigo", 50, 30]]);
    await look("no-hustle", "No hustle, no reward", "Dice on the side, flames at the back.", "#FF4A3D", 5, { one: P("snapback-black-red-side") }, [["no-hustle-snapback", "black-red", 62, 52]]);
    await look("studs-and-portrait", "Heavy metal", "Gold studs under a full-front print.", "#F2C230", 6, { top: P("portrait-tee-black"), bottom: P("studded-flares-black") }, [["portrait-tee", "black", 62, 22], ["studded-flares", "black", 57, 68]]);
    await look("woodland", "Woodland", "Camo from collar to hem.", "#F39A4A", 7, { one: P("woodland-camo-set") }, [["woodland-camo-set", "camo", 50, 30]]);

    await tx`insert into faqs ${tx([
      { question: "Do I need an account to order?", answer: "No. You can check out as a guest and follow your order with the link in your confirmation email. An account just keeps your orders and addresses in one place.", sort: 0, published: true },
      { question: "How do I track an order?", answer: "Open Track order and enter your order number with the email you used at checkout, or use the tracking link in your order email.", sort: 1, published: true },
      { question: "My size is sold out. What can I do?", answer: "Choose the size on the product page and leave your email. We will write to you once when that exact size and colour is back.", sort: 2, published: true },
      { question: "Do you deliver outside Nigeria?", answer: "Enter your country at checkout to see the delivery options available to you. If yours is not listed, send us a delivery enquiry from the contact page.", sort: 3, published: true },
    ])}`;
    const content = {
      announcement: { enabled: true, text: "Win or Die. Ten colours, one message.", href: "/collections/win-or-die" },
      hero: { headline: "Built to stand out.", sub: "Slide a row or roll the dice. Build the fit, then make it yours.", cta_label: "Shop everything", cta_href: "/shop" },
      about: { title: "Nobody cares unless you win.", body: "YAG LUX makes streetwear that is hard to ignore: loud colour, heavy patchwork, and matching sets designed as one fit.\n\nEvery piece carries the YL mark. Wear the full set or break it up." },
      policies: { shipping: "", returns: "", terms: "", privacy: "We collect the details you give us at checkout (name, email, phone and address) to take payment, deliver your order and answer your questions.\n\nCard details are entered with our payment provider. They never reach our servers and we do not store them.\n\nWe only send marketing email if you ask for it, and every message has an unsubscribe link. Analytics cookies are used only if you accept them.\n\nYou can ask us to delete your account from your account page at any time." },
      community: { title: "Seen on TikTok", body: "New pieces show up there first." },
    };
    const settings = {
      store: { mode: "preview", maintenance: false },
      business: { name: "YAG LUX", email: "Teetoyagi24@gmail.com", phone: "+20 122 756 2336", whatsapp: "+234 902 571 8146", address: "", hours: "" },
      social: { tiktok: "https://www.tiktok.com/@yag_lux", instagram: "https://www.instagram.com/yag_lux.01" },
      commerce: { tax_percent: 0, gift_message_enabled: true, gift_wrap_enabled: false, gift_wrap_minor: 0, reservation_minutes: 30, payment_method: "whatsapp", whatsapp_hold_hours: 24 },
      notifications: { order_email: "Teetoyagi24@gmail.com", low_stock_email: "" },
      launch: { owner_approved: false },
      analytics: { ga_id: "", meta_pixel_id: "", tiktok_pixel_id: "", search_console: "" },
    };
    for (const [key, value] of Object.entries(content)) await tx`insert into content ${tx({ key, value: tx.json(value) })}`;
    for (const [key, value] of Object.entries(settings)) await tx`insert into settings ${tx({ key, value: tx.json(value) })}`;
  });
  console.log("Seeded demo catalogue.");
}
if (import.meta.url === `file://${process.argv[1]}`) { const sql = connect(); try { await seed(sql, { reset: process.argv.includes("--reset") }); } finally { await sql.end(); } }
