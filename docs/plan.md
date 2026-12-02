# Laundry paper slip plan

## 1. Purpose

Laundry gives a shop a digital copy of its paper slip. The owner fills it at the counter. The customer scans a QR and receives the saved image in Telegram.

## 2. Platform setup

In **Templates → Create**, the editor has three tabs ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)). **Fields:** name the template and list the owner fields in fill order. **Add field** adds a custom field or clothing from the **Catalog**. Fields have stable keys, labels, input types and a Required switch on each row. Custom field keys are suggested from their labels. The input types are whole count, kilograms, text, checkbox, phone and total amount, with at most one phone and one total. A checkbox is never required. Shop name, slip number and date print automatically.

**Design:** **Copy AI prompt** includes the field definitions, SVG rules, and a default layout. Without a reference, the AI places the shop and slip details at the top, groups customer and laundry fields by purpose, and gives the total a row at the bottom. The admin can also provide a blank reference to their AI tool. Paste the generated SVG; its problems and the paper preview, filled with sample values, show below it. Laundry takes the paper's proportions from the SVG's viewBox. **Copy revision prompt** includes the schema, current SVG, validation feedback, and the requested change so the AI can preserve the parts that already work. **Try it:** fill the owner's form and watch the paper.

The header says where the template stands: Draft, Published vN, or vN · Unpublished changes. **Save** appears while there are unsaved edits; **Publish v{n}** while the draft differs from the latest version, with the reason when it can't run yet. A published version freezes the field schema and SVG together. Each shop uses one activated version. **Publishing never moves a shop** ([D52](decisions.md#d52-versions-and-the-shops-on-them)): the Publish dialog names the shops that stay on their version. The editor's **Versions** tab lists every version, newest first, with the shops on it; **View** shows a version read-only (**Copy to editor** loads it into the working copy), and **Move these shops to vN** moves a version's shops to the latest in one step. On a shop's page, **Paper slip** shows its template and version, says when a newer version is available, and **Change template or version** picks any published version, an earlier one included (a rollback). The Shops list shows each shop's slip: none yet, its version, or a newer one available. A saved slip always keeps the version it was made with.

## 3. Counter and customer flow

**Before the first slip** ([D56](decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated)): the platform creates the shop and its owner, activates a template version, and may fill the shop profile. The owner keeps the rest. **More → Shop profile** holds the name, phones, address, contact line, footer note, main currency (riel or dollars) and an optional exchange rate. Every template prints them through the profile placeholders, so a change needs no republish. **More → Prices** lists what the active slip can price: per piece for a count, per kg for a weight, a flat fee for a service. The owner types amounts only. A catalog item's price carries across templates. Until both are done, Today shows a checklist that blocks nothing.

1. **New slip** opens the shop's activated form, in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)): customer, the laundry by catalog group (counts as tiles), services as chips, notes, total, with a running "pcs · kg" beside Preview. For a shop without an activated template, a message explains who can set it up. **Total** calculates itself from the prices ("Calculated"), riel rounded to 100 ៛. Typing over it makes it "Manual", and **Use calculated** goes back. An item without a price is marked "No price" and left out; it never blocks the slip. A ៛ / $ switch picks the slip's currency; the other currency is calculated only when the shop has a rate.
2. **Preview slip** validates and fills the SVG on the phone. A return to the form keeps the values. Optional blank counts stay blank and zero is recorded as a value.
3. **Save slip** checks the version is still the shop's activated one and assigns the number and date in the database. The server recalculates the total from its own prices: a calculated total that no longer matches answers `PRICES_CHANGED` and the form shows the new one; a manual total stands. The slip keeps its pricing lines, its currency and the rate used. A changed template opens its updated form with compatible values. Retrying a submission uses the same idempotency key.
4. **Saved slip** shows the customer QR beside the saved image. New SVG receipts create a private PNG from the immutable version and values. Telegram uses that stored image. An image that was interrupted can be generated again from the saved record when viewed or sent.
5. **Saved slips** provides shop-scoped lookup. **Correct slip** issues a numbered replacement and voids the original in one write. **Today** totals saved charges by currency and excludes voided slips.

## 4. Cutover

Done ([D54](decisions.md#d54-cutover-the-legacy-template-system-is-removed)). Every shop on staging has an activated SVG version, and every earlier receipt has its stored PNG, so the previous Templates editor's APIs, renderer and the owner's Paper slips page were removed. An earlier receipt opens and shares from its stored image; its version and values stay in the database. Production starts with SVG templates only.

Provision the private receipt bucket before deployment. See the [SVG template contract](reference/svg-slip-template.md) for the exact input and rendering rules.

## 5. Implementation and verification

**Shop profile, prices and the calculated total (D56): built and merged** (one PR, one commit per step, plus Today's first-use checklist and the "No price" marks). The steps and what each verified:

1. **Shop profile.** New `shop_settings` columns and the owner's `shop:update`; `PATCH /api/shop/settings`; More → Shop profile; the profile placeholders in the SVG check, renderer, slip copy and Copy AI prompt; the platform's Shop details card with the new fields. Verify: two-shop isolation, a stale `version` answers `409`, staff can't save, an old slip still draws its own copy.
2. **Prices.** The `shop_prices` table and `price:*` statements; `GET /api/shop/prices` and `PUT /api/shop/prices` (the changed rows in one write); More → Prices built from the active version; the platform's "n of m set". Verify: two-shop isolation, a key off the active version answers `404`, another template keeps catalog prices, the platform never receives amounts.
3. **Calculated total.** Calculated / Manual on Total, "No price" marks, server recalculation with `PRICES_CHANGED`, `orders.pricing`. Verify: removing the recalculation or the `PRICES_CHANGED` check fails a test; a manual total saves as typed; an idempotent retry doesn't recalculate twice.
4. **Currency.** The slip's currency in its shop copy, the ៛ / $ switch, the exchange rate, `total_khr` and `total_usd`, riel rounding, prices in an old currency shown as unpriced, Today by the slip's currency. Verify: a dollar slip on a riel shop, with and without a rate.

**Next, on a real shop phone (not done yet):** set a profile and prices, save a calculated slip and a manual one, and check both images in Telegram.

**Done before D56:**

- Create a template from the Templates list, paste and correct an invalid SVG, preview sample values, publish, and activate it.
- Verify on a real City Laundry shop phone that a filled Khmer slip previews clearly, saves once, and arrives in Telegram as the same saved PNG. Browser fixtures cover the flow through the generated QR using test data.
- Verify two-shop isolation, changed activations, idempotent save retries, and that earlier receipts still open from their stored images.
