# SVG slip template contract

The authoring contract has a name, ordered fields, the app values the slip prints (`appValues`) and the SVG source. The server accepts the same fields the owner form uses and freezes them, with the app values and the SVG, in each published version. The draft's edit version protects concurrent changes. Shop activation stores a published version ID separately and checks the previously read value when changing it.

| Field type | Stored value |
| --- | --- |
| Whole number | 0 to 999 |
| Weight | Kilograms from 0 to 100, up to two decimals |
| Text | A short string |
| Checkbox | True when checked, blank when omitted |
| Phone | The slip's standard phone column |
| Money | The slip's standard amount in minor units and the saved shop currency (dollars since [D59](../decisions.md#d59-dollars-only-the-platforms-exchange-rate-shows-riel)) |

Use one binding per owner field. The template chooses which system bindings (app values) it prints ([D57](../decisions.md#d57-the-platform-chooses-the-app-values-a-template-prints)): each chosen one needs exactly one binding, and an unchosen one may not appear, or Publish refuses the SVG. A total in ៛ or $ needs a Total field. A design saved before D57 has no `appValues`, and the system bindings in its SVG are its choice. The owner never enters them: `shop_name`, `shop_phone`, `shop_phone_2`, `shop_address`, `shop_contact` and `shop_note` from the shop's profile ([D56](../decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated)), `slip_number` and `slip_date`, and `total_khr` and `total_usd`: the total in each currency. `total_usd` is the slip's own dollar amount, and `total_khr` its riel figure at the platform's rate the slip was saved with, to the nearest 100 ៛ (blank without a rate, D59). A slip saved in riel before D59 draws them the other way round. An empty profile field draws nothing. Their names are reserved: no template field may use them. Draw shop details through these bindings, never as plain text, so a change to the profile needs no new version. For example, if the owner field key is shirt_count:

~~~svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
  <text x="30" y="70" font-size="24">Shirts</text>
  <rect x="215" y="44" width="95" height="36" fill="white" stroke="#222"/>
  <text x="295" y="70" font-size="24" text-anchor="end" data-field="shirt_count"></text>
</svg>
~~~

The viewBox starts at 0 0 and both dimensions are whole numbers from 200 to 2000. Source is limited to 256 KiB, counted in UTF-8 bytes (a Khmer letter is 3), at most 1,000 elements, and 200 characters per text ([D55](../decisions.md#d55-a-slip-templates-svg-up-to-256-kib)). Accepted shapes are rect, line, path, circle, ellipse, polygon and polyline. A g can group elements without attributes. Each text element uses a single x and y, optionally font-size, font-weight, text-anchor, fill, data-field, data-width and data-lines.

A value of open length (the shop's name, address, contact and note, and Text fields) needs a box ([D60](../decisions.md#d60-a-long-value-fits-the-box-its-template-gives-it)): `data-width` is the widest it may draw, from x in the direction of its text-anchor, and `data-lines` (1 to 10, default 1, only with `data-width`) how many lines it may wrap to, each `1.25 × font-size` below the one before. A long value wraps at spaces, then shrinks to at most 75%, and only then ends with `…`. Without a box it draws on one line however long, and the editor warns. For example, an address in a 200-unit panel:

~~~svg
<text x="20" y="150" font-size="14" data-field="shop_address" data-width="170" data-lines="2"></text>
~~~ SVG styling is by supported presentation attributes. External references, styles, custom fonts and scripts are rejected. The shared renderer shapes text into paths with the bundled Noto Sans Khmer regular and bold fonts. Browser and server use the same shaping and field formatting.

The saved image path is private and names the shop and slip ID. Saved values are read through the shop boundary before a snapshot can be returned. The saved view and Telegram use the same captured PNG. New SVG saves start rendering after the D1 write, and a later view or delivery can retry if the first rendering stops.
