# SVG slip template contract

The authoring contract has a name, ordered fields and the SVG source. The server accepts the same fields the owner form uses and freezes them with the SVG in each published version. The draft's edit version protects concurrent changes. Shop activation stores a published version ID separately and checks the previously read value when changing it.

| Field type | Stored value |
| --- | --- |
| Whole number | 0 to 999 |
| Weight | Kilograms from 0 to 100, up to two decimals |
| Text | A short string |
| Checkbox | True when checked, blank when omitted |
| Phone | The slip's standard phone column |
| Money | The slip's standard amount in minor units and the saved shop currency |

Use one binding per owner field. The system bindings are optional, at most once each, and the owner never enters them: `shop_name`, `shop_phone`, `shop_phone_2`, `shop_address`, `shop_contact` and `shop_note` from the shop's profile ([D56](../decisions.md#d56-the-owner-keeps-the-shop-profile-and-prices-the-total-is-calculated)), `slip_number` and `slip_date`, and `total_khr` and `total_usd`: the total in each currency, the slip's own as saved and the other at the rate the slip was saved with (nothing without a rate). An empty profile field draws nothing. Their names are reserved: no template field may use them. Draw shop details through these bindings, never as plain text, so a change to the profile needs no new version. For example, if the owner field key is shirt_count:

~~~svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
  <text x="30" y="70" font-size="24">Shirts</text>
  <rect x="215" y="44" width="95" height="36" fill="white" stroke="#222"/>
  <text x="295" y="70" font-size="24" text-anchor="end" data-field="shirt_count"></text>
</svg>
~~~

The viewBox starts at 0 0 and both dimensions are whole numbers from 200 to 2000. Source is limited to 256 KiB, counted in UTF-8 bytes (a Khmer letter is 3), at most 1,000 elements, and 200 characters per text ([D55](../decisions.md#d55-a-slip-templates-svg-up-to-256-kib)). Accepted shapes are rect, line, path, circle, ellipse, polygon and polyline. A g can group elements without attributes. Each text element uses a single x and y, optionally font-size, font-weight, text-anchor, fill and data-field. SVG styling is by supported presentation attributes. External references, styles, custom fonts and scripts are rejected. The shared renderer shapes text into paths with the bundled Noto Sans Khmer regular and bold fonts. Browser and server use the same shaping and field formatting.

The saved image path is private and names the shop and slip ID. Saved values are read through the shop boundary before a snapshot can be returned. The saved view and Telegram use the same captured PNG. New SVG saves start rendering after the D1 write, and a later view or delivery can retry if the first rendering stops.
