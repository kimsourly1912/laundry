# App shell

← [Reference](./README.md) · Rules: [responsive-layout](../standards/responsive-layout.md), [i18n](../standards/i18n.md), [forms](../standards/forms.md)

Source: `app/composables/useSession.ts`, `app/utils/route-access.ts`, `app/middleware/auth.global.ts`, `app/layouts/`, `app/components/AppShell.vue`, `app/components/MorePage.vue`, `app/components/BottomBar.vue`, `app/components/BackButton.vue`, `app/features/account/`, `app/utils/form.ts`, `app/composables/useFormErrorRecheck.ts`.

## The session

`useSession()` holds `/api/me` ([access → GET /api/me](./access.md#get-apime)): who is signed in, their shop, the granted statements.

| | |
|---|---|
| `me` | The `MeResponse`, or `null` signed out (read-only) |
| `load()` | Reads `/api/me` (a 401 is "signed out", anything else throws) |
| `end()` | **The session boundary**: moves the generation (in-flight responses are dropped), clears `me` and every query's data. After sign-out, a 401, and before a sign-in |
| `can('shop:create')` | For showing actions; the server checks again |

Sign-out: `useSignOut()` from `~/features/account` (ends the session in the app even if the request fails).

## Which page a session sees

`accessRedirect(me, to)` (pure, `app/utils/route-access.ts`), applied by `middleware/auth.global.ts` once `/api/me` is loaded:

| Page meta | Rule |
|---|---|
| `public: true` (sign-in) | Signed out only; a session goes to the `?redirect=` page (this site only, `safeRedirect`) or its home |
| (any page) | Signed out → sign-in, remembering the page |
| (any page) | Temporary password → `/change-password` only |
| `area: 'platform'` | The super admin only |
| `area: 'shop'` | An active shop's member, never the super admin |
| `permission: 'shop:create'` | A granted statement |

`homePath(me)`: `/platform/shops`, `/` (an active shop's Today page, D49), or `/unavailable` (suspended, or no shop). Pages also set `title` (an i18n key) and `layout`.

```ts
definePageMeta({ layout: 'platform', area: 'platform', permission: 'shop:create', title: 'platform.newShop.title' })
```

The server refuses on its own; these rules only keep people on pages that work for them.

## Layouts and navigation

`auth` (one card) and `shop` and `platform`, which are the same `AppShell` ([D50](../decisions.md#d50-one-mobile-shell-for-both-areas)) with a different tab list. `AppShell` centres the app bar, toolbar and body in the `max-w-page` column (640px) and shows the bottom tab bar on the pages its links name (level 1); other pages (level 2) show Back in their navbar. `/account` renders inside the session's own layout, with Back to that area's More.

```vue
<script setup lang="ts">
import type { ShellLink } from '~/components/AppShell.vue'

const links: ShellLink[] = [
  { label: 'platform.nav.shops', icon: 'i-lucide-store', to: '/platform/shops' },
  { label: 'more.nav', icon: 'i-lucide-menu', to: '/platform/more' },
]
</script>

<template>
  <AppShell :links="links">
    <slot />
  </AppShell>
</template>
```

`ShellLink` is a label key, an icon and a path. A feature's links come from its `navigation.ts`, exported by its `index.ts` (`platformNavigation`). Every page's `UDashboardNavbar` sets `:toggle="false"`: there is no sidebar.

**More** (`<MorePage>`): the area's other pages (`links`) and Account as one list, Appearance (`UColorModeSelect`), the default slot for the area's own sections, and Sign out last. `pages/more.vue` passes the support card; `pages/platform/more.vue` passes nothing.

**Back** (`<BackButton fallback="/parent" :title="…" />`): every level-2 page puts it in `UDashboardNavbar`'s `#leading` slot, never a hand-written `UButton` with a fixed `to`. It goes to the page it came from in history (filters in the URL survive), otherwise to `fallback`, the parent route; `to` (a task page's fixed parent) always goes there. `title` is the page's title: the arrow and the title are one button named "Back: <title>", wrapped in the page's `h1`, so leave the navbar's own `title` out.

```vue
<UDashboardNavbar :toggle="false">
  <template #leading>
    <BackButton
      fallback="/platform/shops"
      :title="t('platform.newShop.title')"
    />
  </template>
</UDashboardNavbar>
```

**Action bar** (`<BottomBar>`, [responsive-layout → Page anatomy](../standards/responsive-layout.md#5-page-anatomy)): a page's primary action in thumb reach. Put it in the `UDashboardPanel`'s `#footer` slot: it sits in the page's flow below the scrolling body, so on a level-1 page it is directly above the tab bar and on a level-2 page at the bottom of the screen, and the body always ends above it with no spacer. `AppShell` stacks the page, the tab bar and the safe-area inset in one screen-high column; nothing is fixed over the page. One per page.

```vue
<template #footer>
  <BottomBar>
    <UButton :label="t('common.actions.back')" color="neutral" variant="ghost" @click="back" />
    <UButton type="submit" :label="t('orders.order.nextSlip')" />
  </BottomBar>
</template>
```

## Language

`@nuxtjs/i18n` with one locale, English ([D36](../decisions.md#d36-english-only-and-cancel-and-copy-for-mistakes)): `useI18n()` → `t`. There is no language switch ([i18n](../standards/i18n.md)).

## Forms

```vue
<script setup lang="ts">
const form = useTemplateRef('form')
useFormErrorRecheck(form)
</script>

<template>
  <UForm ref="form" :schema="schema" :state="state" :validate-on="['input', 'change']" @submit="onSubmit" @error="focusFirstError">
```

| Helper | Does |
|---|---|
| `useFormErrorRecheck(form)` | Errors leave as soon as they're fixed: fields showing a schema error are checked again after every change (from NUK) |
| `focusFirstError` | `@error`: the first invalid field in page order takes focus |
| `formErrors(fieldErrors)` | A server's `fieldErrors` as `form.setErrors` takes them |
| `useUnsavedChanges(() => dirty && !saving)` | Leaving the page (link, Back) or the site asks first ([forms §6](../standards/forms.md#6-unsaved-changes)) |

Form schemas take `t` for their messages (`signInFormSchema(t)`, `newShopFormSchema(t)`) and never accept what the request contract rejects (tested against it).

**An edit form** keeps a baseline (`JSON.stringify` of its state when it opened, and after each save) for `dirty`, sends the version it opened with, and on `409 VERSION_CONFLICT` offers Reload in its top alert (`useMutation(…).reset()` clears it). See `ShopDetailPage.vue`.

## Display formatters (`app/utils/format.ts`)

| Export | Does |
|---|---|
| `formatMoney(minor, currency)` | `13,500៛`, `$12.50` ([i18n → Money](../standards/i18n.md#money-spec-t12)) |
| `parseMoney(text, currency)` | What a person typed → minor units, or `null` (`'12.5'` USD → `1250`; riel refuse decimals) |
| `moneyInput(minor, currency)` | Minor units → the plain text a form shows (`'12.50'`) |
| `formatDate(iso)` | `16 Nov 2026`, in Phnom Penh time |
| `formatDateTime(iso)` | `16 Nov 2026, 2:05 PM`, 12-hour with AM/PM, in Phnom Penh time |

The only place in `app/` that may call `Intl` (ESLint).

## Tests

`test/unit/route-access.test.ts` (every rule, `safeRedirect`), `test/unit/locales.test.ts`, feature form tests, and `test/e2e/app-shell.test.ts`: sign in → forced change → shop home; platform admin at phone width → shops list, the tabs, More → Account and Back, no sideways scroll; a session revoked on another device → sign-in.
