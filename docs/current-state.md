# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one activated version per shop, local preview, and private receipt snapshots. Cutover is done ([D54](decisions.md#d54-cutover-the-legacy-template-system-is-removed)).

**Done:** one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)), the slip template editor ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)), versions and the shops on them ([D52](decisions.md#d52-versions-and-the-shops-on-them)), the owner's form in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)), merged. A cleanup pass removed the Studio's leftover helpers, unused exports and translation keys, and docs describing removed features. Cutover removed the legacy template APIs, renderer, Paper slips and the unused order inputs (D54). [D56](decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated) is built on its branch, one commit per step: the owner's shop profile and its SVG placeholders, prices, the calculated total with a manual override, and a currency per slip with the shop's exchange rate. Lint, typecheck, unit and e2e tests pass.

**Next (D56, one more commit on `feat/d56-profile-prices`):**
1. **Today's setup checklist** (D56 "First use", plan §3): while the shop has no phone, or not every item on its active slip is priced, Today shows rows "Add your shop phone" (→ `/shop-profile`, `shop:update`) and "Set prices (n of m)" (→ `/prices`, `price:write`), each ticked when done, hidden when both are. Blocks nothing; staff sees nothing. From `useShopSettings` and `usePriceList`; no new API.
2. **"No price" on each unpriced item** of the counter form (D56): a muted mark on a count, weight or service that has a value but no price, only when prices are loaded (never in Try it). Keep the line under Total. `SlipFillForm.vue` already has `total.unpriced`; price keys per field come from `pricedItems` (`fieldKeys`).
3. Tests: unit tests for the new logic; extend `test/e2e/prices.test.ts` (the `pricesOwner` shop has 2 of 3 prices set, no phone).
4. Then: push, open the PR against `main` if none is open, and the real-phone check in [plan → Verification](plan.md#5-implementation-and-verification).

## Open questions

- The overlay rules (Back closes an overlay, a short form's `UModal` full screen below `sm` through one shared composable) are not built yet. The slip template editor's field sheets (D51) are the first overlays with input and use `UDrawer` directly; build the shared wrappers next and move them over. Archiving a slip template has no UI yet.
- Staging has a private receipt bucket. Verify a real City Laundry QR scan with the configured bot.
- `template:set-default` guards no route since D54. Remove it when staff becomes assignable (staff already lacks `shop:update`, D56).
- D56 reserves `shop_phone`, `shop_phone_2`, `shop_address`, `shop_contact`, `shop_note`, `total_khr` and `total_usd`. Check staging before deploy: no template version has a field with one of those keys (a published one would draw the app's value there).
- D56 migrations `0010`–`0013` only add columns and a table. Apply them before deploying the Worker (operations → Migrations).
- Prices are read before a slip's batch, not guarded in it: a price changed in the same moment can save a slip on the old price, whose lines and amount still agree (D56). Guard it if a shop ever sees it.
- The SVG limit is 256 KiB (D55). Bound values in D1 are assumed not to count toward its 100 KB statement limit (the old image upload stored about 1.3 MB rows that way). Check on staging: save a template with a 200 KB SVG and publish it.
- Production: create it with SVG templates only; a pre-cutover receipt without a stored image can't be drawn (D54).
