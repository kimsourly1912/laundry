import type { ShellLink } from '~/components/AppShell.vue'

/** The platform's tabs (D50): Shops · Templates · Catalog · More. */
export const platformNavigation: ShellLink[] = [
  { label: 'platform.nav.shops', icon: 'i-lucide-store', to: '/platform/shops' },
  { label: 'platform.nav.templates', icon: 'i-lucide-receipt-text', to: '/platform/slip-template' },
  { label: 'platform.nav.catalog', icon: 'i-lucide-shirt', to: '/platform/clothing-catalog' },
  { label: 'more.nav', icon: 'i-lucide-menu', to: '/platform/more' },
]
