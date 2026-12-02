# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one activated version per shop, local preview, and private receipt snapshots. Cutover is done ([D54](decisions.md#d54-cutover-the-legacy-template-system-is-removed)).

**Done:** one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)), the slip template editor ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)), versions and the shops on them ([D52](decisions.md#d52-versions-and-the-shops-on-them)), the owner's form in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)), merged. A cleanup pass removed the Studio's leftover helpers, unused exports and translation keys, and docs describing removed features. Cutover removed the legacy template APIs, renderer, Paper slips and the unused order inputs (D54). [D56](decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated) is merged and on staging (2026-12-02): the owner's shop profile and its SVG placeholders, prices, the calculated total with a manual override, a currency per slip with the shop's exchange rate, and Today's first-use checklist with a "No price" mark on each entered item that has no price. The staging deploy applied migrations `0010`–`0013` and passed its smoke check.

**In progress** on `feat/ui-polish-telegram-rescan` (not merged): [D57](decisions.md#d57-the-platform-chooses-the-app-values-a-template-prints), where the platform ticks the app values a template prints, they are saved with it, the SVG check and Publish follow them, and the AI prompt carries only those. Also on the branch: Today at `/` and New slip at `/new`; New slip's calculated Total only for a slip with a Total field (a slip without one could not preview). Also here: a saved slip is named by a short random code instead of a running number ([D58](decisions.md#d58-a-slip-is-named-by-a-short-random-code-not-a-running-number)); apply migration `0014` before this build runs. And a long value fits the box its template gives it ([D60](decisions.md#d60-a-long-value-fits-the-box-its-template-gives-it)): `data-width` and `data-lines` on a bound text, wrap then shrink to 75% then `…`, a warning in Design for a value of open length without a box, a Longest values preview, and New slip's preview naming what was cut. And New slip's counts as one list per section with sentence-case headings, and the Total in the action bar ([D61](decisions.md#d61-counts-are-one-list-per-section-and-the-action-bar-shows-the-total)). Existing templates have no boxes: add them to each active template and publish a new version. And dollars only, with one exchange rate set by the platform ([D59](decisions.md#d59-dollars-only-the-platforms-exchange-rate-shows-riel)): prices and new slips in dollars, the ៛ / $ switch and the profile's currency and rate gone, More → Exchange rate for the platform, and the riel figure under Total, in the Telegram caption, under Today's total and in `total_khr`. Apply migration `0015` before this build runs: it clears each shop's currency and rate, and every riel price, which owners type again in dollars. Then set the rate at More → Exchange rate: no riel shows until it is set.

**Next (needs the owner, not code):**
1. Check staging for D56's reserved field names (Open questions).
2. The real-phone check in [plan → Verification](plan.md#5-implementation-and-verification): set a profile and prices, save a calculated slip and a manual one, and check both images in Telegram.

Nothing in the plan is left to build. The next code work is in Open questions; the overlay wrappers come first.

## Open questions

- The overlay rules (Back closes an overlay, a short form's `UModal` full screen below `sm` through one shared composable) are not built yet. The slip template editor's field sheets (D51) are the first overlays with input and use `UDrawer` directly; build the shared wrappers next and move them over. Archiving a slip template has no UI yet.
- The owner side doesn't yet follow what the active slip prints (D57): Shop profile says every value is "Printed on every slip", Today's checklist asks for a phone the slip may not print, and Prices and its checklist step show for a slip without a Total field. Read the active version's `appValues` and fields and mark or skip those.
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
- Production: apply migrations `0010`–`0013` before its first D56 Worker (operations → Migrations); staging has them. `0014` and `0015` come with this branch.
- `shop_settings.currency` and `exchange_rate` are unused since D59 (as is `language` since D36). Drop all three in one migration in a later deploy, after the D59 Worker is live everywhere (operations → Migrations: expand, then contract).
- Prices are read before a slip's batch, not guarded in it: a price changed in the same moment can save a slip on the old price, whose lines and amount still agree (D56). Guard it if a shop ever sees it.
- The SVG limit is 256 KiB (D55). Bound values in D1 are assumed not to count toward its 100 KB statement limit (the old image upload stored about 1.3 MB rows that way). Check on staging: save a template with a 200 KB SVG and publish it.
- Production: create it with SVG templates only; a pre-cutover receipt without a stored image can't be drawn (D54).
