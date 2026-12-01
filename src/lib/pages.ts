import type registry from '@/data/pages.json'

export type PageId = keyof typeof registry
// Vite derives this small navigation index from the same registry as the sitemap.
// Descriptions and social metadata are only needed after a client-side page change.
export const pages = __PAGE_INDEX__ as Record<PageId, { href: string; label: string }>
export const pageEntries = Object.entries(pages) as [
  PageId,
  (typeof pages)[PageId],
][]

export function getPage(pathname: string): PageId | undefined {
  const path = pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/'
  return pageEntries.find(
    ([, page]) => (page.href.replace(/\/$/, '') || '/') === path,
  )?.[0]
}
