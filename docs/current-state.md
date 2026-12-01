# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one activated version per shop, local preview, and private receipt snapshots. Cutover is done ([D54](decisions.md#d54-cutover-the-legacy-template-system-is-removed)).

**Done:** one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)), the slip template editor ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)), versions and the shops on them ([D52](decisions.md#d52-versions-and-the-shops-on-them)), the owner's form in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)), merged. A cleanup pass removed the Studio's leftover helpers, unused exports and translation keys, and docs describing removed features. Cutover removed the legacy template APIs, renderer, Paper slips and the unused order inputs (D54). Next: review this PR.

## Open questions

- The overlay rules (Back closes an overlay, a short form's `UModal` full screen below `sm` through one shared composable) are not built yet. The slip template editor's field sheets (D51) are the first overlays with input and use `UDrawer` directly; build the shared wrappers next and move them over. Archiving a slip template has no UI yet.
- Staging has a private receipt bucket. Verify a real City Laundry QR scan with the configured bot.
- `template:set-default` guards no route since D54 but is the one shop statement staff lacks. Remove it, or give staff a real difference, when staff becomes assignable.
- An SVG may be 64 KiB of text, but the save request (SVG + fields, JSON) is capped at 64 KB of bytes: a large or Khmer-heavy SVG gets `413` before the SVG check. Raise the cap for the slip-template routes (`maxBytes` and `workerBodyLimit`) or lower `SVG_SOURCE_MAX`.
- Production: create it with SVG templates only; a pre-cutover receipt without a stored image can't be drawn (D54).
