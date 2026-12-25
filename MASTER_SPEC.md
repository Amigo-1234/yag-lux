# Spec summary

The working summary of the client brief and the decisions made while building.

## Goal

A complete, production-ready streetwear store for YAG LUX in Nigeria, priced in naira, that staff can run from a phone.

## Rules that do not bend

- No invented facts: prices, stock, reviews, materials, measurements, addresses and phone numbers come from the client.
- Garments are shown as photographed. Backgrounds may change; the clothes may not.
- An order is paid only after server-side verification, never because a browser was redirected.
- Every admin action checks permission on the server.
- Live payments, deployment and spending money each need the owner's approval.

## Design

- **The idea:** each colour of a garment floods the space behind it, so the shop reads as a quilt of colour. Black, off-white and red hold it together.
- **The signature:** the fit machine on the homepage. Three reels of caps, tops and bottoms that slide or roll like dice. When all three match, it calls a full house.
- **Navigation:** the supplied Sterling Gate menu, rebuilt with shapes taken from the garments.
- **Decoration:** one element, a dashed embroidery stitch.

## Decisions that differ from the brief

| Brief | Built | Why |
|---|---|---|
| Supabase Auth | First-party accounts in the same database | Can be tested fully without credentials. Works on Supabase Postgres |
| Mobile bottom bar | Search, bag and menu in the header | Leaves the bottom free for the add-to-bag bar |
| Motion library | CSS, plus GSAP for the menu | Less to download |
