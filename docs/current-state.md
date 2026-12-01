# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one published activation per shop, local preview, and private receipt snapshots. Legacy records remain readable during cutover.

**In progress: one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)),** branch `redesign/mobile-first-ui`. Done: the standards (responsive-layout, page-patterns, ui, review checklist). Next: the unified `AppShell` and both tab lists, the platform's More page, the template editor's view tabs, the owner's pages (New slip without nested cards, Preview in the action bar), and the e2e shell tests at phone width.

## Open questions

- Staging has a private receipt bucket. Verify a real City Laundry QR scan with the configured bot.
- Activate fresh templates for shops using legacy assignments. The staging deploy reports receipt image backfill and shop activation totals. Confirm old receipts open and share from stored images before removing the legacy renderer and APIs.
