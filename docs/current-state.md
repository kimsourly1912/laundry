# Current state

The [paper slip plan](plan.md) defines the standalone SVG template editor, one published activation per shop, local preview, and private receipt snapshots. Legacy records remain readable during cutover.

**In progress: one mobile shell ([D50](decisions.md#d50-one-mobile-shell-for-both-areas)),** branch `redesign/mobile-first-ui`. Done: the standards (responsive-layout, page-patterns, ui, review checklist); stale docs removed; the unrouted canvas and HTML Studio UI (`app/features/studio`), its CodeMirror and Moveable dependencies and its font removed; the one `AppShell` (640px column, both tab lists, the platform's More); the slip template editor's Fields · Code · Preview tabs. The server's legacy template routes and renderer stay until cutover ends ([plan §4](plan.md#4-cutover)). Next: the owner's pages (New slip without nested cards, Preview in the action bar), and the e2e shell tests at phone width.

## Open questions

- Staging has a private receipt bucket. Verify a real City Laundry QR scan with the configured bot.
- Activate fresh templates for shops using legacy assignments. The staging deploy reports receipt image backfill and shop activation totals. Confirm old receipts open and share from stored images before removing the legacy renderer and APIs.
