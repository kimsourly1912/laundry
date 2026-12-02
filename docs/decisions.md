# Decisions

Architecture choices made while building. Each one: **Context → Decision → Alternatives → Consequences**. The product spec's own decisions (P1–P13, T1–T16) are not repeated here; this file records choices the spec leaves open and any change to them.

Add a decision when a choice has real alternatives or tradeoffs. Don't add one for a trivial implementation detail. Number them in order; never reuse a number. A decision that changes an earlier one says so, and the earlier one gets a "Replaced by Dn" line.

---

## D1. Standards adopted from NUK Cafe Admin, adapted

**Context.** The spec names `kimsourly1912/nuk-cafe-admin` (NUK) as the reference implementation. NUK's conventions work in production on the same stack (Nuxt 4, NuxtHub, D1, Drizzle, Better Auth, Nuxt UI). Its documentation is large (hundreds of KB, cafe-specific, with long decision history).

**Decision.** Copy NUK's conventions, rewritten for laundry and kept short:
- Setup from NUK (M1.1): `nuxt.config.ts` structure, ESLint feature-boundary rules, Vitest projects, the CI check job.
- Standards from NUK (M1.2): UI, page patterns, responsive layout, review checklist, forms, feature standard, server architecture, repositories, security, operations. Plus a new i18n standard (Khmer default).
- Stripped: NUK decision ids, owner/date stamps, cafe-only sections (menu editor, 3D studio, KHQR, Google sign-in, 2FA, branches, multi-cafe paths).
- Reference pages (`docs/reference/`) come over only with the helper they describe.

**Alternatives.** (a) Write standards from scratch: loses rules NUK learned the hard way. (b) Copy NUK docs as they are: too large for agents to load, full of cafe rules that don't apply.

**Consequences.** When a standard is unclear, NUK's matching page is the reference (spec §10). A NUK rule that conflicts with the spec loses to the spec.

## D2. Dependency versions and timing

**Context.** Spec T1 says versions are copied from NUK's `package.json` at M1.1. The repo's starter already had newer patch releases of the same packages (`nuxt` ^4.6.4 vs ^4.6.2, `@nuxthub/core` 0.10.12 vs 0.10.8, `@nuxt/test-utils` 4.4.0 vs 4.3.2).

**Decision.**
- Keep the starter's newer patch versions of the same major/minor lines. Use NUK's ranges for packages the starter didn't have (`valibot`, `vue-tsc`, `@iconify-json/lucide`).
- Add each remaining dependency in the step that first uses it (see [current-state](current-state.md)), checking its current docs then.
- Keep NUK's `tinypool` override in `pnpm-workspace.yaml`: the same critical advisories appear through `oxfmt` (lint only).

**Alternatives.** Downgrade to NUK's exact versions: older patches, no benefit. Install everything now: unused packages to audit and update before they do anything.

**Consequences.** `pnpm audit --audit-level high` passes. Each later step owns its dependency's version check.

## D3. Better Auth arrives in M1.4, not M1.1

**Context.** The starter included `@nuxtjs/better-auth` with email + password and a generated migration (`user`, `session`, `account`, `verification`). M1.1 says "no auth". M1.4 adds the username, admin and organization plugins, which change those tables.

**Decision.** Remove the module, its config files and the starter migration in M1.1. M1.4 adds Better Auth with its final plugin set and generates the first auth migration.

**Alternatives.** Keep the starter's module and migration: ships a migration that M1.4 must replace, and an email sign-in the product doesn't use (P4).

**Consequences.** The first migration in `server/db/migrations` comes from M1.3 or M1.4. Nothing is deployed yet, so nothing needs migrating.

## D4. English is the default language

**Context.** Spec P12 made Khmer the default, with English second. The owner decided (answer to Q1, 2026-11-16) that English is the default.

**Decision.**
- The default locale is `en`; `km` is the second locale and stays complete (every key in both files). `<html lang>` starts as `en`.
- Two-language shop data: `*_en` required, `*_km` optional; display falls back to English.
- A shop's customer-facing `language` (D6) defaults to `en`.

**Alternatives.** Khmer default (spec P12): closer to what shop owners and customers read first, but not the owner's choice.

**Consequences.** Replaces the default in spec P12; the spec should be updated to match. A Khmer-reading owner switches once and the choice is remembered. Khmer type rules (font, line height) still apply to every screen.

## D5. `@nuxt/a11y` in development

**Context.** The owner asked for the [`@nuxt/a11y`](https://github.com/nuxt/a11y) module. The published version is `1.0.0-alpha.1`. In that version the module is enabled only in the dev server (`enabled` defaults to `nuxt.options.dev`); its README describes a build-time report that this version doesn't ship yet.

**Decision.** Install it as a dev dependency, pinned exactly (`1.0.0-alpha.1`, as an alpha can change between versions). Run axe-core against WCAG 2.0–2.2 A/AA tags, matching our accessibility baseline. Checked: a production build contains no axe code.

**Alternatives.** Only the e2e axe checks planned for M1.6: later feedback, no in-browser highlighting while building.

**Consequences.** Accessibility feedback while developing. It doesn't replace the e2e accessibility tests. On upgrade, read the changelog: the build-time report (`report.failOnViolation`, on by default per the README) could start failing builds.

## D6. Shop language column

**Context.** Spec §3 lists "language" as a shop setting; spec §6's `shop_settings` has no column for it. The owner accepted the proposal (answer to Q5, 2026-11-16).

**Decision.** `shop_settings.language`: `en` (default, D4) | `km`, with a `CHECK`. It decides the language of that shop's customer-facing output: Telegram messages and the public ticket page. Each user's app language is their own choice, separate from this.

**Alternatives.** Use each customer's Telegram language: unreliable and not available on the ticket page.

**Consequences.** Spec §6 should add the column. Built with `shop_settings` in M1.5.

## D7. Palette: sky and slate

**Context.** Spec "Values to fill in" left the palette open. The owner accepted the recommendation (2026-11-16).

**Decision.** `primary: 'sky'`, `neutral: 'slate'` in `app/app.config.ts` (already the placeholder).

**Alternatives.** Teal + slate: also calm and clean; no strong reason over sky.

**Consequences.** M1.6 measures contrast in light and dark mode; light-mode text shades that fail 4.5:1 get a darker `--ui-<color>` in `tailwind.css` ([ui §2](standards/ui.md#2-color-tokens)).

## D8. Product name and domains

**Context.** Spec "Values to fill in": product name and domain. The owner chose the name **Laundry** and a subdomain of their existing `angder.app` (2026-11-16), in the same Cloudflare account as NUK.

**Decision.**
- Production: `laundry.angder.app`. Staging: `laundry-staging.angder.app`.
- Each is a Worker custom domain, created by `wrangler deploy`; `workers_dev` and preview URLs off.
- Staging D1 `laundry-staging` created in APAC (near Cambodia).

**Alternatives.** `staging.laundry.angder.app`: a second-level subdomain, which Cloudflare's free Universal SSL certificate (`*.angder.app`) doesn't cover; it would need an advanced certificate. `laundry-staging` stays one level deep.

**Consequences.** `NUXT_PUBLIC_SITE_URL` per environment is set in its `$env` block as a public var. Laundry shares the account with NUK: every laundry resource is named `laundry-*`, and the CI token should be scoped to what laundry deploys.

## D9. Flat error body

**Context.** Spec §9 says errors are `{ code, message, fieldErrors? }`. NUK sends h3's shape (`{ statusCode, message, data: { code, … } }`). Spec §12 asks for the request id in logs; a user's screenshot should lead to them.

**Decision.**
- `/api/**` errors answer with the flat body `{ code, message, fieldErrors?, requestId }`, written by our Nitro error handler (`server/error-handler.ts`), registered before Nuxt's.
- 5xx bodies are fixed (`INTERNAL`); a library's own 4xx text is replaced by a generic message.
- **Messages are English.** The app shows its own translated text for each `code` (km/en) and falls back to the server's message. The server never translates.

**Alternatives.** h3's nested shape: what `createError` gives for free, but not the spec's contract, and every client reads `data.code`. Server-side translation: the server would need each request's language, and the app already owns its strings.

**Consequences.** `ofetch` exposes the body as `error.data`, so the app reads `error.data.code` either way. Field errors from server validation are English fallbacks; forms validate on the client first, in the user's language.

## D10. Rate limits

**Context.** Spec §12 asks for rate limits on sign-in, the public ticket lookup and the webhook. NUK uses Cloudflare's Workers rate-limit bindings: no extra service, counted per address at the edge.

**Decision.**
- Workers rate-limit bindings, keyed on `cf-connecting-ip`: `RATE_LIMIT_PUBLIC` (`/api/public/**`, 300/min) and `RATE_LIMIT_WEBHOOK` (`/api/webhooks/**`, 600/min). Namespace ids `3001`/`3002` on staging (`4001`… for production), apart from NUK's in the same account.
- Generous numbers: Cambodian mobile carriers put many customers behind one address. The ticket token's 128 bits, not the limit, stop guessing.
- Sign-in is limited by Better Auth's own rate limiter (M1.4). `/api/health` is never limited.

**Alternatives.** A counter table in D1: a write per request. Cloudflare WAF rules: zone configuration outside the repo, coarser.

**Consequences.** Nothing is limited in dev, tests or the Node build (no binding). Cloudflare counts per location and lets a few requests past: a bound on abuse, not a quota.

## D11. Worker body cap

**Context.** Nitro 2's Cloudflare entry reads the whole request body into memory before any route runs, so `readValidBody`'s 64 KB limit comes too late to protect the Worker's memory. NUK found this and wraps the entry.

**Decision.** `server/cloudflare-entry.ts` wraps Nitro's Cloudflare entry (wired in `nuxt.config.ts` → `nitro:init`, Cloudflare builds only). It counts `/api/**` body bytes as they arrive and answers `413` past 64 KB; otherwise it passes the already-read body on. Routes still check again.

**Alternatives.** Trust `Content-Length`: a chunked body has none. No cap: a large body costs memory on every request that sends one.

**Consequences.** One cap for every API route today; a future upload route adds its own limit in `workerBodyLimit`. Checked under workerd (`wrangler dev`) with and without `Content-Length`.

## D12. Tables arrive with their first user

**Context.** The spec places `audit_events` and `idempotency_keys` in the `platform` feature. M1.3 builds the server core, which has no write yet that needs them.

**Decision.** `audit_events` lands with the first privileged write (M1.5, platform creates a shop); `idempotency_keys` with the first idempotent action (M2.3, order create). Each comes with its helpers, tests and `reference/` page then.

**Alternatives.** Create both now: tables and helpers without a caller, documented before they're used.

**Consequences.** The first migration comes with Better Auth in M1.4.

## D13. Better Auth endpoint lockdown

**Context.** Spec §5: Better Auth's organization, member, invitation and access-control endpoints are blocked for everyone with `403`; shops and owners are made only through `/api/platform/**`. Better Auth mounts every plugin's endpoints, including the admin plugin's (create user, set role, impersonate) and account updates. NUK closes them with an allowlist answering 404.

**Decision.** An **allowlist** of the endpoints the app uses (`get-session`, `sign-in/username`, `sign-out`, `change-password`, `list-sessions`, `revoke-other-sessions`); every other `/api/auth/*` request answers **`403 FORBIDDEN`** in our error format (spec's status). Server code calls `auth.api.*` directly and isn't affected. Platform roles: `user` (everyone; the spec's "empty" role) and `superadmin`; neither is granted any of Better Auth's own admin or organization statements.

**Alternatives.** A blocklist of the spec's four groups: leaves sign-up, email sign-in, the admin plugin and any endpoint a later version adds open. NUK's 404: the spec asks for 403.

**Consequences.** A new page needing an endpoint adds it to `AUTH_HTTP_ENDPOINTS` after reading that endpoint's checks in the installed version. Sign-up is also disabled in the config.

## D14. Session lifetimes

**Context.** Spec T16: owners 30 days sliding, no cap; super admins 12 h idle, 7-day cap. §17 asked whether Better Auth's global `expiresIn` allows per-role lifetimes and an absolute cap, and whether renewal issues a new cookie value. Read in better-auth 1.7.25 (`api/routes/session.mjs`): a session is renewed when `expiresAt − expiresIn + updateAge ≤ now`, by `internalAdapter.updateSession`, which runs the `session.update` database hooks with the request's current session in `ctx.context.session`.

**Decision.**
- Owners: Better Auth's own `expiresIn` 30 days, `updateAge` 1 day.
- Super admins: the `session.create` and `session.update` hooks set `expiresAt` to `min(now + 12 h, createdAt + 7 days)`. A super admin's session is then always due for renewal, so every use moves it (one write per platform request, acceptable for one or two admins), never past the cap. Better Auth refuses the expired session itself, on every route, `/api/auth/get-session` included.
- **Renewal keeps the token:** the same session row and cookie value, a new `expiresAt` and cookie `Max-Age` (checked in a test).

**Alternatives.** The spec's fallback: our own idle and cap checks in `requirePlatformPermission`. They would leave Better Auth's session alive elsewhere (the app would see a session the platform API refuses), and need a `lastSeenAt` write of our own, since `updatedAt` only moves once a day.

**Consequences.** Depends on Better Auth passing the current session to the update hook; the faked-time tests (`identity.auth.test.ts`) fail if an upgrade changes that. No cookie cache is configured: with one, renewal could be skipped.

## D15. Accounts: username and a placeholder email

**Context.** Spec P4: owners sign in with username + password, no email. §17: Better Auth's `user.email` is required. Phone keyboards capitalize and add spaces.

**Decision.** Every user gets `email = <userId>@users.invalid` (RFC 2606 reserved domain): unique, never shown, never mailed (nothing sends email). Usernames are trimmed and lowercased (`normalizeUsername`), at creation and **at sign-in** (a `before` hook rewrites the body, because Better Auth validates the characters before its own normalization).

**Alternatives.** A fake real-looking domain: could someday receive mail. Leaving sign-in case-sensitive: owners locked out by their keyboard.

**Consequences.** Better Auth's sign-in response includes the placeholder email: the app never displays `email`.

## D16. The first platform admin

**Context.** Spec §14: a seed task creates the super admin from env and refuses if one exists. A Cloudflare Worker has no command line to run a Nitro task on. NUK has no seed: its first admin signs up and is promoted by hand in SQL; Laundry has no sign-up.

**Decision.**
- `seedPlatformAdmin` (identity) creates the admin on a **temporary password**, guarded inside the batch (no super admin may exist).
- Locally: `pnpm seed:admin` (`scripts/seed-admin.ts`) writes a super admin straight into the local SQLite database; running it again resets the password.
- Deployed: no seed path yet (Q18 in `current-state.md`).

**Alternatives.** A one-time setup endpoint: an open door on every deployed Worker until used. Typing the hash by hand: error-prone.

**Consequences.** The password is never sent to the Worker or stored in clear; the temporary password must be changed at the first sign-in.

## D17. One shop per user in the database

**Context.** Spec T4 asks for a unique index on Better Auth's `member.user_id`; §17 asked whether our migration can add one without breaking the generated schema.

**Decision.** A hand-written migration (`0001_member_one_shop.sql`, made with `drizzle-kit generate --custom`) adds `member_user_id_unique`. It isn't in the Drizzle schema (Better Auth generates that table's definition), so drizzle-kit neither generates nor drops it.

**Alternatives.** The spec's fallback: enforce it in the platform service only.

**Consequences.** A second membership fails in the database whatever writes it (tested). A future Better Auth migration that rebuilds `member` must keep the index: the test catches its loss.

## D18. Sign-in limits

**Context.** Spec §12: sign-in rate-limited per IP and per username. Better Auth's limiter keys on address and path only.

**Decision.** Better Auth's limiter (`storage: 'database'`): `sign-in/username` 5/min and `change-password` 5/min per address. Ours, in a `before` hook: 10 tries per 10 minutes **per username** across addresses, counted in Better Auth's `rate_limit` table (`username:<name>`). Both only where Better Auth enables rate limiting (production builds).

**Alternatives.** Per address only: a guess spread over many addresses isn't slowed.

**Consequences.** Someone who knows an owner's username can block their sign-in for 10 minutes. Accepted: owners stay signed in for 30 days, and the platform admin can sign them out and reset the password. The per-username count is approximate under concurrency (read then write), enough for a bound on abuse.

## D19. Platform actions and their audit rows

**Context.** Spec §9 lists the platform's shop routes; §6 says `audit_events.shop_id` is null for a platform action. M1.5 builds them: the platform acts on any shop, by the id in the path.

**Decision.**
- The **shops** feature owns the use cases (`shops.service.ts`). It asks **identity** for the organization and owner statements (Better Auth's tables are identity's) and **platform** for the audit row, and runs one batch.
- A platform action's audit row has `shop_id` **null** and the shop as its target (`target_type: 'shop'`). A shop's own history (M2) will have its `shop_id`.
- The super admin types the owner's **temporary password** (spec §4 screen). It's hashed on the server with Better Auth's `hashPassword`, never logged or audited, and must be changed at the first sign-in (password rules: D29).
- Versions: `shop_settings.version` is the shop's version for every platform change (rename, suspend, resume). The batch's `requireOneChange` decides a stale write; there is no separate early check.
- `authorizeShop` refuses a super admin with `403 NO_SHOP` **even if a membership row exists**, and the owner lookups skip super admins, so a stray row can't let the platform act in a shop.

**Alternatives.** A server-generated temporary password shown once (NUK): stronger by default, but the spec's form has the admin choose it and tell the owner. Revisit if admins pick weak ones. `shop_id` set on platform rows (NUK): mixes the platform's actions into the shop's own history.

**Consequences.** `/api/platform/**` takes a shop id from the path, the one place a shop id comes from the client; it never reaches a shop route. Platform routes are pinned to the spec's statements by `server/tests/routes.test.ts`.

## D20. The app shell

**Context.** Spec M1.6: layouts, sign-in, change password, account, i18n, the data composables. NUK's shell serves several workspaces, server rendering and identity checks; Laundry has one SPA session.

**Decision.**
- **One session source: `/api/me`.** It carries what the UI needs and Better Auth's session doesn't (shop, status, statements, `mustChangePassword`). Loaded before the first page draws; `useSession().end()` is the one session boundary.
- **Better Auth's endpoints through `apiFetch`**, not Better Auth's client: five JSON calls (sign in, sign out, change password, list and revoke sessions) with our error handling, generation checks and no extra client bundle or plugin setup.
- **Route access as a pure function** (`accessRedirect`), applied by one global middleware; tested rule by rule.
- **i18n:** `@nuxtjs/i18n` 10.6, `no_prefix` (no locale in URLs), the choice in the `laundry_locale` cookie, English default (D4), files in `app/locales/` (`restructureDir: 'app'`).
- **E2E:** a production build on a seeded local database, Chrome through `playwright-core` (no `@nuxt/test-utils` page helpers): one build per run, every file shares it.

**Alternatives.** Better Auth's Vue client (`useAuthClient`): its own error shape and state beside ours. A locale prefix (`/km/...`): URLs that change with the language for screens behind sign-in, for no gain.

**Consequences.** Better Auth's error codes are mapped to text in `errors.code.*`. A 401 anywhere ends the session in the app.

## D21. Contrast and fonts

**Context.** `@nuxt/a11y` reported 20 contrast failures: white text on Nuxt UI's default `primary-500` (sky) is about 2.8:1. Khmer rendered with a system font that doesn't stack vowel signs (D7 asked M1.6 to measure contrast; i18n.md asked M1.6 to choose the Khmer font).

**Decision.**
- `--ui-primary` is `primary-700` in light mode and `primary-400` in dark mode (`tailwind.css`): white on sky-700 and sky-700 on white both pass AA.
- Fonts: Inter, then Noto Sans Khmer, self-hosted by `@nuxt/fonts` at build. Noto Sans Khmer is declared in `nuxt.config.ts → fonts.families` with the `khmer` subset (`global: true`): as a fallback in the font stack, `@nuxt/fonts` doesn't fetch it by itself.

**Alternatives.** A darker palette (`blue`): changes the look the owner chose (D7). A system Khmer font: missing or broken on many Android phones.

**Consequences.** The build downloads fonts from Google once (CI and local); the deployed app serves them itself. No contrast warnings in the dev server after the change.

## D22. The price list
**Replaced by D31** (the slip studio). Kept for history.

**Context.** Spec M2.1: shop settings and the price list (service types, price items, archive). Prices are integers in the shop's currency (T12), and the spec leaves open how edits look on a phone and how big a list may be.

**Decision.**
- **The currency changes only while the shop has no price item, archived included.** A price is an amount in that currency: switching KHR → USD would turn 13,500៛ into $135.00. Checked inside the settings save's batch (`requireEmptyPriceListStatement` from pricing), so a price added meanwhile can't slip through. `GET /api/shop/settings` says `currencyLocked`.
- **An item's service type is its own shop's, by the database:** a composite foreign key `(shop_id, service_type_id)` → `service_types (shop_id, id)`. The service checks "active" inside the batch.
- **Caps: 50 active service types, 300 active items per shop**, checked inside the batch. Lists are then answered whole (`{ items }`): the price list is reference data for pickers (orders, M2.3), not a growing list.
- **Edits are pages** (`/prices/items/:id`), not modals: Back works without our own history handling, and the unsaved-changes guard is a route guard. The overlay wrappers stay deferred until an overlay holds input.
- **Archived, never restored (yet).** An archived entry is visible on its tab; restoring it is added when an owner asks.
- Owner writes are audited in the shop's own history (`shop_id` set): settings, service types, price items.

**Alternatives.** Converting prices on a currency change (rates the spec rules out, P7). Paginating the price list (a picker would page). Modal editors (Back closes the page under them without the overlay wrappers).

**Consequences.** A shop that wants another currency archives nothing: it needs an empty list, so in practice the currency is chosen before the first price. A shop with more than 300 active prices is refused with `409 PRICE_LIST_FULL`; raise the cap if a real shop needs it.

## D23. Customers
**Replaced by D31** (the slip studio). Kept for history. **Phone normalization later dropped:** `libphonenumber-js` is removed; a phone is free digits only (shop profile: up to 11), stored and shown as typed, with no E.164 or region check.

**Context.** Spec M2.2: search, create, edit, anonymize, phone normalization, one customer per phone in a shop (spec §6, §16). The spec says phones are normalized "on the server" and that a duplicate phone offers the existing customer.

**Decision.**
- **Normalization lives in the shared contract** (`shared/contracts/phone.ts`, `libphonenumber-js/min`, region KH). The server runs it on every request, so the stored value is always E.164; the app runs the same code for its messages and to show `012 345 678`.
- **The database decides duplicates**: a partial unique index on `(shop_id, phone_e164)`. A violation is `409 PHONE_TAKEN` with a field error; the app then finds that customer by searching the phone and offers "Open …". The error body stays the flat `{ code, message, fieldErrors }` (D9).
- **Search** matches the name (literal, any case) or, for 3+ digits, digits anywhere in the E.164 number after dropping Cambodia's leading `0` (`012 345` finds `+85512345…`). A scan of the shop's rows, like every text search on D1 (`containsText`).
- **Anonymize** sets the name to `''`, the phone and note to `null`, and `anonymized_at`; the customer leaves the list and can't be edited again. Telegram links are revoked in the same batch once they exist (M4).

**Alternatives.** Normalizing in the service only (the app would duplicate the rule for its messages). A `PHONE_TAKEN` body carrying the other customer (a second error shape). A full-text index (D1 has FTS5, but a shop's customers number in the hundreds).

**Consequences.** A phone search by name-like text never matches digits, and a search under 3 digits is a name search. `libphonenumber-js/min` adds its phone metadata to the app bundle and the Worker (the smallest of its metadata sets).

## D24. Orders
**Replaced by D31** (the slip studio). Kept for history.

**Context.** Spec M2.3: create (task flow, `Idempotency-Key`), list, detail, lines, state actions, payment, Today (spec §7, §8.1, §9). The spec also says "no slip → a ticket is generated in the batch", but tickets (table, tokens, serials, batches) are M3.1–M3.2. It leaves open what happens to a paid order whose lines change, and what a replayed request answers.

**Decision.**
- **Tickets wait for M3.** Orders are created without a ticket; M3.1 adds `tickets` and gives every order that has none a generated ticket (a one-off backfill in that step), so "every order has a ticket" holds from M3 on. Until then nothing reads tickets ([D12](#d12-tables-arrive-with-their-first-user)).
- **The state machine is shared** (`ORDER_TRANSITIONS` in `shared/contracts/orders.ts`): the server enforces it, the app shows only the allowed actions from the same table. `orders.rules.ts` holds the server's other pure rules (snapshots, piece limit, "keeps the lines"). Each transition is a conditional update at the version read and in an allowed status, then `requireOneChange`.
- **Totals on the server only.** A line is pieces × price or grams × price per kg ÷ 1000, rounded half up to a whole riel or cent; the order total is their sum. Requests carry price item ids and quantities, never prices or totals (the contract rejects them).
- **Edits keep snapshots.** An edit names kept lines by `lineId` (their names and price stay) and new lines by `priceItemId` (priced now). The lines are deleted and inserted again in the edit's batch.
- **One payment per order, for the whole total** (spec: `payment_status` paid / unpaid). **A paid order's lines can't change** (`409 ORDER_PAID`), its note can: there is no refund or top-up in Phase 1, so a total that moves after payment would be wrong either way. Cancelling a paid order is allowed and notes `paidBeforeCancel`.
- **A replay answers with the record as it is now**: `idempotency_keys.response` stores the record's id, not a copy of the first response. A copy would show a stale order after later changes; the work itself never runs twice.
- **History is `order_events`**, one row per action with its actor. Of order actions only cancel (owner-only, `order: ['cancel']`) also writes an `audit_events` row.
- **Today** counts orders per status, unpaid (not cancelled), made and collected since Phnom Penh midnight (UTC+7, no daylight saving: `startOfShopDay`), and lists ready and unpaid orders (10 each), in one batch.

**Alternatives.** Building `tickets` now without slips or batches (a table half-specified until M3). Partial payments (a `payments` table; the spec has none). Letting a paid order's total change and marking it unpaid again (silently turns a paid order into a debt). Storing the full first response (stale on replay). Auditing every order action twice (`audit_events` and `order_events`).

**Consequences.** M3.1 owns the backfill of tickets for orders made before it. A shop that wants to change a paid order cancels it and makes a new one. The customer page shows the customer's latest 10 orders (`?customerId=` on the order list).

## D25. The paper-slip flow and slip templates
**Replaced by D31** (the slip studio). Kept for history.

**Context.** Testing M2.3 with the owner's eyes: a shop owner shouldn't have to learn our process. Shops already work from a paper slip, a grid of clothing items with a box for each, a service tick, an amount and paid / not paid. The platform runs each shop as a managed service: the super admin sets a shop up to match its slip, and the owner only takes orders. This changes the spec's shop flow (§4, §8.1), by the owner's choice.

**Decision.**
- **The platform sets shops up from slip templates.** A template is a ready-made price list (services, items in slip order, a price per item and service, a currency), kept by the platform (`/api/platform/templates`, `template: ['read', 'write']`).
- **A shop gets a copy, not a link.** Creating a shop from a template writes the shop's own service types and price items in the same batch. A later template change never touches an existing shop's prices or its orders' totals; a fix to a template reaches only new shops.
- **One JSON definition per template** (`slip_templates.definition`), validated by a shared Valibot schema, instead of service, item and price tables: it's read whole and copied once, never searched. The shop's copy goes into the real `service_types` / `price_items` tables, so orders keep their constraints.
- **Mobile first for the shop app**: content up to 640px wide, centred on larger screens; the platform's editors (templates, later the receipt designer) use the full width.
- **Next** (separate PRs): the owner's two pages (a slip-like order form and an orders board), then a receipt image rendered from a design bound to order data and sent on Telegram. Rendering was checked first: resvg (WebAssembly) on Workers shapes Khmer correctly over a background image; a render costs ~350 ms of CPU (Workers Paid plan).

**Alternatives.** Live templates that shops follow (one edit silently reprices many shops). Template tables per service, item and price (more joins, no query needs them). A default list hard-coded in the app (no per-shop slip). Keeping the owner as the one who builds the price list (the cost the owner wants gone).

**Consequences.** The super admin needs a way to change a shop's slip after it's created (D26). The template editor starts from a usual Phnom Penh slip (wash & iron, dry clean, iron × common items) to save typing; its Khmer names need the owner's review.

## D26. The platform keeps each shop's price list
**Replaced by D31** (the slip studio). Kept for history.

**Context.** D25 makes the owner an end user: the platform sets the shop up and makes later changes on request (feedback, new items, price changes). The rule so far was "the platform admin never reads shop data" (spec §5), and the owner held `price: ['write']`.

**Decision.**
- **The owner reads the price list and never changes it** (`price: ['read']` only). Changes go through the platform.
- **The super admin keeps a shop's price list** through platform routes, `/api/platform/shops/:shopId/service-types|price-items` (platform `price: ['read', 'write']`). The shop comes from the path, checked to exist (404 otherwise, `platformShopActor`); the same pricing services and guards run, and the audit row lands in **that shop's** history with the admin as actor.
- **The rule narrows, it doesn't go:** a super admin still never reads a shop's orders or customers, and `/api/shop/**` still answers them `403 NO_SHOP`. A price list is configuration the platform sets, not the shop's customers' data.
- The app shows the same price list pages in both places; a scope (`providePlatformPriceScope`) says where they read, write and link.

**Alternatives.** The owner keeps editing (the learning cost D25 removes). The platform signs in as the owner, or impersonates (no honest audit trail, shares a password). A copy-from-template-again button instead of editing (loses the shop's own changes). D30 allows a copy only into an empty price list, where there are no changes to lose.

**Consequences.** A price change needs the platform; a "contact support" link comes with the owner's pages. The shop's settings (phone, address, currency while the list is empty) stay the owner's for now.

## D27. The owner's two pages
**Replaced by D31** (the slip studio). Kept for history.

**Context.** D25: the owner should use the app like the paper slip, without learning a process. M2.3 built a three-step wizard (find or create a customer, search a dropdown for each line, review), an order list, Today, and Start / Ready / Collect as separate actions.

**Decision.**
- **New order is one screen shaped like the slip**: phone and name, both optional; a tab per service with a box per item (steppers for pieces, kilograms typed); a note; paid or not; Save. After saving, the order number is shown large ("write it on the bag") with Next order.
- **The person at the counter** (`customer: { kind: 'counter', phone, name }`): a phone finds the shop's customer with it, or makes one in the order's batch; no phone makes a walk-in customer (no name or phone, one per order, hidden from the customers list). A name typed for a known phone is ignored. Two orders making the same new phone's customer at once: the second batch fails on the phone's unique index, resolves again and uses the winner (no duplicate). `customer: { kind: 'existing', id }` stays for picking a customer.
- **Why a walk-in is a customer row**, not a null `orders.customer_id`: making the column nullable needs a table rebuild in SQLite, and on D1 dropping `orders` would cascade to `order_lines` (D1 keeps foreign keys on). A customer row with no name and no phone needs no migration and keeps every order's customer join.
- **The orders board is the home**: Waiting (received, or in progress from before) / Ready / Done (collected or cancelled), with counts, a search across all, and one big button per order: Mark ready, then Collected. An unpaid order asks: **paid now and collected** (the payment with its `Idempotency-Key`, then the pickup at the version the payment left; if the pickup fails, the payment stays recorded and the order stays ready) or handed over unpaid.
- **No Start button.** An order goes from received straight to ready; the status stays for orders that have it.
- **More** holds customers, prices (read only, D26), settings, account and **Contact support** (`NUXT_PUBLIC_SUPPORT_URL`). Today, the order list and the wizard are removed; `/orders` goes to the board.

**Alternatives.** A bottom tab bar (three destinations fit the drawer and the in-page buttons). One "collect and pay" server action (a second idempotent write path for little gain: the two calls are each safe to retry). Requiring a phone (paper slips often have none).

**Consequences.** The customers list can't show walk-ins (by design). Telegram linking for a walk-in is per order (spec §8.2: no phone, order-only link). Q7 (paid orders' lines are locked) is unchanged.


## D28. The receipt on Telegram
**Partly replaced by D31:** the receipt designer becomes the studio and links are per order; the renderer, the Khmer fix and the outbox stay.
**Partly replaced by D32:** text is shaped by fontkit and drawn as paths; the one-word-per-`<text>` fix is gone.

**Context.** D25: the customer's paper slip becomes a picture on Telegram, in the shop's own look, plus a message when the order is ready. The spec planned pre-printed QR slips (M3), a ticket page, and grammY for the bot (M4). The owner chose to start with the receipt image and a QR on the counter's screen; printed slips later, if shops want them. Rendering on a Worker has no browser: it must shape Khmer correctly with what runs in WebAssembly.

**Decision.**
- **A receipt design per shop, kept by the platform** (like the price list, D26): the shop's slip artwork as a background (PNG or JPEG, ≤ 1 MB, 200–2000 px a side, stored as base64 in `receipt_designs`) and fields placed on it in its pixels, each bound to the order: a detail (shop, number, date, customer, phone, total, paid or not, note), a price item's quantity, a paid / not-paid tick, a service's tick. Platform statement `receipt: ['read', 'write']`; the upload is the one route the Worker lets past 64 KB.
- **The server renders the PNG with resvg (WebAssembly) and Noto Sans Khmer** (OFL, bundled). resvg drops a space after a Khmer vowel sign and misshapes Khmer after Latin text in one run, so **each word is its own `<text>`**, measured by resvg and placed with a fixed gap. Ticks are drawn shapes (the font has no ✓). The designer draws the same fields in the browser; **Preview** asks the server for its own PNG, which is exactly what the customer gets. A render costs ~0.1–0.7 s of CPU (Workers Paid, Q8).
- **Linking at the counter:** the saved-order screen and the order page show a QR (`t.me/<bot>?start=<token>`), new each time, valid a day, stored as a SHA-256. Scanning opens the platform's one bot (spec P9), which asks for the person's phone with Telegram's share-contact button. **Their own contact** (`contact.user_id` is the sender) **matching the customer's phone** links every order of the customer; anything else (another number, "Only this order", a walk-in with no phone) links that order only (spec §8.2). Links are per shop.
- **Messages:** right after linking, the order's receipt (the PNG with a short caption, or the same as text while the shop has no design); then **ready** and **collected**. They're queued in the change's own batch (the outbox, `notifications`, one row per chat) and sent by `notifications:deliver` every minute and at once after the change, with backoff and at most 5 attempts; a blocked bot ends that chat's links. Messages are in the shop's language (D6) and name the shop.
- **Bot API over `fetch`**, not grammY: two methods and one webhook don't need a framework. The webhook is authenticated by Telegram's secret header.

**Alternatives.** Satori (no Khmer shaping). HarfBuzz in WebAssembly for text (harfbuzzjs builds its callbacks with runtime WebAssembly compilation, which Workers forbid). A fixed receipt layout with the shop's colours (no shop's own look). Browser Rendering (a headless Chrome per receipt: a paid add-on, slower, and a second code path for tests). The background in R2 (another binding and an orphaned-file problem for a file read whole on every render). Pre-printed QR slips first (printing and stock to manage before any shop asked).

**Consequences.** Spec steps M3.1–M4.2 are replaced: no ticket batches, no `/t/:token` page yet. M4.3 follows the spec: reminders (§8.5) through the same outbox, and the order page shows whether the customer is on Telegram and what was sent. A shop without a receipt design still gets text receipts. A verified link follows the customer, not the phone: a later phone change on the customer doesn't move it. Text on the canvas in the browser and in the PNG can differ slightly in Latin letters (the designer falls back to the app's sans font); Preview is the reference.

## D29. A 6-character password, nothing else

**Context.** Spec §12 asked for at least 10 characters and a leaked-password check (Better Auth's `haveIBeenPwned`). The owner chose a shorter, free password (2026-11-17): staff sign in on a shared counter phone, and the check refused short, easy passwords that shops want to use.

**Decision.** A password is **6–128 characters, any characters**: `MIN_PASSWORD_LENGTH = 6` in `shared/contracts/identity.ts`, the one rule for the app's forms, the contracts, Better Auth (`minPasswordLength`), and the server's own password writes. The `haveIBeenPwned` plugin is removed, so sign-in and password changes call no outside service.

**Alternatives.** Keep 10 characters with the check (the spec). Keep the check with 6 characters (it would still refuse `123456` and most short passwords people choose).

**Consequences.** Weaker passwords, accepted by the owner. What still protects accounts: sign-in limits per address and per username (D18), the platform admin can sign an owner out everywhere and reset the password, and a super admin's session is short (D14). Revisit with the first real shop, or if an account is taken over.

## D30. A template into an existing shop, while its price list is empty
**Replaced by D31** (the slip studio). Kept for history.

**Context.** D25 copies a template only when a shop is created. A shop created without one (or before its slip's template existed) could only be filled item by item. D26 rejected copying a template again because it would overwrite the shop's own changes.

**Decision.**
- `POST /api/platform/shops/:shopId/apply-template` `{ version, templateId }` (platform `price: ['write'], template: ['read']`) copies an active template's price list and currency into the shop, exactly as a new shop gets them (`newPriceListStatements`).
- **Only while the price list is empty:** no service type and no price item, archived included. Otherwise `409 PRICE_LIST_NOT_EMPTY`. Nothing is ever replaced or merged.
- One batch with its guards: the shop's version (`shop_settings.version`, D19), the empty list and the template still active, so a price or an archive landing between the read and the write stops it. Audit `shop.apply-template` in the platform's rows (D19), the template id in `data`.
- The shop's detail (`PlatformShopDetail`) says `priceListEmpty`; the shop page offers the template picker only then.

**Alternatives.** Replace or merge into an existing list (loses the shop's changes, and orders' lines keep the old price items). Only on the price list page (shared with the owner's read-only view, D26).

**Consequences.** A shop's price list starts from at most one template; after that it's edited by hand. The currency follows the template, which is allowed because the list is empty (D22).

## D31. The slip studio: a template is the paper slip

**Context.** The owner tried the D25–D30 flow and found it still too much to learn, for owners and for the platform. Paper slips have no price per item: a box per item for a count, a service tick, one handwritten amount, and paid / not paid. The price grid (item × service), the customers section, and a receipt designer separate from the order form all came from the old model. The owner chose to start again from the slip (2026-11-17).

**Decision.** The full plan, steps and open questions are in [`plan.md`](plan.md). In short:
- **A Canva-like studio** (desktop, platform only) designs **templates**, over a photo of the shop's paper slip or from a blank canvas: shapes, text, images, shop info, and form fields (number, text, checkbox, choice, plus the fixed-meaning Order No., date, phone, amount and paid). Templates are owned by the platform and **attached to shops** by it. Each publish makes a fixed version, and an order keeps its version.
- **The owner's portal has three items:** Overview (today's orders and Create order), Templates (choose the default among the attached ones), Orders. An order is the filled slip: values as JSON against its template version, plus phone, amount, paid and status (`open`, `picked_up`, `cancelled`).
- **One SVG for screen and customer:** a shared function draws a design with its values, the studio shows it and the server renders it to PNG with resvg (text: see D32). The customer scans a QR and the bot sends that PNG.
- **Removed:** price lists and service types, customers, order lines and the order states of D24, the separate receipt designs, apply-template, reminders. **The amount is typed by the owner**, not computed. The migrations restart from `0000` (only test data exists).
- **Kept:** identity and tenancy, platform shop management, the server core, the app shell, Telegram over `fetch` with its outbox.

**Alternatives.** Simplify the D25–D30 flow (the owner's earlier proposal, still built around the price grid). A canvas library such as Fabric or Konva for the studio (two drawing paths, browser and server, that drift apart). Templates shared with every shop (a template made from one shop's photo carries that shop's name).

**Consequences.**
- The spec's step plan (§18) and D22–D27 and D30 no longer guide work; `plan.md` does.
- The rule "the server recomputes totals" has nothing to recompute: the server still sets the order number, date and template version, and checks every value against the template version.
- A shop with no attached template can't take orders, so the platform attaches one when it creates the shop.

## D32. Studio canvas and slip text
**Partly replaced by D34:** the canvas no longer uses Moveable + Selecto; the fontkit text stays.

**Accepted by the owner 2026-11-17 (plan Q13, Q14).** Replaces D28's Khmer fix (one `<text>` per word) and settles plan §6.3–6.4.

**Context.** Plan §6.4 asked for a spike before choosing the studio's interaction library, and §6.3 kept D28's Khmer fix (resvg, one `<text>` per word). The spike (`app/spike-studio`, `shared/spike-studio`, `server/spike-studio`; page `/spike/studio` on the dev server only; deleted in S1, still in git history at commit `20ac250`) built a small studio on the plan's design: one JSON design, one shared SVG builder, Moveable + Selecto over the SVG, and the same SVG rendered by resvg on the server. Findings:
- **resvg shapes Khmer wrongly, even one word at a time:** `សេវា` draws as `សោ`, `ប្រើប្រាស់` and `ខោ` lose or misplace vowels. 2.6.2 (installed, latest stable) and 2.7.0-alpha.2 draw the same wrong glyphs. So D28's receipts are wrong for common words today.
- **fontkit 3.0.0** (pure JavaScript, MIT) shapes Khmer **glyph-for-glyph the same as HarfBuzz** (glyph ids and positions compared on 5 test strings, including whole mixed Khmer + Latin lines). **fontkit 2.0.4 does not** (a stray glyph before `ស្ត្រី`, a wrong mark in `ក្រុម`). It runs in the browser and in workerd (tested with wrangler): ~5 ms to lay out a line and ~6 ms to rasterise it once warm, no `nodejs_compat` needed. Bundle: ~387 KB minified, ~158 KB gzip.
- **harfbuzzjs still can't run on Workers** (D28's reason, re-tested with 1.6.4: its start-up compiles WebAssembly at runtime, which workerd forbids).
- With text drawn as glyph paths, **the studio's SVG is byte-identical to the server's**, and the browser's pixels match the server PNG (0 of 24,640 ink pixels differ by more than 25%).
- **Moveable 0.53 / vue3-moveable 0.28 and Selecto 1.26 / vue3-selecto 1.12** work on Nuxt 4 / Vue 3.5 over an SVG canvas, at any zoom: press-and-drag, resize, rotate, shift-click and box selection, group drag, snapping to the canvas centre and to other elements, plus our own undo/redo, arrow nudges, Ctrl+scroll zoom about the pointer and Space+drag pan (16 Playwright checks pass). Neither package has had a release since December 2023.

**Decision.**
- **Text is shaped by fontkit 3 in the shared builder and written as glyph `<path>`s.** The SVG holds no `<text>`; resvg only rasterises, with no fonts. The same font files (`NotoSansKhmer-Regular/Bold.ttf`) are loaded by the studio and the server. This replaces D28's one-word-per-`<text>` fix.
- **Moveable + Selecto drive the canvas, and never own the design.** Transparent boxes over the SVG, one per element, are their targets; each drag, resize or rotate event writes x, y, w, h or rotation into the design JSON, and the SVG is rebuilt from it. Swapping the library later touches only this layer.
- **Guard fontkit with tests:** a unit test compares fontkit with harfbuzzjs (which runs in Node) on a corpus of Khmer and mixed strings, so an upgrade that breaks Khmer fails in CI.

**Alternatives.** Polotno (commercial licence, React, renders on a server only through a headless browser). Konva for the whole studio (no SVG export and no Workers rendering: a second drawing path; it stays the fallback for the handles layer only). Keep resvg's text (wrong Khmer). harfbuzzjs (not on Workers). fontkit 2.0.4 (wrong Khmer). Measure in the browser with canvas and draw `<text>` (the server still draws with resvg, so the customer's image stays wrong). Fabric or Konva (two drawing paths, rejected in D31). Writing our own handles (more work now; still possible later, since the library only drives the JSON).

**Consequences.**
- fontkit 3.0.0 was published on 2026-11-11, so it is very new: pin the exact version and keep the HarfBuzz comparison test.
- Moveable and Selecto are unmaintained: pin them and keep them behind the studio's canvas component; fork (MIT) if a bug needs fixing.
- **On-canvas text editing needs an HTML editor over the SVG** (the SVG has no text to edit): show a `contenteditable` box in the same font while editing, and redraw paths when it closes.
- **Lines wrap only at spaces and new lines (Q14).** Khmer has no spaces between words, and each runtime's `Intl.Segmenter` splits words differently (workerd and Node gave different results), so automatic breaks could differ between the studio and the PNG. The platform puts a space or a new line where a long Khmer line may break.
- A Vue detail the spike hit: after a click selects an element, Vue passes Moveable its new target one tick later, so Moveable's "start dragging" must run only while the mouse button is still down. Otherwise the next gesture drags instead of resizing.

## D33. Studio scope: photo first, English only, shop details copied to the order
**Owner, 2026-11-17 (plan Q9, Q10).**

**Context.** Planning the studio's details (plan §5). The plan listed a full Canva-like editor (S2–S5) before any shop could take an order. AGENTS.md requires every screen in English and Khmer. Shop info elements (plan §5.4.4) read the shop's details when the slip is drawn, but an order's image must never change (plan §4).

**Decision.**
- **The main use is a photo of the shop's paper slip with form fields on it.** Shapes and text are for small touches and blank designs. Form fields are what most templates need; shapes and text tools matter for blank designs. (The same day the owner chose PRs by area, so the whole studio, S1–S5, is one PR before the owner portal: plan §9.)
- **The studio is English only:** an exception to the English + Khmer rule, because only the platform uses it. Its strings still go through `en.json` under `studio.*`, so Khmer can be added later; the locale test doesn't require `studio.*` keys in `km.json`, and Khmer falls back to English. The slip itself, its text and the field labels (English and Khmer, both required to publish) are not affected.
- **Shop info elements stay** (shop name, phone, address, logo), and **each order keeps a copy of the shop's details** (name, phone, address, logo image id, currency, language) when it's saved. The slip is drawn from that copy, so an old slip never changes when the shop does.

**Alternatives.** Build only the drawing tools first (most templates don't need them). Translate the studio (cost with no user who needs it). Drop the shop info elements (a phone change means editing and republishing templates). Draw shop info from the live shop details (old slips would change, against plan §4).

**Consequences.**
- S2 changes `test/unit/locales.test.ts` to exempt `studio.*` from the key parity check, and `docs/standards/i18n.md` to say so.
- Step 1's schema gets the copy column on `orders` (plan §7).

## D34. The studio canvas: our own interaction layer
**Owner, 2026-11-17.** Replaces D32's choice of Moveable + Selecto (the fontkit part of D32 stays).

**Mostly superseded by D35** the same day: with AI-made artwork and fields only, the canvas keeps Moveable + Selecto. What stays from D34: each element drawn as its own piece (R1), the behaviour spec (cut to fields), and our own interaction layer as the fallback.

**Context.** The owner tested the studio built in PR B and found it worked badly. Measured with the CPU slowed 4× (a normal laptop) on a 50-element slip: frames of 150–200 ms while dragging, and a group drag blocked for 24 s. Causes:
- every pointer move rebuilt the whole slip SVG and re-shaped every text with fontkit;
- the SVG was re-parsed each time;
- Moveable re-measured every element to snap.

Other problems:
- Moveable and Selecto needed workarounds to hand a gesture from one to the other, and the press-and-drag bugs came from there;
- a CSS `scale()` made outlines thick when zoomed in;
- zoom jumped about 170% per wheel notch;
- neither library has had a release since 2023.

The owner pointed to [opentempl](https://github.com/noah-thing/opentempl) (MIT) as the reference. It draws with SVG too (one renderer for screen and export), and handles interaction in its own HTML overlay with no canvas library. The owner first asked for Konva. Konva would draw the screen with a second painter, beside the SVG the server rasterises, which is the drift D31 rejected.

**Decision.**
- **Each element is its own memoised SVG component**, built from the same per-element output as the server's `slipSvg`, so a move redraws only what moved. Shaped text is cached.
- **The slip is drawn at the zoomed size** (no CSS scale). An **HTML overlay in screen pixels** holds the hover outline, the selection box and handles, the box select, the snap guides and the text editor. It is our own code, modelled on opentempl's `SelectionOverlay`, `transform.ts` and `snap.ts` (MIT notice kept on anything copied).
- **Behaviour is specified first:** `studio-behaviour.md` (removed 2026-12-01 with the canvas Studio's retirement), with a source and a test for every rule (Phase 0). The owner accepted its recommendations (Q-S1–Q-S5).
- **A performance budget is tested:** the spec's P4.
- **The server is unchanged:** the design JSON, saving, publishing, and `slipSvg` → resvg.

**Alternatives.**
- **Keep Moveable + Selecto and only fix the redraw:** faster, but it keeps the fragile hand-off and two unmaintained libraries.
- **Konva for the screen, with a shared layout feeding both painters:** possible, but it adds a painter and a pixel-parity test to keep the two from drifting.
- **Konva's own text:** different Khmer from the customer's PNG.
- **Polotno:** commercial, React.

**Consequences.**
- About 1,000 lines of interaction code are ours: geometry with unit tests, against a spec.
- `vue3-moveable` and `vue3-selecto` are removed in R3.
- The canvas e2e tests drive the overlay's own elements.
- New canvas behaviour is added to `studio-behaviour.md` first, then built.

## D35. AI-made artwork and fields only
**Owner, 2026-11-17.** Replaces the Canva-like studio of D31 and plan §5; D33's main use (a slip with fields on it) becomes the only use.

**Context.** The studio was being rebuilt as a full design editor (D34): text, shapes, icons, images, rotation, snapping and text editing, with a spec of about 110 rules. The owner observed that AI tools now design a slip, or redesign a photo of a shop's paper slip, faster and better than a hand-made editor would let the platform do. The app only needs to say **where the owner's values go** on that slip.

**Decision.**
- **The slip's look is artwork made outside the app** (AI or any design tool) and uploaded. It carries everything printed: the shop's name, contact details, labels, boxes and lines.
- **The studio only places form fields** on the artwork: the field types of plan §5.3, choice groups, fixed-meaning fields, the fill order, Try it, publish checks. No text, shapes, lines, icons, images, shop info elements or rotation; the design's elements are fields only.
- **Artwork formats:**
  - **PNG and JPEG** are stored as uploaded.
  - **SVG is drawn to a PNG in the platform's browser** at upload; only the PNG is stored. The browser shapes Khmer correctly and, drawing an SVG as an image, runs no scripts and fetches nothing. The server's resvg would draw an SVG's `<text>` with wrong Khmer and no fonts (D32), and an SVG would need cleaning before it could be trusted. The platform sees the PNG before saving.
  - **Over 1 MB:** re-encoded in the browser as JPEG to fit the existing limit (D28).
- **Size:** the canvas, and the customer's PNG, take the artwork's size (200–2000 px a side).
- **AI stays outside the app** for now: no API keys, no cost per design, no prompts to maintain.
- **Kept:**
  - the server: templates, versions, publish, attach, the PNG through the shared SVG builder and resvg;
  - fontkit for the values (text fields can hold Khmer, the amount shows ៛);
  - the canvas's Moveable + Selecto (D32), with rotation turned off;
  - each element drawn as its own piece (R1).

**Alternatives.**
- **The Canva-like studio** (D31, D34): far more code and edge cases for what an AI tool does better.
- **An AI button inside the app:** cost and keys now; later, once we know which tool makes good slips.
- **Storing the SVG and drawing it with resvg:** wrong Khmer, missing fonts, and SVG cleaning.
- **PNG and JPEG only:** simpler still, but AI tools often give SVG.

**Consequences.**
- **Element types removed** from the design schema: text, rect, ellipse, triangle, line, icon, image, shopInfo. **Base fields removed:** rotation, opacity, locked, hidden, name. The staging database has test data only; templates made before this must be made again.
- **Templates start** from an artwork or a copy (no blank canvas).
- **Studio code removed:** the Text, Elements, Shop info, Uploads and Layers tabs and the Resize dialog.
- **The behaviour spec is cut** to the rules that apply to fields.
- The shop's logo and the Shop info preview (plan §5.4.4 before) are dropped; the order still keeps a copy of the shop's details for its currency and language (D33).

## D36. English only, and Cancel and copy for mistakes
**Owner, 2026-11-17.** Replaces D4 (English default, Khmer second) and D6 (the shop's customer language); answers plan Q7.

**Context.** Two questions came up after D35:
- **Khmer screens.** With D35, a shop's slip carries its own language: the artwork is made by AI or a designer, in Khmer if the shop wants. Keeping every screen in two languages (two string files, a language switch, `{ en, km }` labels on every field, a shop language setting, a Khmer review of every PR) cost effort on every change.
- **Editing a saved order (Q7).** The owner first chose editing. An edit, though, needs rules for a number already written on the bag, an image the customer may already have, a fixed template version, paid or picked-up orders, and a history of old values.

**Decision.**
- **The app is English only.** `km.json`, the language switch, the shop's `language` setting and the Khmer half of field labels are removed.
  - **A field's label is one free-text string;** the platform writes it in Khmer for a shop that reads Khmer.
  - **`@nuxtjs/i18n` stays with one locale.** It keeps strings out of components, as AGENTS.md requires, and bringing Khmer back would be a second file. Removing it would touch about 40 screens for no gain now.
  - Noto Sans Khmer stays for text users type (labels, a text field's value) and for the slip's values.
- **No edit after save.** On the order page, **Cancel and copy** cancels the order and opens Create order filled with its values; the owner fixes and saves a new order (new number, new QR).
  - "Edit while open and before the customer scans" can be added later if shops ask: it keeps the number and needs no resending.

**Alternatives.**
- **Keep Khmer screens:** right for owners who can't read English. Not chosen: the owner judged the slip in Khmer enough. If owners struggle, `km.json` comes back.
- **Remove `@nuxtjs/i18n` too:** see above.
- **Full editing (Q7 as first chosen):** rules and code for each case above.
- **Cancel only:** the owner retypes everything.

**Consequences.**
- AGENTS.md, `docs/standards/i18n.md` and the review checklist drop the Khmer rules.
- **Labels:** the design's labels change from `{ en, km }` to a string. The staging database has test data only; templates must be made again.
- **The `shop_settings.language` column is no longer read or written.** Dropping it is a later migration (expand, then contract: operations.md → Migrations).
- Step 3 builds Cancel and copy instead of an edit.

## D37. The owner's counter: New order, Preview, save once, reprint
**2026-11-18.** The first owner milestone of plan step 3, built to the product design notes (`docs/product-design/`, removed 2026-12-01; sheets 01, 02, 10, 11). Keeps D31–D36; the Studio and AI import are untouched.

**Context.** The guide asks for the shortest complete counter loop first: an attached template → fill → preview → save → a number for the bag → print → reopen. A double tap, a retry and a reprint must never make a second order or change the slip. The existing pieces (the design's fields, `checkFill`, the `orders` table, the shared SVG builder) are reused; nothing in the schema changes.

**Decision.**
- **Intake is a form, not the slip-tap filler.** New order lists the design's fields as rows in the fill order (sheet 01): counts with − and + (an empty box counts from 1, − on 1 empties it), text, choices, phone, the amount typed by hand (free-entry slips keep manual amounts, plan §6.8) and Paid / Not paid. `SlipFiller` stays for the studio's Try it.
- **Preview is a second step of the same page** (`?step=preview`; the form stays mounted, so Edit brings back every field exactly as typed). Previewing creates nothing; the Order No. box shows a placeholder.
- **The version the owner filled is sent, and only accepted while it is the latest.** `POST /api/shop/orders` takes `templateVersionId`; the server accepts it only if its template is attached to the shop and published (404 otherwise), checks every value against it (422 `SLIP_VALUES_INVALID`, by field), and guards **inside the batch** that the template is still attached and has no newer version (409 `TEMPLATE_CHANGED`: the app reloads the slip and keeps what still fits). A value is never stored against a version the owner didn't see.
- **One `Idempotency-Key` per New order page,** kept for every retry (`runIdempotent`): a double tap, two requests at once or a retry after a lost answer make one order; a replay answers with that order even after the platform published again.
- **The order page is the saved screen and the reprint.** It draws the slip from the order's own version and shop copy; `?saved=1` adds "Order saved" and Next order; Save & print opens the browser's print dialog once the artwork has loaded. Print again never saves; the browser can't tell whether paper came out, so it is always offered.
- **Printing is the browser's print of the same SVG** (`.print-slip`, a print stylesheet), not a second renderer: what prints is what the server's PNG draws. Paper size in millimetres is later work (guide → Print).
- **Artwork for shops:** `GET /api/shop/templates/:id/images/:imageId` (an attached template's latest version) and `GET /api/shop/orders/:id/images/:imageId` (the order's own version), each serving only an image its design draws. The platform's image route stays platform-only.
- **Statements:** shop `template: ['read']`, `order: ['create', 'read']` for owner and staff (staff not assignable yet, spec P3).
- **`open` is shown as "Received"**, `picked_up` as "Collected" (guide → interaction contract); the stored values don't change.
- **The page shrinks above the phone's keyboard** (`interactive-widget=resizes-content` in the viewport), so the bottom bar's Preview stays in reach while typing.

**Alternatives.**
- **The server always uses the latest version:** a Publish between opening the form and saving would check (or store) values against fields the owner never saw.
- **A server PNG for printing:** one more request per print and a raster on paper; the SVG prints sharp and is already equal to the PNG (D32).
- **Expose `/api/platform/images/:id` to shops:** it would serve any template's artwork to any shop.

**Consequences.**
- No migration: the `orders` columns of step 1 are enough. `orders.values` is typed as `SlipValues`.
- Left for the next milestones (current-state → Open questions): the 768 px content width the guide proposes, a zero-padded number (`#002139`), remembering a chosen default (sheet 05), the Telegram QR on the saved screen (plan step 4), the Orders list and search, Mark paid / Picked up / Cancel and copy.
- **Scoped by the City Laundry pilot (§3, 2026-11-20):** on a manual-total slip (no count or weight linked to a price), **Save order** is the primary action on the form itself, with Preview beside it; both paths run the same checks, the same `POST /api/shop/orders` with the version and one `Idempotency-Key`, and land on the order page. The customer and the pickup day sit behind **More details** below the slip's fields, opened by themselves when they hold something (a copied order's customer). A priced slip keeps Preview, then Save, with the customer above the fields.

## D38. The owner portal's rest: Orders, actions, Paper slips, Telegram
**2026-11-18.** The rest of plan steps 3 and 4 that is small to medium, on top of D37. The Ready / In progress lifecycle, item pricing, customers, redesign requests, the phone Studio and AI import stay out (they change D31's product rules or are large).

**Orders and search.** `GET /api/shop/orders` takes `search`: an exact order number (`12`, `#12`) or a phone as typed (`012 345 678`), never a partial text match. The number has its unique index; the phone gets `(shop_id, phone)` (migration `0002`). Text that is neither matches nothing: the slip's other values are JSON and not searched. Filters: state and paid. All in the URL.

**Actions** (plan §3 step 7, §4, D36).
- **Mark paid** takes an `Idempotency-Key` (architecture → Idempotency), **Picked up** and **Cancel** don't (repeating them changes nothing: the second answers 409 `INVALID_STATE`).
- **The rule is checked twice:** `canDo` before the batch for a clear 409 `INVALID_STATE`, and the same condition in the `UPDATE`'s `WHERE` with the version, so a change landing in between stops the batch.
- **Paid stays apart from the state:** an order can be paid while open or after an unpaid pickup, never once cancelled. **An unpaid pickup is allowed** after the app asks; its audit row records who and when (implementation guide → sheet 04). **A paid order can be cancelled** and keeps showing it was paid; refunds are a pilot decision (product notes).
- **Cancel and copy** cancels first, then opens New order (`?copy=<id>`) on the same template's latest version with the values that still fit; the new order gets its own number and key. If the owner leaves New order, the old order stays cancelled: that is what the confirmation says.
- **Statements:** `order:pay` and `order:pick-up` for owner and staff, `order:cancel` for the owner only.

**Paper slips** (plan §3 "Templates", §4; implementation guide → sheet 05).
- **The page is "Paper slips", first in More** (the guide's name and place; the plan's Templates). It lists the attached, published slips with sample values, Make default and Use for a new order (`/orders/new?template=`).
- **The default has no `version`.** "Make this one the default" says the whole change, and repeating it changes nothing, so the last choice wins. One batch clears the old flag, sets the new one, guards that the template is still attached (404 otherwise) and writes the audit row.
- **New order remembers** (plan §4, current-state Q17): with several slips and no default, the slip the owner picks becomes the default. If remembering fails, the order still goes on with that slip.
- **Statement:** `template:set-default`, owner only.

**Telegram** (plan step 4, §8; Q11: no phone check).
- **The QR is made per view.** `POST /api/shop/orders/:id/telegram` makes a new token each time the order page shows the card (valid a day, only its hash stored; the daily purge removes it). That's a write, so the statement is `order:share` (owner and staff), and the answer also lists what the order's chats were sent. No bot name in the deployment: 409 `TELEGRAM_NOT_SET_UP`, and the app hides the card.
- **The scan is idempotent.** `/start <token>` links the chat to that order and queues `slip:<order>:<update>:<chat>` in one batch, both "insert or nothing", so Telegram's repeats of one update change nothing. **A new scan is a new message** (the key has the update's id), so a customer who lost the picture scans again and gets it again. The webhook answers at once and delivers that order's slip after the answer (`waitUntil`); `notifications:deliver` (every minute) sends what's left, with backoff.
- **The picture is the order's own slip**: its version, its values and its shop copy, rendered by the same SVG builder (`renderFilledSlip`), with the shop's name, the number and the amount as the caption. A suspended shop or a missing order: skipped. A blocked bot: skipped, and every link to that chat ends.
- **The QR on screen** is drawn from `uqr`'s matrix as SVG rects (no `v-html`). It has not yet been scanned from a real phone.

## D39. The product notes' larger items: lifecycle, customers, prices, HTML templates, requests, paper size
**Owner, 2026-11-18.** The owner asked for the large items of `docs/product-design/` in one PR, following the product notes: the full lifecycle, the price list and customers, HTML + Satori templates with AI import, redesign requests and paper size. **This replaces plan §4's "no ready step" and D31's removal of prices and customers.** One commit per item.

**Lifecycle** (product notes → Owner portal and order lifecycle).
- **States:** Received → In progress → Ready → Collected, and Cancelled. Received may go straight to Ready; Ready may go back to In progress (rework); only a Ready order is collected; any open order may be cancelled. Paid stays apart.
- **Stored as a new `stage` column** (`received`, `in_progress`, `ready`) beside `status` (`open`, `picked_up`, `cancelled`), not as new statuses. Changing `status`'s CHECK means rebuilding `orders` in SQLite, and dropping `orders` cascades to its Telegram rows (D1 enforces foreign keys and ignores `PRAGMA foreign_keys=OFF`). `0003_order_stages` adds the column in place; a test applies it to a database with a linked order and checks nothing is lost. The app shows one state: the stage while open, else the status.
- **"Ready for pickup" on Telegram** is queued in the batch that marks the order ready, one per live chat. Its id carries the ready time, so a later Ready after a rework sends again and a repeat sends nothing. A rework takes back an unsent one. At send time it goes only if the order is still ready. A slip sent to someone who links after Ready says so in its caption.
- **Overview** counts received today (the shop's day), in progress, ready and unpaid, in one query; each opens the matching orders.
- **Statement:** `order:work` (start, ready, rework) for owner and staff.

**Customers** (product notes → customers; guide → sheet 06).
- **`customers`** (shop-owned): name, an optional phone (E.164, one customer per phone in a shop, a partial unique index), `version`. Never deleted: an order points at its customer.
- **An order names its customer** (`customer_id`, optional: a walk-in has none) and keeps the name it had then (`customer_name`), like the shop copy (D33). The server takes only the shop's own customer (404 otherwise); customers are never deleted and never change shop, so the read is enough and no guard rides in the batch.
- **New order** has a customer picker: type a name or a phone, pick one, or add one in a small dialog; a customer's phone fills the slip's empty Phone box. Customers, in More, lists them; a customer's page shows their orders (`GET /api/shop/orders?customerId=`). The route page puts the orders feature's list inside the customer page, so the two features don't import each other.
- **Search:** text that reads as a phone matches the phone exactly; anything else, part of the name (`instr`, D1's pattern limit).
- **Statements:** `customer:read`, `customer:write` for owner and staff. Audit rows name the changed fields, never their values.

**Prices and itemized orders** (product notes → price list, How a counter order is saved; guide → Delivery order 4). **Replaced by [D44](#d44-the-owner-fills-the-slip-the-platform-owns-everything-else):** manual total, no price list.
- **`price_items`** (shop-owned): a stable `key`, a label, `piece` or `kg`, the price in minor units, `active`, `version`. One item per key in a shop; archived, never deleted. The owner manages them on Prices (More); staff read them.
- **A slip opts in, field by field:** in the Studio a number field may carry a `priceKey` (D35's design gains one optional property; existing designs are unchanged). The platform uses the same keys across shops; each shop prices them. A slip with no linked field is free-entry and keeps the typed amount (D37).
- **The server prices** each linked count with a value from the shop's active items: pieces times the price, or kg to whole grams times the price per kg, rounded to the nearest minor unit, halves up (`shared/pricing.ts`, shared so New order shows the same running total). The amount is the total. The owner's amount must equal it, else 409 `QUOTE_CHANGED` and the app reloads the prices and shows the new total ("return the updated quote for owner review"). A key with no active price, or part of a piece, is 422 on that field.
- **`order_items`** keep each line as charged (key, label, unit, quantity, unit price, line total) with the price item it came from, in the batch that writes the order. A later price change never changes an order.
- **The promised pickup day** (`orders.due_date`, optional, not before the order's day) is set in New order and shown on the order.
- **Migration `0005`** adds `due_date` in place (hand-edited, as `0003`).
- **Statements:** `price:read` (owner, staff), `price:write` (owner).

**Paper size** (guide → Print, Delivery order 6).
- **A design may carry `paper: { widthMm, heightMm }`** (20–400 mm a side), set in the Studio's ⋯ → Paper size, with "Height from the artwork" to keep its proportions. Publishing fixes it in the version, so a reprint prints the same size. Missing, Publish warns (`noPaperSize`) and the slip prints at the paper's width as before.
- **Print uses it:** the order page adds `@page { size: W mm H mm; margin: 0 }` and sizes `.print-slip` to it. The canvas stays pixels for the screen and Telegram; millimetres are for paper only.
- **Not yet checked on a real printer** (the pilot's job, guide → Delivery order 6).

**Redesign requests** (product notes → AI-assisted design; guide → sheets 05, 09). **Replaced by [D44](#d44-the-owner-fills-the-slip-the-platform-owns-everything-else):** the owner asks through the Telegram support link.
- **The owner asks from Paper slips:** a photo of their slip (scaled in the browser like an artwork, ≤ 2000 px and ≤ 1 MB; the server checks type and size from the bytes), Keep the layout or Redesign it, and notes. The dialog suggests a blank slip or covering customers' details. Their requests show with a status.
- **`template_requests`** (shop-owned, in the templates feature): the photo as base64 in the row, as `images` (D28), never served to another shop (404). The platform's queue (Templates → Requests) lists them oldest first by status; the platform starts one, declines it, or marks it done naming the template it made, at the version read, audited. Attaching that template to the shop stays the platform's usual step.
- **The photo's route** is `POST /api/shop/template-requests` with the bytes as the body (the Worker allows 1 MB on that path), like an image upload.
- **Statements:** `template:request` for the owner; the platform's `template:read` / `template:write`.

**HTML slips with Satori, AI import, the phone Studio** (product notes → Template Studio, Renderer candidate, AI-assisted design; guide → sheets 08, 09, Delivery order 5).
- **The spike passed first** (the product notes make Satori conditional on it): Satori 0.63.2 draws Khmer with Noto Sans Khmer like HarfBuzz (stacked consonants, vowels, ៛). `templates.html.test.ts` keeps checking it: the same Khmer line drawn by Satori and by our fontkit text (checked against HarfBuzz) must have the same width within 3 %. On Workers it runs as `satori/standalone` with its layout engine imported as a compiled WebAssembly module, like resvg.
- **Correction (2026-11-19): the spike didn't run on workerd.** Satori bundles harfbuzzjs (Emscripten) and started it when the module loaded: it read `self.location.href`, which a Worker lacks, so every route importing the renderer answered 500 on the Worker build (Studio's preview first), while Node dev and tests worked. HarfBuzz also fetched `hb.wasm` and compiled a small module for hbjs's `free` callback, both forbidden on Workers. `build/satori-workers.ts` (a Rollup/Vite transform in Nitro and the server tests) starts HarfBuzz on the first render from `harfbuzzjs/hb.wasm` imported as a compiled module (resolved from Satori's package, so the version Satori bundles) and passes the wasm `free` itself. Each replacement must match once, so a Satori upgrade fails the build rather than the Worker. `templates.workers.test.ts` loads and runs the renderer while compiling WebAssembly throws. Checked with `wrangler dev` on the staging build: the By weight preset with Khmer renders. Not a `pnpm patch`: Satori's dist is minified onto a few lines, so the patch was 1.7 MB.
- **An HTML slip is a design with `html`.** Its fields stay what they are (the owner's form, validation, prices, D35, D39); the markup lays the slip out and places them as `{{fields.<id>}}`. So templates, versions, attachments, orders, Telegram and print stay one flow: only the drawing differs. The artwork and the fields' boxes aren't drawn; an HTML slip has no Order No. element, so Publish needs `{{order.number}}` and `{{order.qrCode}}` in the markup instead (guide: "Publication requires the pickup number and the QR block"). **Replaced by [D45](#d45-an-html-slip-starts-empty-the-number-and-the-qr-are-optional):** both are warnings.
- **The markup is data:** `shared/html-slip/parse.ts` reads a strict subset (div, span, p, strong, b, em, small, br, hr; only `class`) and reports every problem with its line and column; `catalog.ts` checks utilities (layout, spacing, size, text, colour, borders) and placeholders against one versioned catalog (v1) that also writes the AI prompt; `build.ts` puts the order's values in as text, never markup. Nothing reaches `innerHTML`: the server draws the SVG, and the app shows it as an image (`svgResponse`, with a CSP that allows nothing active).
- **Placeholders (v1):** `shop.name`, `shop.phone`, `shop.address`, `order.number`, `order.date`, `order.dueDate`, `order.total`, `order.paymentStatus`, `order.phone`, `customer.name` (New order's customer picker), the blocks `order.itemLines` (the priced lines) and `order.qrCode` (the order's Telegram link when the page has made one, a sample before), and `fields.<id>`.
- **AI import (v1):** one JSON object `{ version: 1, name, html, reviewNotes? }`; unknown keys and versions are refused with the key named, broken JSON with its line and column. Copy AI prompt writes the brief, the canvas and paper size, the tags, utilities, placeholders and the slip's own fields, and the answer's shape. The platform's own AI does the work (no AI call from the app).
- **The HTML Studio** (an HTML slip opens it instead of the artwork canvas): Edit (the markup and its problems), Fields (labels, counts with a price key, the paper size), Preview (the server's PNG with a blank, typical or crowded sample). On a phone these are tabs and switching keeps the draft; from `lg` the editor and the preview sit side by side. It saves and publishes like the artwork studio (`useTemplateDraft`). New template gains "HTML (an AI's answer)", with a sample to start from.
- **For the owner:** New order's preview and the order page show the server's SVG (`POST /api/shop/orders/preview`, `GET /api/shop/orders/:id/slip?qr=`), and Paper slips shows each attached template's sample the same way (`GET /api/shop/templates/:id/sample`, the shop's details and sample values); Telegram gets its PNG through resvg; print prints the image at the version's paper size.
- **Not done:** the guide's two-pane HTML editor with syntax highlighting, and checking the printed QR with a phone (the pilot).

## D40. HTML-first Template Studio

Create template opens a new split editor with an unsaved, empty design; a preset picker fills the starter HTML and intake fields. Existing orders retain their issued versions. Templates created from artwork stay available through their saved routes. The implementation reuses version checks and the Satori renderer. The selected intake preset and stable field bindings are part of the design JSON fixed at publish. Its implementation plan and AI binding contract (`html-template-studio-plan.md`) were removed on 2026-12-01, after D49 retired the HTML editor.

## D41. Images and inline SVG in HTML slips

**Owner, 2026-11-19.** An HTML slip (D39, D40) had no way to show a picture: the parser took text tags only. The owner wants fixed images on a slip, and inline SVG because an AI can draw the shop's logo as SVG. **This reverses D35's "no images" for HTML slips only**; artwork slips stay as they are.

**Decision.**
- **Fixed images only.** `<img src="image:<id>" class="…">` draws an image from the platform's library (`images`, D28): PNG or JPEG, ≤ 1 MB, uploaded as before (an SVG file is drawn to a PNG in the browser at upload, D35). `src` must be `image:` and an image id; anything else (`http:`, `data:`, another attribute) is a markup problem with its line and column. No per-shop logo placeholder: the same image is on every shop's slip.
- **An image is never edited or deleted,** so a published version that names one always draws the same. Save, Preview and Publish refuse an id that isn't in the library (422 `UNKNOWN_IMAGE`, as artwork does), and a design whose images add up to more than 1 MB (422 `IMAGES_TOO_LARGE`): each one is embedded whole in every render.
- **Size:** Satori reads the image's own size. One side set (`w-24`) keeps its proportions; neither side set takes its natural size; both set fits it inside (`object-fit: contain`), never stretched.
- **Inline `<svg>`** is read as data by the same parser against an allowlist: `svg`, `g`, `defs`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, with geometry and paint attributes only. Paint is a colour, `none`, `currentColor` or a local `url(#id)`. **No `<text>`** (resvg would draw Khmer wrong, D32), no `href`, `<use>`, `<image>`, `style`, events or scripts. The root needs a `viewBox` (or `width` and `height`); its `class` sizes it like an `<img>`. Placeholders don't work inside it.
- **Both are drawn as images.** The builder writes each inline SVG back out from the parsed tree (only what the allowlist kept) as its own `data:image/svg+xml` image, the same path the QR takes, so its ids stay local and nothing from the markup reaches the SVG as raw text.
- **The Studio:** the sidebar's Images view lists the library (upload or pick) and puts the tag at the cursor. The AI prompt lists the slip's images by id and describes the inline SVG rules, so the AI can draw a logo.
- **Catalog stays v1:** the change only adds tags; every earlier answer still reads the same.

**Alternatives.**
- **A `{{shop.logo}}` placeholder** (each shop's logo, copied to the order as D33 does): the owner chose fixed images only.
- **`<img>` with any URL or a `data:` URL:** the render would fetch, or take bytes nobody checked.
- **Inline SVG passed to Satori as elements:** its SVG serializer writes attributes we'd have to trust; our own writer emits only the allowlist.
- **Uploaded SVG files kept as SVG:** D35's reasons hold (Khmer `<text>`, cleaning).

**Consequences.**
- No migration: images reuse `images`; `imagesOf` now also reads an HTML design's `<img>` ids, so rendering, the 422 checks and the shop's image routes cover them.
- The HTML preview route reads the database for the images (still platform-only).

## D42. The laundry item list for intake fields

**Owner, 2026-11-19.** Real paper slips (Linda Laundry, City Laundry) list nearly the same things: kilos, the same garments (shirt, trousers, coat, silk, dress, blanket, towel…), the services (wash & iron, dry clean, iron, express) and who received the order. In the Studio each field's price key was typed by hand, and a typo leaves the item unpriced because it must match a key in the shop's price list.

**Decision.**
- **One item list in code,** `shared/html-slip/items.ts` (`INTAKE_ITEMS`): a fixed key, an English label (D36), a group and a kind: `count` (pieces, priced by the key), `weight` (kg, priced by the key), `checkbox` (a service) or `text`. About 40 items in ten groups. Real slips change rarely, so a new item is a code change, not a platform table.
- **A count's field id is `<key>_count`; every other kind's is the key.** A count or weight field keeps the item's key as its price key, so templates and price lists use the same keys.
- **Curtains and bedding are both counted and weighed:** `curtain` and `blanket` count pieces, `curtain_kg` and `bedding_kg` weigh them. The platform chooses per slip.
- **The Studio's Intake fields panel gets Add from list:** search, groups, several items at once. Items the slip already has (a priced field by its price key, others by id) are ticked and can't be added twice. Add field stays for anything not on the list.
- **A third preset, Kilos and pieces (`mixed`),** follows the layout most paper slips have: kilos plus Shirt, Trousers, Dress, Coat, Blanket, Towel; Other (text); Wash & iron, Dry clean, Iron only, Express; Received by. By item and the services of every preset now come from the list; their fields are unchanged.

**Alternatives.**
- **A platform-managed item table:** more screens and an admin route for something that changes once in a long while.
- **Khmer labels in the list:** the app is English only (D36). A shop's Khmer goes on its slip artwork (D35).

**Consequences.**
- `HTML_INTAKE_PRESETS` adds `mixed`. This only adds a value, so saved designs still validate.
- Followed by [D43](#d43-the-slips-decide-what-is-priced-the-owner-sets-how-much): the shop's prices come from its slips.
- **Scoped by the City Laundry pilot (§1, 2026-11-20):** an item added from the list, and every preset field, is a quantity or a tick with **no price key** (manual total); the admin links a count or weight to its item under the Intake fields view's collapsed **Pricing**. A field id stays `<key>_count` (or the key). The field records the list item it came from (`item`), so the list finds it even when its id took a suffix; an older field is found by its id or price key, but only among fields of the item's kind (a text field called "Shirt count" isn't the Shirt count). Item rows say "Weight in kg" or "Service tick", so the weighed and the ticked Wash & iron read apart.

## D43. The slips decide what is priced, the owner sets how much

**Replaced by [D44](#d44-the-owner-fills-the-slip-the-platform-owns-everything-else)** (2026-11-20): manual total; the owner sets no prices.

**Owner, 2026-11-19.** Under D39 the owner made each price item by hand: key, label, per piece or per kg, price. The key had to match the slip's price key exactly, and nothing told the owner which keys their slips need. A typo, or a key the owner never added, left staff stuck at the counter with a 422. **This replaces D39's "the owner manages price items" (Prices: add, edit, archive).** Statements are unchanged: `price:read` for owner and staff, `price:write` for the owner.

**Decision.**
- **One fact, one role.** The item list (code, D42) says what items exist and whether each is per piece or per kg. The platform's template says which items a slip has. The owner says how much each costs at their shop. The server prices each order and keeps a copy of what was charged.
- **Price keys come only from the list.** The Studio's Priced as picks an item: per kg items for a weight, per piece items for a count. Publish errors on a key that isn't on the list (`unknownPriceKey`) or is in the other unit (`priceUnitMismatch`).
- **The owner's Prices page is built from the shop's slips:** one row per priced key on the latest version of each published template attached to the shop, once even when two slips share it. The name and unit come from the list; a key from before D43 takes its field's label and unit. The owner types only the amount. There is no Add price, no key, label or unit to type, and no archive.
- **`PUT /api/shop/prices/:key`** with `{ price, version }`, `version` null for a first price. The server checks the key is on the shop's slips (404 like a missing item otherwise, including a malformed key), writes the list's name and unit, and makes the row active. A stale version, or a second "first" price, is 409 `VERSION_CONFLICT`. Audited as `price.set` with the old and new amounts.
- **Missing prices show before the counter.** Prices and Overview say how many items have no price. On New order a count with no price is disabled and says "Ask the owner" (staff) or "Set it in Prices" (owner), instead of failing at save. The server still refuses one (422).
- **The platform sees progress, never amounts:** `GET /api/platform/shops/:shopId/prices` answers `{ needed, set }` for the shop page (`shop: ['read']`).
- **A price whose key left the slips stays,** under "Not on your slips any more", for the orders that name it. If the key comes back, its price is still there.

**Alternatives.**
- **Owner-made items with a key picker** (I4 as first proposed): the owner still chooses what to price, and can forget an item.
- **A zero price for an unpriced item:** a mistake would give work away. Disabled is safer.
- **The slip's label as the price's name:** two slips can rename the same item differently. The list's name is the same everywhere and names what is charged.
- **The owner's own extra prices, not on any slip:** nothing would use them. A new item goes on the slip through a request.

**Consequences.**
- No migration: `price_items` keeps its columns. A row is created by the first price, and `active` is set again by every price.
- `GET /api/shop/prices` now answers `{ currency, items }` (`PriceList`); New order reads the same answer.
- Attaching a template with new items to a shop adds "no price yet" rows for its owner, and the platform's shop page shows how many are set.
- Published templates with keys that aren't on the list still work, and their rows use the field's label. Publishing them again needs list keys.
- **Scoped by the City Laundry pilot (§1, 2026-11-20):** a slip is on a manual total unless the platform links a field. Priced as moved from each field card to a collapsed **Pricing** section; existing links are kept and still priced by the server. Pricing per kg or per piece still follows the field's unit.

## D44. The owner fills the slip; the platform owns everything else

**Partly replaced by [D56](#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated)** (2026-12-02): the owner sets prices, and the total is calculated.

**Owner, 2026-11-20.** After D39–D43 the owner had jobs a paper-slip shop never had: pricing price keys they didn't choose (D43), and a redesign request form (D39). The Studio had the platform link each field to a price key. A comparison with laundry software elsewhere (CleanCloud, Cents, Indonesian kiloan/satuan cashier apps, Philippine and Thai laundry POS apps) showed the usual model: the shop keeps its own service list, an order is a list of lines, and the receipt is a standard layout. The owner chose **not** to follow it: our shops keep working as they do on paper. **This replaces D39's prices and itemized orders, D39's redesign requests, and D43.**

**Decision.**
- **The owner's app is their paper slip.** A customer hands over clothes; the owner opens New order, fills the boxes they fill on paper today (counts, ticks, the total, the phone) and saves. The customer gets the slip on Telegram instead of on paper (it can still be printed).
- **The platform owns everything that changes the slip:** its layout, its items, its labels, and any prices. To change a price or add an item, the owner contacts the platform through the Telegram support link (`NUXT_PUBLIC_SUPPORT_URL`), shown on Paper slips and in More. The platform edits the template in the Studio and publishes; new orders use the new version, old orders keep theirs.
- **Manual total.** The owner types the total as on paper. The app does not calculate it. No price list, no price keys.
- **Kept from D39:** the lifecycle with **Ready** and its Telegram "ready for pickup" message; customers and the pickup day, behind New order's More details; paper size.
- **Removed:**
  - the owner's Prices page, its warnings on Overview and New order, and the platform's "Prices: n of m set";
  - `priceKey` on number fields, the Studio's Pricing section and its publish checks (`unknownPriceKey`, `priceUnitMismatch`);
  - server pricing (`shared/pricing.ts`, `QUOTE_CHANGED`, the itemized path in New order), `price_items`, `order_items` and the `price:*` statements;
  - redesign requests: the owner's dialog, the platform's queue, `template_requests` and `template:request`.
  The item list (D42) stays as the Studio's Add from list, for labels and field kinds only.

**Alternatives.**
- **The market's model** (the owner manages services, an order is lines, a standard receipt): easier to build, but the owner learns a new way of working and loses their own slip. Rejected: copying today's paper routine is the product.
- **Prices on the slip, typed by the platform** (a Price box on each count or weight, kept in the template version, so old orders keep their prices): the direction if a shop later wants the total calculated. Not built until a shop asks.
- **The owner types prices next to their slip's items:** gives the owner a setup job again.
- **Keep redesign requests for changes:** a form with a status is more than a message; the owner chose the Telegram link.

**Consequences.**
- No pilot shop has data, so the removal deletes code, routes, statements, locale keys, tests and `reference/` pages, and a migration drops `order_items`, `price_items` and `template_requests` (`order_items` first: it points at `price_items`). Staging's test orders lose their lines only.
- An HTML slip's `order.itemLines` placeholder has nothing to draw; it is removed from the catalog (a new catalog version only if a published slip uses it).
- The work plan is rewritten around this flow: [plan](plan.md).

## D45. An HTML slip starts empty; the number and the QR are optional

**Owner, 2026-11-20.** A new template started with the By weight preset's intake fields (Weight, Wash & iron, Dry clean, Iron only), and Publish refused an HTML slip without `{{order.number}}` and `{{order.qrCode}}` (D39). The owner wants the platform to decide what each slip has, as on the shop's paper slip. **This replaces D39's "Publish needs `{{order.number}}` and `{{order.qrCode}}`" for HTML slips;** an artwork slip still needs its Order No. element.

**Decision.**
- **A new template has no intake fields** beyond the built-in Phone and Amount (and the Paid / Not paid spots), and no markup (`blankHtmlSlip`). A preset, Add from list or Add field adds the rest.
- **The order number and the QR are warnings** (`noOrderNumber`, `noQrCode`): Publish names what the slip leaves out and why it matters, and goes ahead. The order still has its number and Telegram link; only the printout lacks them.
- **Empty markup is an error** (`htmlEmpty`), the only one said about it: a slip with no HTML prints nothing.
- **The publish dialog** groups "Fix these to publish" and "Check these", names fields by their label, and each line takes the admin to where it's fixed (presets, intake fields or the editor). With warnings, the button says "Publish version n anyway".

**Alternatives.**
- **Keep them required:** a slip without the pickup number can't be matched to its order at the counter. Rejected: that is the platform's call for each shop's slip, and the warning says so.

## D46. The owner's app has no setup screens; one place to attach a slip

**Partly replaced by [D56](#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated)** (2026-12-02): the shop's details and prices are the owner's.

**Owner, 2026-11-20.** A review of the owner and platform screens against D44 found jobs still left over: the owner edited the shop's name, phone, address and currency (all printed on the slip), and kept a customer book; the platform could attach a slip in three places (New shop, the shop's page, the Studio's Shops dialog) besides Publish and assign; the Studio had an editor font picker. **This extends D44.**

**Decision.**
- **The shop's details are the platform's.** The shop's page has a **Shop details** card (name, phone, address, currency) that saves them at the shop's version (`PATCH /api/platform/shops/:shopId`, all four fields, `shop:update` on the platform; the audit names the fields that changed). The owner's Settings page, `PATCH /api/shop/settings` and the shop statement `shop:update` are gone; the owner's app still reads `GET /api/shop/settings` to draw the slip.
- **No customer pages.** Customers stay as New order's picker under More details (search, Add). Gone: the Customers list and the customer page, `GET` / `PATCH /api/shop/customers/:id`, the orders list's `customerId` filter. The order page names the customer as plain text.
- **A slip is attached on the shop's page** (Templates card, and the Studio's Publish and assign for the shop it was set up for). Gone: New shop's template picker (a shop's own slip is built after the shop exists) and the Studio's Shops dialog with `GET /api/platform/templates/:id/shops`.
- **The Studio's editor uses JetBrains Mono only;** the font picker, its cookie and the Fira Code and Source Code Pro fonts are gone.

**Alternatives.**
- **The owner keeps the shop's contact details:** they print on the slip, so changing them is changing the slip (D44).
- **Keep the customer pages for lookups:** searching orders by number or phone finds the order; a paper-slip shop keeps no customer book.

**Consequences.**
- The `customers.version` column and the `(shop_id, customer_id, created_at)` index stay: a migration for them buys nothing now.
- Lint, typecheck and unit tests pass; the changed e2e files couldn't run on the Windows machine (sign-in timeouts, current-state).

## D47. The saved paper slip is the product

The owner opens the familiar fillable slip, saves it, and shows its QR. The customer scans it and gets the saved slip image in Telegram for later reference. Saved slips remain searchable for the shop. The platform designs, publishes and assigns templates.

This replaces the active counter and order-flow portions of D37–D39 and D44. Order tracking, payments, pickup, ready notifications and print workflows are outside this flow. Historical records and template versions remain readable. The [current plan](plan.md) is the implementation reference. Older decisions document the context in which they were made.

## D48. Review the paper slip before saving

The owner completes the published template's fields in a mobile form and reviews the paper design before saving. HTML slip previews run Satori and the existing template bindings in the browser. Artwork previews use the same SVG builder as the server. The saved slip number and Telegram QR are issued after Save. The platform has separate destinations for assigning a shop's slip and looking up catalog fields.

Today totals group stored charges by currency and use the shop's local day. Corrections void and replace the saved slip atomically, with both IDs recorded in audit events. The original keeps its paper design and entered values.

## D49. A standalone SVG slip template

The platform defines the owner fields, asks AI to draw SVG with those field keys, and pastes it into Templates for review. Draft setup is independent of a shop. A published version freezes the field schema and SVG, and a separate shop activation pins that version. The same SVG renderer produces the paper preview and the saved artwork using bundled Khmer fonts. Private PNG snapshots are reused for saved history and Telegram.

## D50. One mobile shell for both areas

**Owner, 2026-12-01.** The owner and the platform admin had two shells: the owner a 768px column with bottom tabs (`ShopShell`), the admin Nuxt UI's sidebar dashboard with a drawer below 1024px (`AppShell`). The owner wants one mobile-first app: the same container and the same bottom navigation for both. **This replaces the shell parts of D20 and D25** (the 640px shop column and the platform editors at full width) and the 768px column of the 2026-11-20 layout revision.

**Decision.**
- **One shell, `AppShell`,** for the shop and platform layouts. They differ only in their tab list. No `UDashboardSidebar`, no drawer menu.
- **One column, 640px wide at most** (`--container-page: 40rem`, `max-w-page`), centred on wider screens, for every page, the admin's included. Pages have one layout; viewport breakpoints don't change it. Content that must adapt uses container queries on the column.
- **Bottom tabs on level-1 pages; Back on level-2 pages.** Shop: Today · New slip · Saved slips · More. Platform: Shops · Templates · Catalog · More.
- **More in both areas** holds the area's other pages, Account, Appearance, support (shop) and Sign out. The app bar no longer carries the colour mode or the account menu.
- **The slip template editor shows its views in tabs** (Code · Fields · Preview), one at a time, instead of two columns.
- **A task's primary action is in the action bar** (`<BottomBar>`), docked above the tab bar on a level-1 page. Creating a record from an index stays the app bar's action.
- **Layout and UX only:** the palette stays a placeholder (D7).

**Alternatives.**
- **Keep the sidebar from 1024px for the admin:** two navigation models to build, test and document, for one person on a laptop.
- **Keep 768px:** on a laptop it reads as a stretched phone; 640px keeps line lengths and rows short and stays phone-like.
- **The editor side by side on wide screens:** brings back a second layout and a breakpoint for one screen.

**Consequences.** The standards in `responsive-layout.md`, `page-patterns.md`, `ui.md` and the review checklist describe the one shell. The platform gets a `/platform/more` page. `ShopShell` merges into `AppShell`. The e2e shell tests check both areas' tabs at phone width.

## D51. The slip template editor says where the template stands

**Owner, 2026-12-01.** A review of the editor after D50 found it hard to follow: **Save draft** showed on a created or published template with nothing to save; the editor and the list showed "Published v1" while the draft had unpublished edits; Publish appeared only on two tabs, disabled without a reason; **Required** hid inside each collapsed field, and a required checkbox had to be ticked on every slip; field errors showed as one message at the top; "Add custom" and "Add preset" (the catalog) looked like two equal choices; the Code tab mixed the prompt, the paste, the problems and the revision, apart from the preview. **This extends D49 and replaces D50's Code · Fields · Preview tabs.**

**Decision.**
- **Status in the header and the list:** Draft · Published vN · vN · Unpublished changes. The template's detail and list say `unpublishedChanges`: the saved fields or SVG differ from the latest version (the name isn't part of a version).
- **The action bar follows the state.** Save shows only while there are unsaved edits (and on a new template); Publish v{n} only while the draft differs from the latest version, disabled with its reason as a link to the tab that fixes it; an up-to-date template shows "Version N is published and up to date" and no buttons. Publish saves first and confirms what happens to shops ("Shops on v1 keep it until you activate v2 on their page"). Saves are explicit, not automatic: each one is one versioned, audited write.
- **A checkbox is never required.** The contract refuses `required: true` on a checkbox; the owner ticks it when it applies. A draft saved before D51 loads it as optional; published versions keep what they froze.
- **Tabs: Fields · Design · Try it.** Fields: the name, a note that shop name, slip number and date print automatically, and short rows (label, type, Required switch). **Required is set on the row only.** One **Add field** sheet has Custom (label, type) and From catalog (search, tick); tapping a row opens the same sheet to edit or remove the field. **Reorder** turns the rows into Top / Up / Down controls until Done (no drag library: a tap per step works on touch and with a keyboard). Phone and Total leave the type list once the slip has one. A field the schema refuses says so on its row after the first Save or Publish. Design: before an SVG, copy the prompt and paste; after, the paper preview (sample values) comes first, then its problems and Ask AI for changes, then the code: formatted on paste (one element per line, text untouched), no soft wrap, as tall as its content. Try it: the owner's form with the paper pinned above it; out-of-range values show as typed, **Check like Save** also asks for required fields; Sample values / Clear. A tab with problems shows a dot, not a count.
- **SVG problems in plain words.** Each problem names the field by its label, says what it means for the slip and what to do, and offers the action: **Ask AI to …** adds the precise request to "What should AI change?", **Remove field** when the slip doesn't need a field the SVG has no place for, **Go to Fields** for a field-key problem. The revision prompt keeps the precise technical wording for the AI.
- **Feedback:** a toast for success; a failure inline at the top, with Reload on a version conflict.

**Alternatives.**
- **Autosave:** removes Save but writes a version and an audit row every few seconds, and a conflict appears mid-typing.
- **A required checkbox as "must be ticked":** no shop field works that way; the owner would be blocked at the counter.
- **Fields edited in place (accordion):** a long list of open panels on a phone, and the Required switch still one tap away.

**Consequences.** `SvgTemplateDetail` and `SvgTemplateListItem` gain `unpublishedChanges`. The editor's sheets use `UDrawer` directly until the overlay wrappers exist (current-state → Open questions).

## D52. Versions and the shops on them

**Owner, 2026-12-01.** After publishing a new version, the owner's shop still used the earlier one and nothing said so: the Templates list and editor showed only the latest version; nowhere listed earlier versions or which shops used them; a shop's page offered only each template's latest version, so a shop couldn't go back to an earlier one; the Shops list said nothing about slips. The model was right (D49: a published version is frozen, a shop pins one, publishing moves no shop); its screens didn't show it. **This extends D49 and D51.**

**Decision.**
- **Publishing never moves a shop**, as before, and now says so: the Publish dialog lists the shops on this template with their versions; the success message counts those on earlier versions and links to Versions.
- **The editor's fourth tab, Versions:** every published version, newest first, its date, and its shops (links to their pages). **View** shows a version read-only (paper with sample values, fields). **Copy to editor** makes that version's fields and SVG the working copy, unsaved. **Move these shops to vLatest** confirms, naming the shops, and moves them in one write.
- **Moving shops is one batch** (`PUT /api/platform/slip-templates/:id/versions/:versionId/shops`, `{ template: ['write'], shop: ['update'] }`): each shop sends the version it was read on; a shop changed meanwhile stops the whole move (409) and no shop moves.
- **Rollback:** any published version of a live template may be activated, an earlier one included. The shop's **Paper slip** card says when a newer version exists (**Activate vN**) and **Change template or version** opens one sheet: template (searchable), versions newest first with Current / Latest, View, and a sentence saying what happens before **Activate vN**. The card's Activate vN opens the same sheet with that version chosen, so every change is confirmed the same way.
- **The Shops list** shows each shop's slip: none yet (warning), its template and version, or a newer one available.
- **Separate steps, not "publish and move":** check a new version on one shop before moving the rest.
- **The template's name stays live:** a version shows its template's current name. Slips print the shop's name, not the template's, so renaming changes no slip.
- **Reads of activations are the platform's own setting** (which version each shop uses, by shop name), not shop data: the platform still never reads a shop's slips, customers or orders.

**Alternatives.**
- **Move shops when publishing (a switch in the dialog):** one tap fewer, but a mistake reaches every counter at once.
- **Freeze the template name with each version:** a migration and a second name to explain, for a name no slip prints.
- **Drag a shop between versions:** a drag library for a list with a few shops.

**Consequences.** New routes: a template's versions, one version, the shop move, and the Shops list's statuses (`GET /api/platform/slip-templates/shop-status?shopIds=`). `ActiveSvgTemplate` gains `templateId` and `latest`. Tests cover two shops (moving one never moves the other), a stale move stopping every shop, rollback, and a version of another template answering 404.

## D53. The owner's form in counter order

**Owner, 2026-12-01.** The slip form was one list in template order, every field a row with the same look: an empty count showed a blank box between − and +, ticks and text looked like any other row, and nothing said how much had been entered. The catalog and the Add field sheet already group items (By weight, Tops, Bottoms…); the form should read the same way. **This extends D47–D49 for the owner's New slip and the template editor's Try it, which share one form.**

**Decision.**
- **Sections in counter order, worked out from what each field is:** Customer (phone and custom text fields) · the catalog groups in catalog order (By weight, Tops, Bottoms, Dresses and formal wear, Small items, Bedding, Bath and home, Other things) · Other items (custom counts) · Services (checkboxes) · Notes (the catalog's text items) · Total. A custom weight goes to By weight. Older slip designs' choices and Paid go to More. Within a section, the template's order. Empty sections don't show. No template change: every published version gets it.
- **Counts are tiles,** two per row: the label, a full-width − / + with the number between (a dash when empty, typing allowed), highlighted once counted, red with its message on a problem. *Replaced by one list per section ([D61](#d61-counts-are-one-list-per-section-and-the-action-bar-shows-the-total)).*
- **Weights move by 0.5 kg** with − / +.
- **Services are chips** you tap on and off (`aria-pressed`).
- **Running totals:** each laundry section's header shows what's entered ("4 pcs", "3.5 kg"); the action bar shows the slip's ("6 pcs · 3.5 kg") beside Preview, to check against the bag. A section with a problem turns its header red; Preview focuses the first problem **in page order**.
- **One form, `SlipFillForm`,** for New slip and Try it.

**Alternatives.**
- **The admin picks each field's section:** more control, but a field property every template must store and older versions lack. Add it only when a real template needs a field elsewhere (a custom "Remark" text lands in Customer).
- **Collapsed sections:** shop templates have 10–25 fields; a tap per section costs more than it saves.
- **Rows for counts:** the long list this replaces.

**Consequences.** `fillSections` and `fillTotals` (slip-fill) decide the order and the totals, with unit tests. `SlipFieldEditor` takes `layout: 'row' | 'tile' | 'chip'`; `SlipCountInput` takes `step` and `block`.

## D54. Cutover: the legacy template system is removed

**Owner, 2026-12-01.** Plan §4 kept the artwork and HTML templates (D31–D45), their APIs and renderer until every shop had an activated SVG version and every earlier receipt had a stored PNG. The staging deploy's report showed it on 2026-12-01: 6 receipts, 0 images pending, 0 shops on a legacy template, 1 on SVG. Production doesn't exist yet. **This completes D49 and D52.**

**Decision.**
- **Removed:** `/api/platform/templates/**`, `/api/platform/images/**`, `GET /api/platform/shops/:shopId/templates`, `/api/shop/templates/**` (list, default, sample, images), `POST /api/shop/orders/preview`, `GET /api/shop/orders/:id/images/:imageId`; the artwork and HTML renderers (`shared/slip/svg.ts`, `shared/slip/checks.ts`, `shared/html-slip`, Satori and its Worker build plugin); the owner's **Paper slips** page with Make default; the old tap-the-box filler and print helper.
- **One template per shop:** `GET /api/shop/slip-template` answers `{ active }`, the shop's activated version or `null`. New slip fills it; there is no template picker.
- **A new slip** must be on the shop's activated version: anything else (another version, another shop's, a made-up id) answers `409 TEMPLATE_CHANGED`, checked before and guarded inside the batch. The same answer for all of them, so nothing says whether a version exists.
- **Order inputs** `customerId`, `dueDate` and `paid` are gone (no screen sent them since D47; the server already stored `paid: false` for SVG slips), with the customers service. New slips store `null` / `false` in those columns.
- **A slip saved before cutover** is served from its stored PNG only; without one, `410 SLIP_IMAGE_MISSING`.
- **Kept:** the `template_shops`, `images` and `customers` tables and the design's artwork and HTML parts (saved slips point at those versions), and the `template:set-default` statement (no route checks it; it is the one statement staff lacks, an open question).

**Alternatives.**
- **Keep the legacy renderer for old receipts:** Satori, its build patch and two drawing paths kept alive to redraw images that are already stored.
- **Drop the retired tables now:** a destructive migration for no gain while they hold the history saved slips point at.

**Consequences.** The e2e counter test runs on an SVG template. Order, tenant and Telegram tests use SVG templates and activations; removing either activation guard fails them. Production must be created with SVG templates only.

## D55. A slip template's SVG up to 256 KiB

**Owner, 2026-12-01.** The SVG was limited to 64 KiB, but counted three ways: the save contract and the editor in characters, the SVG check in bytes, and the request in bytes with the fields and JSON escaping on top (64 KB). A large or Khmer-heavy SVG, well under its own limit, got `413` before any check, and the editor cut a long paste silently. AI-drawn slips grow with their content: detailed artwork is long path data.

**Decision.**
- **The SVG may be 256 KiB, counted in UTF-8 bytes** everywhere (`SVG_SOURCE_MAX`, `byteLength`): the contract, the SVG check and the editor's size problem. The editor no longer cuts a paste; an oversize SVG shows the size problem.
- **A template's create and save accept 512 KiB** (`SLIP_TEMPLATE_BODY_MAX`): the route's `maxBytes` and the Worker's cap for those two paths. Every other route stays at 64 KB.
- The element (1,000) and per-text (200 characters) limits stay.

**Alternatives.**
- **1 MB or more:** each version is a D1 row (2 MB at most), and the owner's phone downloads the SVG with New slip; a template draws no images, so 256 KiB of vectors is already detailed artwork. One constant to raise later.
- **Keep 64 KiB and only fix the counting:** still too small for an AI's detailed artwork.

**Consequences.** Tests: the contract and the SVG check refuse more bytes even with fewer characters; the Worker cap per path; an e2e save of a 200 KB Khmer SVG (removing the route's `maxBytes` fails it with `413`). Bound values are assumed not to count toward D1's 100 KB statement limit: checked on staging (current-state).

## D56. The owner keeps the shop profile and prices; the total is calculated

**Owner, 2026-12-02.** At the counter the owner types the total with nothing to work it out from (D44), and a Cambodian shop charges in riel or in dollars. The SVG can show only the shop's name, so a phone or address is drawn into each template's artwork, and changing it means republishing every template. The owner asked to set their own shop details and prices once, have every template use them, and get the total calculated, with the option to override it. **This replaces D44's "manual total" and "the owner sets no prices", and D46's "the shop's details are the platform's".** The platform still owns the template: its layout, fields and labels (D44, D49).

**Decision.**
- **The shop profile is the owner's.** **More → Shop profile:** name (the shop's one name: printed, and shown to the platform), phone, second phone, address, contact line (Telegram or Facebook), footer note, main currency, exchange rate. `PATCH /api/shop/settings` with `version` (beside the `GET` the slip already reads), owner statement `shop: ['update']`. The platform keeps `PATCH /api/platform/shops/:shopId` to fill it during setup. Both are audited with the fields that changed.
- **Profile placeholders in the SVG.** `shop_phone`, `shop_phone_2`, `shop_address`, `shop_contact` and `shop_note` join `shop_name`, `slip_number` and `slip_date` as system placeholders. An empty one draws nothing. **Copy AI prompt** tells the AI to use them and never to draw shop details as text. The slip's copy of the shop (D33) gains the new fields, so an old slip never changes.
- **Prices are the owner's, by item.** **More → Prices** lists every field on the shop's active version that can be priced: a whole count (per piece), a weight (per kg), a checkbox service (a flat fee per slip). Text, phone and total are not priced. A catalog field's price is stored under its catalog key (`shirt`, `wash_kg`), so it carries across templates and versions; a custom field's under its field key. The owner types amounts only; blank means no price. The page saves like any settings page: one **Save changes** sends the changed rows together (`PUT /api/shop/prices` with `{ items: [{ key, amount, version }] }`, `version` null for a first price, `amount` null to clear), in one write or none. A stale version, or a first price another save beat, answers `409`; a key not on the active version `404`. Audited as `price.set` with each old and new amount. Statements: owner `price: ['read', 'write']`, staff `price: ['read']`.
- **A missing price never blocks the counter.** An unpriced item is left out of the calculated total and the form marks it "No price". (D43 blocked the counter instead.)
- **Calculated total, manual override.** The form adds count × price, kg × price and ticked services. Total fills itself ("Calculated") until the owner edits it ("Manual", with **Use calculated** to go back). Save sends `amount`, `currency` and `totalSource` (`calculated` | `manual`). The server recalculates from its own prices and the version's fields. For `calculated`, a different result answers `409 PRICES_CHANGED` with the new total, and the form shows it before saving again. For `manual`, the owner's amount stands, and the server's calculation is saved beside it.
- **Each slip keeps its pricing:** the lines (key, label, quantity, unit, unit price), the calculated amount, the source, the prices' currency and the exchange rate used, in one JSON column (`orders.pricing`). A past total stays explainable after prices change.
- **Currency.** The main currency (`KHR` | `USD`) is the prices' currency. Each slip saves its own currency: Total has a ៛ / $ switch, starting on the main currency. The slip's currency is its shop copy's `currency` (D33), which already says what the amount is drawn in and what Today adds up by: no new column. Switching sets Total back to calculated (blank when nothing converts it), since a typed amount means nothing in the other currency. A correction keeps the original's currency. In the other currency, the calculated total is converted at the shop's exchange rate when one is set; without a rate the total is manual only. The rate is optional, whole riel per dollar (1,000 to 10,000, e.g. 4,100), and each slip's copy keeps the rate it was saved with. The placeholders `total_khr` and `total_usd` print the total in each currency (the converted one only when a rate is set), for slips that show both.
- **Rounding:** a calculated riel total rounds to the nearest 100 ៛ (half up), a dollar total to the cent. The total is rounded once, never each line.
- **Changing the main currency** converts nothing. Each price stores its currency, and one in the old currency shows as "No price yet" until the owner types it again.
- **The platform sees progress, never amounts:** the shop's page shows "Prices: 8 of 12 set" (`GET /api/platform/shops/:shopId/prices` answers `{ needed, set }`), as D43 did.
- **First use:** until it is done, Today shows a checklist that blocks nothing: add the shop's phone, set prices (n of m).

**Alternatives.**
- **Keep the manual total (D44):** arithmetic at the counter, and a mistake is lost money.
- **The platform types prices into the template** (D44's alternative): every price change is a support message and a republish.
- **Prices by template field key only:** lost when a field is renamed or another template is attached.
- **Block an unpriced item (D43):** a setup gap stops the counter.
- **One currency per shop, no per-slip switch:** a shop that quotes washing in riel and dry cleaning in dollars can't record both.
- **A live exchange rate:** shops use their own rate; an outside one disagrees with the counter.
- **Owner-defined profile fields (key and value):** no stable placeholder for a template to use; a fixed set covers the slips we have seen.

**Consequences.**
- Schema: `shop_settings` gains `phone_2`, `contact`, `note` and `exchange_rate` (integer null, riel per dollar). New shop-owned `shop_prices`: `shop_id`, `key`, `unit` (`piece` | `kg` | `flat`), `amount` (minor units), `currency`, `version`, timestamps; UNIQUE `(shop_id, key)`. `orders` gains `pricing` (JSON null, added in place). The slip's currency is its shop copy's, so no `orders.currency` and no backfill. `data-model.md` changes with each PR.
- Today groups by the slip's currency, as before: its shop copy's.
- The shop statements table gains `shop:update` (owner) and `price:read|write`.
- `SVG_SYSTEM_FIELDS` grows, so the new names become reserved field keys. The migration PR checks that no template uses one as a custom field.
- Delivered as one PR, one commit per step: profile, prices, calculated total, currency ([plan → Verification](plan.md#5-implementation-and-verification)).

## D57. The platform chooses the app values a template prints

**Owner, 2026-12-02.** Not every slip prints the shop's details, its number or its date. Until now Copy AI prompt offered the AI all ten app values (D56) as optional, so the AI decided what a slip showed, and nothing said what a template was meant to print. The owner asked that the platform admin choose them per template and that the prompt carry only those.

**Decision.**
- **Printed by the app** on the template's Fields tab ticks the app values the slip prints: shop name, phone, second phone, address, contact, note (the profile, D56), slip number, date, and the total in ៛ and in $. A new template starts with shop name, slip number and date ticked.
- **Saved with the template** as `appValues` in the design JSON, beside the fields, and frozen in each published version. A change to them is an unpublished change. The save contract refuses a repeat and a total in ៛ or $ without a Total field.
- **The SVG check follows the choice.** A ticked value without a binding (`appMissing`) or a binding of an unticked one (`unchosen`) blocks Publish, both in the editor and on the server (`422 SLIP_SVG_INVALID`). Neither stops the preview. The Design tab's cards offer **Tick it**, **Don't print it** and Ask AI.
- **The AI prompt** lists only the ticked values, each with where it goes, and tells the AI to use no other; with none ticked it says the slip prints no shop details.
- **A design saved before D57** has no `appValues`: the app bindings its SVG has are its choice (`svgAppValuesOf`). Drawing a saved version accepts any app binding, as before. No migration.

**Alternatives.**
- **Read the choice from the SVG each time:** nothing could say that the AI left out a value the admin wanted once the template was reloaded.
- **Keep offering all of them:** the AI decides what a slip prints.

**Consequences.**
- `inspectNativeSvg` takes `{ source, fields, appValues }`. The editor and Publish pass `appValues`; drawing a slip doesn't.
- The template detail and version detail answer `appValues`; `POST` and `PATCH /api/platform/slip-templates` require it.
- The owner side can now read what the active slip prints from its version. Next (Open questions): mark the profile values the active slip doesn't print, skip Today's phone step when it doesn't print the shop's phone, and the prices step and Prices page when it has no Total field.

## D58. A slip is named by a short random code, not a running number

**Owner, 2026-12-02.** Saved slips were named "No. 1", "No. 2", … from a per-shop counter. A customer holding "No. 10" learns how few orders the shop has had, and anyone can guess the next one. The owner asked for a short random id.

**Decision.**
- **Five symbols from `23456789ABCDEFGHJKMNPQRTUVWXYZ`** (30 symbols, 24.3 million codes; no `0 O 1 I L S`, so a code survives handwriting and a phone call), shown as `#K7M4Q`. The server picks it with the secure random source (`newOrderCode`, rejection-sampled so every symbol is equally likely); the client never sends one.
- **Unique per shop, never duplicated.** `orders` gains `code` with a UNIQUE `(shop_id, code)` index. A taken code fails the order's whole batch (nothing is written), and `createOrder` runs the batch again with a new code, up to five times, then fails. Two shops may share a code.
- **Search** takes a code (any case, with or without `#`) or a phone, exactly. A text of five alphabet symbols is a code; anything else is a phone.
- **The old number stays** in `orders.number` and `order_counters` as the internal running count: never shown, never searched, no longer in the API (`code` replaces `number` in `OrderListItem` and `SlipData.order`). Dropping it would rebuild `orders` (see migration `0003`).
- **The template placeholder keeps its name** `slip_number`, so saved templates still work; it prints the code. Its label reads "Slip code".
- **Orders saved before** get a code in migration `0014`: the order's number times 7919, modulo 30^5, written in the alphabet. That map is one-to-one, so the shop's old codes can't repeat. The multiplier shares no factor with 30^5.

**Alternatives.**
- **Three digits:** 1,000 codes; a busy shop would collide within days.
- **A date prefix plus a short sequence (`1202-07`):** still shows how busy the shop is.
- **A UUID or nanoid:** too long to write on a bag.
- **Codes derived from the counter (a scrambled count) for new orders too:** unique with no retry, but the pattern can be worked out from a few codes.

**Consequences.**
- Schema: `orders.code` text NOT NULL (migration `0014`, added in place with `DEFAULT ''` so `orders` isn't rebuilt; the unique index follows the backfill). No CHECK on `code` for the same reason.
- The Saved slips list, the slip's title, the Telegram caption (`Slip #K7M4Q`) and the slip artwork show the code. Strings: `orders.latest.code`, `orders.order.title`, `orders.correction.hint`, `orders.list.search`.
- `isUniqueViolation(error, column?)` can name the column, so a duplicate `Idempotency-Key` isn't mistaken for a taken code.

## D59. Dollars only; the platform's exchange rate shows riel

**Owner, 2026-12-02.** D56 let each shop pick riel or dollars for its prices, switch a slip between ៛ and $, and keep its own exchange rate. The owner chose one currency: prices and slips in US dollars, with the exchange rate only converting a total into riel. The rate is set once by the platform admin and used by every shop. **This replaces D56's "Currency" rule, the profile's main currency and exchange rate, and the ៛ / $ switch.**

**Decision.**
- **Dollars only.** Prices are cents (at most $100.00 each). A new slip's amount is cents, and its shop copy says `USD`. The shop profile has no currency, and the create-slip request has no `currency` (the strict contract refuses one).
- **One exchange rate, the platform's.** One-row table `exchange_rate` (whole riel per dollar, 1,000 to 10,000, or none), set at **More → Exchange rate** (`GET` / `PUT /api/platform/exchange-rate` with `version`, platform statements `rate: ['read', 'update']`, audited as `exchange_rate.update`). A shop reads it in `GET /api/shop/settings` as `exchangeRate`, and never sets it.
- **The rate only shows riel.** A dollar amount's riel figure is cents × rate ÷ 100, rounded to the nearest 100 ៛, half up (`rielOf`). It shows under Total on New slip (`≈ 51,300៛`), in the Telegram caption (`$12.50 (51,300៛)`), under Today's dollar total (at the rate now), and in a template's `total_khr`. Without a rate, none shows and `total_khr` prints blank.
- **Each slip keeps the rate it was saved with,** in its shop copy and its `pricing.rate`. A later rate never changes a saved slip.
- **Old data.** Migration `0015` clears each shop's `currency` (to `USD`) and `exchange_rate`, and clears every riel price (amount none, `USD`, version + 1), so an owner types it again in dollars. A riel price is never read as cents. Saved riel slips keep their copy and draw and count in riel. A correction of one is a dollar slip with its total worked out again.

**Alternatives.**
- **Convert riel prices at each shop's rate:** gives odd cents ($3.29), and shops without a rate lose them anyway. Only staging has D56 data.
- **A rate per shop:** what D56 had. The owner wants one rate across shops.
- **A live market rate:** the counter uses a posted rate, and an outside one disagrees with it (D56).

**Consequences.**
- Schema: new `exchange_rate` table. `shop_settings.currency` and `exchange_rate` are no longer read or written, and a later migration drops them (with `language`). `shop_prices.currency` is always `USD`.
- `slipTotal({ fields, prices, values })` has no currency or rate. Studio previews draw dollars at a sample rate of 4,100, so `total_khr` and `total_usd` both print.
- Strings: `exchangeRate.*`, `orders.total.riel`, `prices.invalid`. The profile's Money section, `orders.total.currency` and `svgTemplates.sampleCurrency` are gone.

## D60. A long value fits the box its template gives it

**Owner, 2026-12-02.** A slip's bound text had only an `x` and a `y`. A long value (an address of up to 200 characters, a shop name of 80, a Text field of 40) ran on past its panel and over the next one. The owner asked how a slip should hold long values.

**Decision.**
- **A bound text may declare its box:** `data-width` (greater than 0, at most 2000) is the widest it may draw, measured from `x` in the direction of its `text-anchor`. `data-lines` (1 to 10, default 1) is how many lines it may wrap to. A `data-lines` without `data-width` is refused. A text without a box draws on one line as it is, as before, so every published version draws the same.
- **Fitting, in one shared function (`fitText`, `shared/slip/fit-text.ts`):** one line if it fits; otherwise wrapped at spaces (and zero-width spaces), then between clusters when a single word is longer than a line, up to the box's lines; otherwise the same at 95%, 90%, … down to 75% of the font size; and last, cut at 75% with `…`. Each line is anchored on its own, each baseline `1.25 × size` below the one before.
- **Breaks follow a fixed rule, not `Intl.Segmenter`.** A cluster is a character with its marks, and a coeng (U+17D2) keeps the consonant it joins. Node's and workerd's ICU split Khmer words differently (`ខណ្ឌមានជ័យ` is one word in Node, two in workerd, checked 2026-12-02). Dictionary breaks would let the browser's preview and the Worker's PNG wrap differently, which D32 forbids.
- **A binding of open length without a box is a warning, not an issue:** the shop's name, address, contact and note, and Text fields (`unboxedBindings`). The Design view lists them with Ask AI to add boxes, and has a **Longest values** switch that fills each to its limit. Publish still runs, so templates published before D60 stay valid; the counter treats any SVG issue as a broken template.
- **The counter says when a value was cut.** New slip's preview names each value ending in `…` (`shortenedBindings`) before Save. A cut value is saved whole; only its drawing is shortened.
- **The AI prompt asks for a box** around each Text field and each chosen app value of open length.

**Alternatives.**
- **Infer the box from the shapes around a text:** guesses wrong when panels overlap or a value sits on the background.
- **Refuse a value that doesn't fit:** the counter can't save a slip because of the artwork, and the server would need the fonts to check every save.
- **Shrink without a floor:** a long note becomes unreadable on a phone.
- **SVG's own `textLength`:** stretches or squeezes glyphs, and a slip's text is drawn as glyph paths (D32), with no `<text>` left to apply it to.

**Consequences.**
- The SVG contract gains `data-width` and `data-lines` on `<text>` ([SVG slip template](reference/svg-slip-template.md)). No schema change; the attributes are saved in the SVG.
- `drawNativeSvg` draws each text through `fitText`: the preview, the saved PNG and Telegram fit alike.
- Strings: `svgTemplates.longSample*`, `svgTemplates.unboxed.*`, `orders.preview.shortened.*`, `orders.preview.values.*`.

## D61. Counts are one list per section, and the action bar shows the Total

**Owner, 2026-12-02.** D53's count tiles put a box (the tile) around a box (the stepper), two per row: the − / + sat inside each tile, the empty ones were hard to tell from the counted ones at a glance, and weights were rows while pieces were tiles. The section headings were small capitals, against [ui §5](standards/ui.md#5-typography). Total sat at the end of a long form, out of view while counting. **This changes D53's tiles and headings; the sections, order, running totals and chips stay.**

**Decision.**
- **A section of counts or weights is one list:** a bordered `ul` with `divide-y`, one row per item, its name on the left and − / + on the right (the thumb's side). The numbers line up in one column to check against the bag. A counted row is tinted `bg-primary/5`; a row with a problem `bg-error/5` with its message.
- **Section headings** are `font-semibold text-highlighted` in sentence case, the running total beside them.
- **The action bar shows the Total** (`$12.50`) above the pieces and kilograms, once there is one, beside Preview.
- **The stepper isn't a boxed input:** the number is bold text between a grey − and a blue +, both small soft buttons (`size="sm"`, the owner's choice: the default size read as too big beside each item). An empty row shows only + (no dash, − invisible), so counted rows stand out. − down to 0 (or a 0 left in the box) empties the row again; a 0 never prints. The field style is set once in `app.config.ts` (`inputNumber`: variant `none`, a `focus-visible` ring so keyboard focus stays visible).
- The phone field has the Phone icon.

**Alternatives.**
- **Keep tiles, lighter:** still two layouts for counts, and a two-up grid squeezes long names at 320px.
- **A sticky Total bar of its own:** a second bar; the action bar already has room.

**Consequences.** `SlipFieldEditor`'s `tile` layout became `item`; `isCountStep` was removed. Try it in the template editor shares the form and gets the same look. Strings: none new.
