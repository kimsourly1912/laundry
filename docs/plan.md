# Laundry paper slip plan

## 1. Purpose

Laundry gives a shop a digital copy of its paper slip. The owner fills it at the counter. The customer scans a QR and receives the saved image in Telegram.

## 2. Platform setup

In **Templates → Create**, the editor has three tabs ([D51](decisions.md#d51-the-slip-template-editor-says-where-the-template-stands)). **Fields:** name the template and list the owner fields in fill order. **Add field** adds a custom field or clothing from the **Catalog**. Fields have stable keys, labels, input types and a Required switch on each row. Custom field keys are suggested from their labels. The input types are whole count, kilograms, text, checkbox, phone and total amount, with at most one phone and one total. A checkbox is never required. Shop name, slip number and date print automatically.

**Design:** **Copy AI prompt** includes the field definitions, SVG rules, and a default layout. Without a reference, the AI places the shop and slip details at the top, groups customer and laundry fields by purpose, and gives the total a row at the bottom. The admin can also provide a blank reference to their AI tool. Paste the generated SVG; its problems and the paper preview, filled with sample values, show below it. Laundry takes the paper's proportions from the SVG's viewBox. **Copy revision prompt** includes the schema, current SVG, validation feedback, and the requested change so the AI can preserve the parts that already work. **Try it:** fill the owner's form and watch the paper.

The header says where the template stands: Draft, Published vN, or vN · Unpublished changes. **Save** appears while there are unsaved edits; **Publish v{n}** while the draft differs from the latest version, with the reason when it can't run yet. A published version freezes the field schema and SVG together. Each shop uses one activated version. **Publishing never moves a shop** ([D52](decisions.md#d52-versions-and-the-shops-on-them)): the Publish dialog names the shops that stay on their version. The editor's **Versions** tab lists every version, newest first, with the shops on it; **View** shows a version read-only (**Copy to editor** loads it into the working copy), and **Move these shops to vN** moves a version's shops to the latest in one step. On a shop's page, **Paper slip** shows its template and version, says when a newer version is available, and **Change template or version** picks any published version, an earlier one included (a rollback). The Shops list shows each shop's slip: none yet, its version, or a newer one available. A saved slip always keeps the version it was made with.

## 3. Counter and customer flow

1. **New slip** opens the shop's activated form, in counter order ([D53](decisions.md#d53-the-owners-form-in-counter-order)): customer, the laundry by catalog group (counts as tiles), services as chips, notes, total, with a running "pcs · kg" beside Preview. For a shop without setup, a message explains who can set it up. During cutover, existing assignments continue for shops awaiting an SVG version.
2. **Preview slip** validates and fills the SVG on the phone. A return to the form keeps the values. Optional blank counts stay blank and zero is recorded as a value.
3. **Save slip** revalidates the selected version against the shop and assigns the number and date in the database. A changed template opens its updated form with compatible values. Retrying a submission uses the same idempotency key.
4. **Saved slip** shows the customer QR beside the saved image. New SVG receipts create a private PNG from the immutable version and values. Telegram uses that stored image. An image that was interrupted can be generated again from the saved record when viewed or sent.
5. **Saved slips** provides shop-scoped lookup. **Correct slip** issues a numbered replacement and voids the original in one write. **Today** totals saved charges by currency and excludes voided slips.

## 4. Cutover

The previous Templates editor is retired as an admin entry point. Its historical renderer and compatible storage still read earlier receipts, and shops with an existing assignment can continue to operate during cutover. Before removing the legacy APIs and renderer, activate a verified SVG for each affected shop and backfill private PNG copies for old receipts. Confirm each receipt can be opened and shared from its stored image before deleting the old code.

Provision the private staging receipt bucket before deployment. See the [SVG template contract](reference/svg-slip-template.md) for the exact input and rendering rules.

## 5. Implementation and verification

- Create a template from the Templates list, paste and correct an invalid SVG, preview sample values, publish, and activate it.
- Verify on a real City Laundry shop phone that a filled Khmer slip previews clearly, saves once, and arrives in Telegram as the same saved PNG. Browser fixtures cover the flow through the generated QR using test data.
- Verify two-shop isolation, changed activations, idempotent save retries, and preservation of legacy receipts.
