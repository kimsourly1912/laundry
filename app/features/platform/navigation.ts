import type { ShellLink } from '~/components/AppShell.vue'

export const platformNavigation: ShellLink[] = [
  { label: 'platform.nav.shops', icon: 'i-lucide-store', to: '/platform/shops' },
  { label: 'platform.nav.templates', icon: 'i-lucide-file-image', to: '/platform/templates' },
  { label: 'platform.nav.slipTemplate', icon: 'i-lucide-receipt-text', to: '/platform/slip-template' },
  { label: 'platform.nav.clothingCatalog', icon: 'i-lucide-shirt', to: '/platform/clothing-catalog' },
]
