export type Img = { url: string; alt: string; w: number; h: number; kind: "cutout" | "set" | "top" | "bottom" | "cap" | "photo" };
export type Variant = { id: string; part: "whole" | "top" | "bottom"; size: string; price: number | null; max: number; low: boolean };
export type Colour = { id: string; name: string; slug: string; hex: string; hex2: string | null; stage: string; images: Img[]; variants: Variant[] };
export type ProductCard = {
  id: string; slug: string; name: string; description: string; price_minor: number | null; compare_at_minor: number | null;
  price_status: "unconfirmed" | "demo" | "confirmed"; set_mode: "single" | "together" | "split_sizes"; featured: boolean; is_new: boolean;
  release_at: Date | string | null; created_at: Date | string; status: string; category: { slug: string; name: string } | null; colours: Colour[];
};
export type SizeChart = { id: string; name: string; columns: string[]; rows: { size: string; values: (number | null)[] }[]; how_to_measure: string; fit_notes: string };
export type ProductDetail = ProductCard & { materials: string; fit: string; care: string; video_url: string | null; tags: string[]; size_chart: SizeChart | null };
export type BagLine = {
  id: string; variantId: string; bottomVariantId: string | null; quantity: number; saved: boolean; productId: string; slug: string; name: string; colour: string; colourSlug: string; stage: string;
  size: string; image: string | null; unitMinor: number | null; priceStatus: string; max: number; purchasable: boolean; issue: string | null;
  collectionIds: string[]; weightGrams: number | null; sku: string;
};
export type Bag = { lines: BagLine[]; saved: BagLine[]; count: number; subtotalMinor: number; discountMinor: number; freeShipping: boolean; coupon: { code: string; error: string | null } | null; wishlist: string[] };
export type ActionResult<T = unknown> = { ok: true; message?: string; data?: T } | { ok: false; error: string; fields?: Record<string, string> };
