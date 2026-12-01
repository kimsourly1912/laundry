/**
 * The laundry item list (D42): what Cambodian shops print on their paper slips, from real slips and
 * shops' price lists. One list for the template editor's catalog fields and the Catalog page, so an
 * item has the same field key and label in every template. Labels and kinds only: no prices (D44).
 * New items are added here.
 */

export const INTAKE_GROUPS = ['weight', 'tops', 'bottoms', 'formal', 'small', 'bedding', 'home', 'other', 'services', 'extras'] as const
export type IntakeGroup = typeof INTAKE_GROUPS[number]

/** `count`: pieces; `weight`: kg; `checkbox`: a ticked service; `text`: free text. */
export type IntakeKind = 'count' | 'weight' | 'checkbox' | 'text'

export interface IntakeItem {
  /** The item's stable key: a count's field id is `<key>_count`, every other kind's is the key. */
  key: string
  /** The field's starting label; the editor can rename it. */
  label: string
  group: IntakeGroup
  kind: IntakeKind
}

const item = (group: IntakeGroup, kind: IntakeKind) => ([key, label]: readonly [string, string]): IntakeItem => ({ key, label, group, kind })
const counts = (group: IntakeGroup, entries: readonly (readonly [string, string])[]) => entries.map(item(group, 'count'))

export const INTAKE_ITEMS: readonly IntakeItem[] = [
  ...([
    ['wash_kg', 'Wash & fold'],
    ['wash_iron_kg', 'Wash & iron'],
    ['bedding_kg', 'Blankets & bedding'],
    ['curtain_kg', 'Curtains'],
  ] as const).map(item('weight', 'weight')),
  ...counts('tops', [['shirt', 'Shirt'], ['tshirt', 'T-shirt'], ['blouse', 'Blouse'], ['sweater', 'Sweater'], ['jacket', 'Jacket'], ['coat', 'Coat']]),
  ...counts('bottoms', [['trousers', 'Trousers'], ['jeans', 'Jeans'], ['shorts', 'Shorts'], ['skirt', 'Skirt']]),
  ...counts('formal', [['dress', 'Dress'], ['suit', 'Suit'], ['silk', 'Silk'], ['uniform', 'Uniform'], ['traditional', 'Traditional outfit']]),
  ...counts('small', [['underwear', 'Underwear'], ['socks', 'Socks (pair)'], ['scarf', 'Scarf'], ['cap', 'Cap']]),
  ...counts('bedding', [['blanket', 'Blanket'], ['duvet', 'Duvet'], ['bed_sheet', 'Bed sheet'], ['duvet_cover', 'Duvet cover'], ['pillowcase', 'Pillowcase'], ['pillow', 'Pillow']]),
  ...counts('home', [['towel', 'Towel'], ['foot_towel', 'Foot towel'], ['curtain', 'Curtain'], ['tablecloth', 'Tablecloth']]),
  ...counts('other', [['shoes', 'Shoes (pair)'], ['bag', 'Bag'], ['soft_toy', 'Soft toy']]),
  ...([
    ['wash', 'Wash'],
    ['wash_iron', 'Wash & iron'],
    ['dry_clean', 'Dry clean'],
    ['iron_only', 'Iron only'],
    ['express', 'Express'],
  ] as const).map(item('services', 'checkbox')),
  ...([['received_by', 'Received by'], ['other', 'Other items'], ['note', 'Note']] as const).map(item('extras', 'text')),
]

/** The field key an item adds: `shirt_count` for a count, the key otherwise. */
export function intakeFieldId(entry: IntakeItem): string {
  return entry.kind === 'count' ? `${entry.key}_count` : entry.key
}
