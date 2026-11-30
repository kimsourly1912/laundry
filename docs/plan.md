# Laundry paper slip plan

## 1. Purpose

Laundry gives a small laundry shop a digital copy of its own paper slip. The owner fills the slip at the counter and the customer keeps the saved copy in Telegram for later reference.

## 2. Platform setup

Create the shop and its owner account. Use **Slip Template** to select a shop, design or assign its paper slip, and see which templates are attached. **Templates** remains the Studio and template library. **Clothing Catalog** shows the reusable fields available in Studio, including each field's binding, category and input type. The platform chooses the fields and may set the shop's wording in the template. Check a blank example and a filled example before publishing. New slips use the latest published version of their template. Earlier slips keep their original template version and shop details.

## 3. Counter and customer flow

1. The owner signs in and lands on **New slip**. A sole assigned template opens automatically. With several templates the shop's default opens, and the owner can choose another.
2. The owner enters quantities and other details in a phone-sized form based on the published template. The owner enters the total when the template calls for it.
3. **Preview slip** shows the filled paper design as an SVG in the browser. It fits the phone and supports zoom. **Edit details** returns to the filled form. Opening this preview creates no record and sends no entered values to the server.
4. **Save slip** validates the submitted template version and values against the shop, assigns the slip number, and opens the read-only saved slip and Telegram QR. An unsuccessful response leaves the preview and inputs available. Retrying the same submission creates at most one copy.
5. The customer scans the QR and taps **Start** in the bot. The bot sends the PNG of the saved slip to the customer's private Telegram chat.
6. **New slip** opens a blank form. **Saved slips** provides shop-scoped lookup. **Correct slip** opens a prefilled form. Saving the replacement gives it a new number and voids the original in the same database write. The original stays visible in history.
7. **Today** shows the shop's slip count and total amounts charged by currency for the Phnom Penh calendar day. Voided slips are excluded.

A shop waiting for a template sees the setup message and support link. If Telegram is unavailable, the saved slip remains visible and the QR can be retried. The counter flow ends at sharing the saved slip.

## 4. Scope and compatibility

The owner pages are Today, New slip, Saved slips, Saved slip, and existing account and template settings. Scope covers the receipt and its recorded charges. The existing shop-scoped storage and API URLs keep older slips accessible. A historical amount or payment mark is part of the rendered slip.

Keep Telegram invites scoped to a single saved slip, with the existing expiration and delivery queue. Display the QR separately so it works with any template. Telegram sends the saved design and values without the temporary scan QR.

## 5. Implementation and verification

- Verify platform navigation and the shop template assignment flow. Check that catalog bindings match the fields in Studio.
- Verify that artwork and HTML templates preview on a narrow phone, with the same paper dimensions and bindings used in the saved image. Check that the preview never sends entered data to the server.
- Verify validation, editing from preview, save retries, the QR, reopening the saved receipt, starting a blank slip, and correcting a saved slip. Keep QR loading and failures independent of the saved picture.
- Verify the Telegram webhook queues the correct image, ignores voided slips, and that shop isolation holds for saved slips and daily totals.
- Confirm the end-to-end experience on a real shop phone with a real Telegram bot before rolling it out.
