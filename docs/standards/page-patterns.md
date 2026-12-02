# Page patterns

← [Docs](../README.md) · Visual rules: [ui.md](./ui.md) · Widths and shell: [responsive-layout.md](./responsive-layout.md) · Review: [ui-review-checklist.md](./ui-review-checklist.md)

Blueprints for the five kinds of page, and the states every page handles. Every blueprint is built from Nuxt UI components and Tailwind tokens ([ui.md](./ui.md)). Drawings show the one layout every page has: the 640px column of the [shell](./responsive-layout.md#3-application-shell), the same on a phone and a laptop.

---

## 1. Choose the pattern

| The user is… | Pattern | Screens (spec §4) |
|---|---|---|
| Doing one focused job, often in steps | [Task flow](#2-task-flow) | Sign in, change password, **New slip**, new shop |
| Finding, scanning or acting on many records | [Resource index](#3-resource-index) | Saved slips, shops, slip templates |
| Seeing or changing one record | [Detail / editor](#4-detail--editor) | A saved slip; the slip template editor (views in tabs) |
| Changing configuration | [Settings](#5-settings) | Account, platform shop detail |
| Seeing what needs attention now | [Dashboard](#6-dashboard) | Today |
| Reaching everything else | [More](#7-more) | More (both areas) |

**The task flow is the primary pattern** in this product: New slip is what the owner does all day.

Every page is also **level 1** (a tab: tab bar shown) or **level 2** (Back, no tab bar): [responsive-layout → Page levels](./responsive-layout.md#page-levels).

## 2. Task flow

Put the work above the primary action, which is in the action bar. **New slip** is the owner home (level 1, so its action bar docks above the tab bar). It shows the assigned slip with editable fields. It keeps input after a save failure and focuses the first invalid field. It sends one idempotency key for the save and any retry of the same draft.

After saving, show the read-only slip and its Telegram QR. **New slip** starts a blank copy. The saved-slip list is the resource index. See the [counter flow](../plan.md#3-counter-and-customer-flow).

## 3. Resource index

**Purpose:** find records, see their state, open one.

```
Shops                      [+ New shop]   app bar: title, the create action
[Search name or short name          ]     toolbar: search on its own line
All · Active · Suspended                  status tabs
┌──────────────────────────────┬───┐
│ Kimsour Laundry      Active  │ ⋮ │      rows, divide-y
│ kimsour-laundry · 20 Nov 2026│   │
└──────────────────────────────┴───┘
[pagination]
 ▣ Shops   ▣ Templates   ▣ Catalog   ☰ More   tab bar
```

- **Status tabs** for the main state (shop active / suspended), kept in the URL.
- **Search and filters are in the URL**, so a reload or Back keeps them.
- **No tables.** Records are rows: each row keeps the values that identify and distinguish the record (number, name, status, total, one meta line). The rest is on the detail page.
- **Lists are paginated** by the server (`{ items, page, pageSize, total }`).
- Opening a record: the row's main text is the link. The `⋮` actions trigger is a **sibling**, never inside the link.

### Row composition

A record row has **two sibling targets**, never nested:

1. **The record target:** the record's name or number as a `ULink` to its route, stretched over the block that holds the name, a status badge and the meta line (`relative` on the block, `after:absolute after:inset-0` on the link). The block is tall because of its content, so the whole block is the target. The link holds **only the name**, so its accessible name is short and true.
2. **The actions trigger** (only when the row has actions): an icon-only `UButton` (`i-lucide-ellipsis-vertical`, `color="neutral" variant="ghost"`, `aria-label="Actions for slip #K7M4Q"`) opening a `UDropdownMenu` (or a bottom sheet on a phone).

```vue
<li class="flex items-center gap-2">
  <div class="relative flex min-w-0 flex-1 flex-col gap-1 py-3">
    <span class="flex items-center gap-2">
      <ULink :to="`/orders/${order.id}`" class="font-medium text-highlighted after:absolute after:inset-0">
        {{ t('orders.latest.number', { number: order.number }) }}
      </ULink>
      <UBadge v-if="order.status === 'cancelled'" :label="t('orders.correction.voided')" color="warning" variant="subtle" />
    </span>
    <span class="text-sm text-muted">{{ formatDate(order.date) }}</span>
  </div>
</li>
```

This is a composition of Nuxt UI components with Tailwind layout classes, **not a custom row component** (the saved slips list, `OrderRows.vue`).

## 4. Detail / editor

**Purpose:** see or change one record, and act on it.

```
[←]  Slip #61                        [⋮]   level 2: Back, no tab bar
#61  Saved · 16 Nov 2026, 2:05 PM
──────────────────────────
[ paper slip image ]
──────────────────────────
Telegram QR
[         New slip          ]   ← action bar
```

**An editor with several views** (the slip template editor) puts a `UTabs` segmented control at the top of the body, one view at a time, the view in the URL:

```
[←]  Edit                [v1 · Unpublished changes]
[  Fields  |  Design  |  Try it  ]
… the chosen view …
Fix the SVG problems…   [Save] [Publish v2]   ← action bar: only what applies
```

- **Heading block:** record title (`h2`), status badges, one summary line.
- **Actions follow the state.** Only the actions the current status allows are shown ([spec §7](../server/architecture.md#state-changes)); the most likely next step is primary.
- **Editing surfaces:**

| Surface | Use when | Example |
|---|---|---|
| `UModal` (full screen below `sm`) | A short form (≤ ~6 fields), one topic | Reset an owner's password |
| Route | A record with sections or sub-collections, a long form, a URL worth sharing | A saved slip, platform shop detail |

- **Save models:** **Draft + Save** for fields that belong together (one request, `version` sent, unsaved-changes guard). **Action buttons** for state changes (one `POST` each, no draft). Don't mix the two on the same fields.
- **A conflict (`409`)** shows inside the surface with **Reload**; input is kept where possible.
- **Read-only state** (saved slip, archived template): a short note saying why, fields not editable, only the actions that still apply.

## 5. Settings

**Purpose:** change configuration that isn't a list of records.

- Sections with a heading and a one-line description; fields below.
- **One draft per page**, one **Save changes** in the action bar while the draft is dirty. Save sends the whole draft in one request with its `version`.
- **One save model.** The page never splits into sections that save separately.
- The unsaved-changes warning appears only when leaving the page.
- Instant toggles are allowed only where the change is harmless and reversible ([ui → Controls that save when changed](./ui.md#controls-that-save-when-changed)).
- **Dangerous actions** on a settings page (suspend shop, reset password, sign out everywhere) sit in their own section at the bottom, each with a confirm that says the effect.

## 6. Dashboard

**Purpose:** "what needs me now?" The owner opens the app and sees today (`TodaySlipsPage.vue`).

```
Today
[ + Create ]
Mon 16 Nov
┌ Orders 12 ┐ ┌ Sales 96,000៛ ┐
Recent orders
#K7M4Q   Dara · 8,000៛  >
#R3WXA   …  (the five newest)
```

- **Counts first**: a few numbers the owner reads at a glance, in the owner's words ("Orders", "Sales"), not system words ("slips saved", "total charged"). Number tiles use `bg-elevated/50` with `ring ring-default`, a small primary icon beside the muted label and a `text-2xl` number.
- **Recent orders:** the five newest saved slips (`OrderRows`, from the existing list endpoint), hidden while there are none. The full list is the Saved slips tab, so the dashboard has no link to it.
- **The main action stays on top** (a new slip), so the dashboard never slows the counter down.
- **"Today" is Phnom Penh's day**, not UTC (spec T14), computed by the server.
- Each section loads in its own place with its own skeleton; a slow section never holds back the others.
- No charts in Phase 1.

## 7. More

**Purpose:** reach everything that isn't daily work. The last tab in both areas ([responsive-layout → More](./responsive-layout.md#more)).

```
More
┌──────────────────────────────┐
│ ▣ …                        › │   the area's other pages, if any
│ ◯ Account                  › │
└──────────────────────────────┘
Appearance        [ Light | Dark ]
Support           [ Contact support ]   (shop)
[          Sign out          ]
```

- One `divide-y` list of links (icon, label, chevron); each opens a level-2 page.
- Settings that apply at once (appearance) are rows below the list, not app-bar buttons.
- **Sign out** is last, `color="neutral" variant="outline"`, full width.

## 8. States

Every page and overlay handles the states that can occur for it.

| State | What the user sees |
|---|---|
| **Loading (first)** | A skeleton shaped like the content; never the empty state |
| **Refreshing** | Existing content stays (a thin progress bar at most); no jump |
| **Initial empty** | A title naming the resource ("No saved slips yet"), one sentence, the create action if allowed |
| **Filtered empty** | "No slips match your search" + Clear filters |
| **Load error** | A safe message + Retry, in place of the content |
| **Not found** | "This slip doesn't exist" + a way back. Another shop's record looks exactly the same |
| **Signed out / session revoked** | The app clears its data and goes to sign-in (spec §10) |
| **Forbidden** | The action is hidden or disabled with a reason; the server still refuses |
| **Shop suspended** | A "shop suspended" page instead of the shop screens |
| **Password change required** | The change-password task flow, nothing else |
| **Offline** | Saves fail with a clear message; input is kept |
| **Saving** | The triggering control shows loading; inputs lock |
| **Validation** | Messages next to their fields, focus on the first |
| **Conflict (409)** | The reason + Reload, inside the surface |
| **Read-only** | Why, and what still works |

**First load waits for what decides the layout.** Nothing shown may later be removed or switched. The data that decides *which* sections appear (the session, the shop's status, the granted statements) is loaded before the page draws; each section then fills in its own reserved place.
