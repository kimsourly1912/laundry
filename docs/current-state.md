# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one activated version per shop, local preview, and private receipt snapshots. Cutover is done ([D54](decisions.md#d54-cutover-the-legacy-template-system-is-removed)).

**Done:** one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)), the slip template editor ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)), versions and the shops on them ([D52](decisions.md#d52-versions-and-the-shops-on-them)), the owner's form in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)), merged. A cleanup pass removed the Studio's leftover helpers, unused exports and translation keys, and docs describing removed features. Cutover removed the legacy template APIs, renderer, Paper slips and the unused order inputs (D54). [D56](decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated) is merged and on staging (2026-12-02): the owner's shop profile and its SVG placeholders, prices, the calculated total with a manual override, a currency per slip with the shop's exchange rate, and Today's first-use checklist with a "No price" mark on each entered item that has no price. The staging deploy applied migrations `0010`–`0013` and passed its smoke check.

**Next (needs the owner, not code):**
1. Check staging for D56's reserved field names (Open questions).
2. The real-phone check in [plan → Verification](plan.md#5-implementation-and-verification): set a profile and prices, save a calculated slip and a manual one, and check both images in Telegram.

Nothing in the plan is left to build. The next code work is in Open questions; the overlay wrappers come first.

## Open questions

- The overlay rules (Back closes an overlay, a short form's `UModal` full screen below `sm` through one shared composable) are not built yet. The slip template editor's field sheets (D51) are the first overlays with input and use `UDrawer` directly; build the shared wrappers next and move them over. Archiving a slip template has no UI yet.
- Staging has a private receipt bucket. Verify a real City Laundry QR scan with the configured bot.
- `template:set-default` guards no route since D54. Remove it when staff becomes assignable (staff already lacks `shop:update`, D56).
- D56 reserves `shop_phone`, `shop_phone_2`, `shop_address`, `shop_contact`, `shop_note`, `total_khr` and `total_usd`. New saves refuse them, but a template saved before D56 could use one, and a published one would now print the app's value there. Not checked yet: D56 reached staging before this check. Run on staging; an empty result means none:
  ```sql
  SELECT t.name, v.number, json_extract(e.value, '$.id') AS field
  FROM template_versions v JOIN templates t ON t.id = v.template_id, json_each(v.design, '$.elements') e
  WHERE json_extract(e.value, '$.id') IN ('shop_phone', 'shop_phone_2', 'shop_address', 'shop_contact', 'shop_note', 'total_khr', 'total_usd')
  UNION ALL
  SELECT t.name, 'draft', json_extract(e.value, '$.id')
  FROM templates t, json_each(t.design, '$.elements') e
  WHERE json_extract(e.value, '$.id') IN ('shop_phone', 'shop_phone_2', 'shop_address', 'shop_contact', 'shop_note', 'total_khr', 'total_usd');
  ```
- Production: apply migrations `0010`–`0013` before its first D56 Worker (operations → Migrations); staging has them.
- Prices are read before a slip's batch, not guarded in it: a price changed in the same moment can save a slip on the old price, whose lines and amount still agree (D56). Guard it if a shop ever sees it.
- The SVG limit is 256 KiB (D55). Bound values in D1 are assumed not to count toward its 100 KB statement limit (the old image upload stored about 1.3 MB rows that way). Check on staging: save a template with a 200 KB SVG and publish it.
- Production: create it with SVG templates only; a pre-cutover receipt without a stored image can't be drawn (D54).
