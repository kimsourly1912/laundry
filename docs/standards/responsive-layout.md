# Responsive layout

← [Docs](../README.md) · Visual rules: [ui.md](./ui.md) · Patterns: [page-patterns.md](./page-patterns.md) · Review: [ui-review-checklist.md](./ui-review-checklist.md)

How screens are laid out. **One phone-sized app at every width** ([D50](../decisions.md#d50-one-mobile-shell-for-both-areas)): the main device is a phone at the shop counter, held in one hand, often by someone in a hurry. The platform admin uses the same shell, the same column and the same bottom tabs on a laptop.

---

## 1. One column, every width

- **The app is one column, 640px wide at most** (`max-w-page`, the theme token `--container-page: 40rem`), centred on wider screens. The app bar, the body, the action bar and the tab bar all use it.
- **Designed once, for a phone.** A page has one layout. It doesn't add columns, a sidebar or a second pane on a laptop: a wider window only shows more space around the column.
- **No viewport breakpoints for layout.** `sm:` may tune the gutter (Nuxt UI's `p-4 sm:p-6`) and nothing else. Content that must adapt to the room it has (a row of tiles, a two-up grid of numbers) follows the **column's** width with container queries: the shell's body is the `@container`; use Tailwind's default variants (`@sm:`, `@md:`). No arbitrary `@[500px]:` values.
- **Overlays follow the viewport**, because they cover it: a short form's `UModal` is full screen below `sm`, centred from `sm` (§6). This is the only layout choice made from the viewport, through **one shared composable** built with the first overlay that needs it. Components never call `useMediaQuery` or measure their own width.
- **Width-based, never device-based.** Never use the user agent, `pointer`/`hover` media queries or "is mobile" checks.
- **Same product at every width.** Capabilities, permissions, data, validation and URLs are identical.

## 2. Compact is designed, not shrunk

A screen is a focused touch workflow: one task per screen, the main content first, actions in thumb reach. Before building a screen, answer:

1. What is the one thing the user does here? Put it first.
2. Which parts become separate steps, tabs or screens rather than stacked sections?
3. Which controls move into a sheet (filters, row actions), so the list stays visible?
4. Where is the primary action: the app bar (create a record) or the action bar (finish a task)?

Counter realities to design for: one hand busy (holding clothes or cash), a customer waiting, bright light, a cheap Android phone, a slow connection.

**A screen that needs more than one view** (the slip template editor: code, fields, preview) shows one view at a time behind a `UTabs` segmented control at the top of the body, never side by side. The tab is kept in the URL (`?view=`), so a reload or Back keeps it.

## 3. Application shell

Three layouts: **auth** (sign-in, change password, the "unavailable" notice: one centred card) and **shop** and **platform**, which are the same `components/AppShell.vue` ([app-shell](../reference/app-shell.md#layouts-and-navigation)) with a different tab list. There is no sidebar and no drawer menu.

```
┌──────────────────────────────┐
│ ←  Title            [Action] │  app bar: sticky top
├──────────────────────────────┤
│                              │
│   body (scrolls)             │  max-w-page, centred
│                              │
├──────────────────────────────┤
│ [        action bar        ] │  optional
│  ▣ Tab   ▣ Tab   ▣ Tab  ☰ More │  tab bar: level-1 pages only
└──────────────────────────────┘
```

Pages are built with Nuxt UI's dashboard parts: `UDashboardGroup` (from the shell) → one `UDashboardPanel` per page, its `UDashboardNavbar` with `:toggle="false"`. `UDashboardSidebar` isn't used.

## 4. Navigation

### Page levels

| | Level 1: a destination | Level 2: one level down |
|---|---|---|
| Examples | Today, New slip, Saved slips, More; Shops, Templates, Catalog, More | A saved slip, a shop, New shop, the template editor, Account |
| App bar | Title; right: at most one action | Back + title; right: at most one action or `⋮` |
| Tab bar | Shown | Hidden |
| Action bar | Optional, docked above the tab bar | Optional, at the bottom of the screen |

**A task page** (New slip, `/new`) is still a tab's destination but hides the tab bar so the counter task has the whole screen: it sets `definePageMeta({ tabs: false })` and its app bar has Back, always to Today (`/`), not the previous page (a plain `UButton to="/"`). A level-2 page never shows the tabs: leaving it is Back. Back returns to the page it came from in history when it came from there (filters in the URL survive), otherwise to its parent route. Every Back is the shared `<BackButton fallback="…">` ([app-shell](../reference/app-shell.md#layouts-and-navigation)), never a `UButton` with a fixed `to`. There is no level 3; a deeper step is an overlay or a tab inside the page.

### The tab bar

- **At the bottom of the screen**, inside the column, above the safe-area inset; the page above it ends at its top edge. Each tab has an icon **and** a label; the current one is `primary` with `aria-current="page"`.
- **3–5 tabs.** The last is always **More**.
- **The tabs per area**, each from its feature's `navigation.ts`, collected by the layout:

| Area | Tabs |
|---|---|
| Shop | Today · New slip · Saved slips · More |
| Platform | Shops · Templates · Catalog · More |

### More

**More** holds everything that isn't daily work, as one list of links, the same way in both areas: the area's other pages, if any, Account, Appearance (light / dark), support (shop only), and **Sign out** last. App bars don't carry the colour mode, the account or sign-out.

## 5. Page anatomy

```
UDashboardPanel
├─ #header
│  ├─ UDashboardNavbar      Back (level 2) · title · right: the ONE app-bar action
│  └─ UDashboardToolbar     optional: search · filters
├─ #body                     view tabs · status tabs · page-wide alerts · content
└─ #footer → <BottomBar>    optional: the task's primary action
```

- **Where the primary action goes.** Creating a record from an index ("New shop") is the app bar's right action, labelled. Finishing a task on the page (Preview, Save, Save changes) is the **action bar**, full width, in thumb reach. A page has one primary action, in one of the two places.
- **App bar action:** labelled. Icon-only (with `aria-label`) only when the label can't fit at 320px.
- **Toolbars never scroll sideways.** Search takes its own full line; filters wrap below. More than two filters → one **Filters** button (with the active count) opening a bottom sheet with Clear and Apply, writing the same URL query.
- **Body order:** view tabs → status tabs → page-wide alerts (suspended, conflict) → content. An alert about one row sits on that row.
- **One action bar at a time**: `<BottomBar>` in the panel's `#footer` slot ([reference → app shell](../reference/app-shell.md#layouts-and-navigation)). On a level-1 page it sits directly above the tab bar; on a level-2 page, at the bottom of the screen. It holds ordinary Nuxt UI buttons at their content width, right-aligned; the bar is as tall as its content. Overlays use their own footer, not this bar.

## 6. Sticky and fixed elements

Sticky or fixed controls never cover the focused field or the last content:
- Only the app bar and toolbar stick to the top; only the action bar and the tab bar to the bottom.
- Nothing is fixed over the page: `AppShell` is one screen-high column of the page, the tab bar and the safe-area inset, and the action bar is the panel's footer. The scrolling body ends above every bar, whatever its height, so the last content and keyboard focus are never hidden behind one (WCAG 2.4.11). Pages add no bottom padding or spacers of their own.
- **The on-screen keyboard:** the page shrinks above it (`interactive-widget=resizes-content`), so the action bar stays in reach while typing. In full-screen overlays, Save sits in the overlay footer.

## 7. Patterns at a glance

| Element | Rule |
|---|---|
| Navigation | Bottom tab bar on level-1 pages; Back on level-2 pages |
| Primary action | App bar (create) or action bar (finish the task), never both |
| Several views of one record | `UTabs` at the top of the body, one view at a time |
| Search | Toolbar, its own full line |
| Filters (>2) | Filters button → bottom sheet |
| Comparable records | Rows ([row composition](./page-patterns.md#row-composition)); **never a table** |
| Row actions | `⋮` dropdown or bottom sheet |
| Short form | `UModal`, full screen below `sm` |
| Task flow | Full height of the column, primary action in the action bar |
| Settings | Sections, one Save in the action bar while dirty |
| Confirmation | Centred dialog |

## 8. Reflow, zoom and orientation

- Content reflows to 320 CSS px (WCAG 1.4.10): no two-dimensional scrolling.
- 200% text zoom stays readable; text containers have no fixed heights. Khmer text is taller than Latin text: leave room ([i18n §2](./i18n.md#2-khmer-that-users-type)).
- A landscape phone gets the same column; the tab bar and action bar stay, so keep task screens short.
