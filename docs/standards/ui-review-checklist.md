# UI review checklist

← [Docs](../README.md) · Rules: [ui.md](./ui.md) · [responsive-layout.md](./responsive-layout.md) · [page-patterns.md](./page-patterns.md) · [forms.md](./forms.md) · [i18n.md](./i18n.md)

Run this before merging any UI change. Each line checks one rule. A "no" is fixed, or explained in the PR as a known gap and added to [current-state](../current-state.md).

## Verification widths

Check every changed screen at **320, 390 and 1440 px**, plus one landscape phone (844×390). At 1440 the page is the same 640px column, centred. Screenshots at 390 and 1440 go in the PR.

## Shell and navigation

- [ ] The page uses the one shell ([responsive-layout §3](./responsive-layout.md#3-application-shell)): no sidebar, no drawer menu, nothing wider than `max-w-page`.
- [ ] The page is level 1 (tab bar, no Back) or level 2 (Back, no tab bar) ([Page levels](./responsive-layout.md#page-levels)); Back returns where the user came from.
- [ ] The tab bar has 3–5 tabs with icon and label, More last; the current tab is marked.
- [ ] Account, appearance and sign-out are in More, not in the app bar.
- [ ] One primary action: the app bar (create) or the action bar (finish the task), not both.
- [ ] Several views of one record are `UTabs` at the top of the body, the view in the URL, never side by side.
- [ ] The last content and the focused field are visible above the tab bar and the action bar together.

## Pattern and composition

- [ ] The page follows one [pattern](./page-patterns.md#1-choose-the-pattern); a deviation is written down with its reason.
- [ ] The compact layout was designed (the four questions in [responsive-layout §2](./responsive-layout.md#2-compact-is-designed-not-shrunk)), not the desktop stacked.
- [ ] Capabilities, permissions, URLs and validation are the same at every width.
- [ ] No viewport breakpoints for layout (`sm:` tunes the gutter only); content adapts with container queries on the column; no device detection, no arbitrary values.
- [ ] Record rows follow the [row composition](./page-patterns.md#row-composition): one record target, a sibling actions trigger, nothing nested.
- [ ] A task flow has one primary action per step, in thumb reach, above the keyboard.
- [ ] No tables; no two-dimensional scrolling at 320px.
- [ ] At most one action bar is visible.

## Visual

- [ ] Nuxt UI components at their default sizes and variants; any change is in `app.config.ts`, never a per-page `ui` override ([ui §1](./ui.md#1-principles)).
- [ ] Tailwind tokens only: no arbitrary values, hex colors or palette classes.
- [ ] Semantic colors keep their meaning; status has text, not color alone ([ui §2](./ui.md#2-color-tokens), [§10](./ui.md#10-status-and-badges)).
- [ ] Status colors come from the one shared mapping.
- [ ] No card inside a card; spacing on the 4px scale. Cards are `UCard` with an icon and `h2` title in `#header` ([ui §8](./ui.md#8-surfaces)), never `UPageCard`.
- [ ] One primary action per page, at most one per card or overlay; destructive actions confirm and are never primary ([ui §9](./ui.md#9-action-hierarchy)).
- [ ] Icons match the one-icon-per-concept table ([ui §7](./ui.md#7-icons)).

## Language

- [ ] No hard-coded strings: every visible string, `aria-label`, title and toast is a key in `en.json` ([i18n §1](./i18n.md#1-strings)).
- [ ] Khmer text has room: no clipped subscripts, no fixed heights on text, buttons don't overflow at 320px ([i18n §2](./i18n.md#2-khmer-that-users-type)).
- [ ] Money, weights and dates use the shared formatters ([i18n §3](./i18n.md#3-money-numbers-and-dates)).

## Touch and keyboard

- [ ] Controls keep Nuxt UI's default sizes; targets ≥ 24×24px with `gap-2` between; a record row is large by its content ([ui §6](./ui.md#6-density-and-touch-targets)).
- [ ] Everything works by keyboard in a logical order; focus is visible.
- [ ] Focus lands sensibly after open, close, save, removal and a failed submit.
- [ ] Icon-only controls and row actions have names that include the record ("Actions for slip #K7M4Q").
- [ ] Bars never hide the focused field or the last content; bottom bars pad the safe area.

## States

For each screen and overlay, show and test the applicable [states](./page-patterns.md#8-states):

- [ ] First load (skeleton, no empty-state flash); refresh keeps content.
- [ ] Nothing shown is later removed or switched on a slow network.
- [ ] Initial empty and filtered empty (with Clear filters).
- [ ] Load error with Retry; not found (detail routes).
- [ ] Signed out / revoked session, forbidden, shop suspended, password change required.
- [ ] Saving (loading control, locked inputs); validation next to fields.
- [ ] Forms follow [forms.md](./forms.md): validation timing, submit button, errors leave when fixed, first error focused.
- [ ] Conflict (`409`): reason + Reload inside the surface.
- [ ] A double tap on a create or payment button makes one request's worth of change.
- [ ] Read-only states (collected, cancelled, anonymized): why, and what still works.
- [ ] Long names, large totals (10,000,000 ៛), zero values, many lines, many rows.

## Accessibility

- [ ] Contrast ≥ 4.5:1 (3:1 for large text and UI boundaries), light and dark mode ([ui §12](./ui.md#12-accessibility-wcag-22-aa-minimum)).
- [ ] Headings in order; lists and tables are semantic; form errors are linked to their fields.
- [ ] Async results are announced (toast, inline alert, `role="status"`).
- [ ] 200% text zoom keeps content usable; nothing depends on hover or motion.
- [ ] `<html lang>` matches the active language.

## Tests

- [ ] e2e runs at phone width (390px): no horizontal overflow, the primary action and the tabs reachable; plus one keyboard path.
- [ ] Each new guard (a hidden action, a read-only state, a conflict path) fails its test when removed.
