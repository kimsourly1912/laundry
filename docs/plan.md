# Laundry paper slip plan

## 1. Purpose

Laundry gives a shop a digital copy of its paper slip. The owner fills it at the counter. The customer scans a QR and receives the saved image in Telegram.

## 2. Platform setup

In **Slip Template → Create slip template**, name the template and define the ordered owner fields. Pick clothing from **Clothing Catalog** or add shop-specific fields. Fields have stable keys, labels, input types and a required flag. Custom field keys are suggested from their labels. The input types are whole count, kilograms, text, checkbox, phone and total amount.

**Copy AI prompt** includes the field definitions, SVG rules, and a default layout. Without a reference, the AI places the shop and slip details at the top, groups customer and laundry fields by purpose, and gives the total a row at the bottom. The admin can also provide a blank reference to their AI tool. Paste the generated SVG and check sample values in the paper preview. Laundry takes the paper's proportions from the SVG's viewBox. **Copy revision prompt** includes the schema, current SVG, validation feedback, and the requested change so the AI can preserve the parts that already work.

Save drafts and publish from the standalone editor. A published version freezes the field schema and SVG together. From a shop's admin page, activate a published version. Each shop uses one activated version. Publishing a revision leaves existing activations in place until a platform admin changes them.

## 3. Counter and customer flow

1. **New slip** opens the shop's activated form. For a shop without setup, a message explains who can set it up. During cutover, existing assignments continue for shops awaiting an SVG version.
2. **Preview slip** validates and fills the SVG on the phone. A return to the form keeps the values. Optional blank counts stay blank and zero is recorded as a value.
3. **Save slip** revalidates the selected version against the shop and assigns the number and date in the database. A changed template opens its updated form with compatible values. Retrying a submission uses the same idempotency key.
4. **Saved slip** shows the customer QR beside the saved image. New SVG receipts create a private PNG from the immutable version and values. Telegram uses that stored image. An image that was interrupted can be generated again from the saved record when viewed or sent.
5. **Saved slips** provides shop-scoped lookup. **Correct slip** issues a numbered replacement and voids the original in one write. **Today** totals saved charges by currency and excludes voided slips.

## 4. Cutover

The previous Templates editor is retired as an admin entry point. Its historical renderer and compatible storage still read earlier receipts, and shops with an existing assignment can continue to operate during cutover. Before removing the legacy APIs and renderer, activate a verified SVG for each affected shop and backfill private PNG copies for old receipts. Confirm each receipt can be opened and shared from its stored image before deleting the old code.

Provision the private staging receipt bucket before deployment. See the [SVG template contract](reference/svg-slip-template.md) for the exact input and rendering rules.

## 5. Implementation and verification

- Create a template from the Slip Template list, paste and correct an invalid SVG, preview sample values, publish, and activate it.
- Verify on a real City Laundry shop phone that a filled Khmer slip previews clearly, saves once, and arrives in Telegram as the same saved PNG. Browser fixtures cover the flow through the generated QR using test data.
- Verify two-shop isolation, changed activations, idempotent save retries, and preservation of legacy receipts.
