import registry from '@/data/pages.json'
import type { PageId } from './pages'

export function applyMetadata(page: PageId) {
  const metadata = registry[page]
  document.title = metadata.title
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', metadata.description)
  document
    .querySelector('link[rel="canonical"]')
    ?.setAttribute('href', 'https://uthsarad.github.io' + metadata.href)
  for (const [key, value] of Object.entries({
    'og:title': metadata.title,
    'og:type': metadata.component === 'Study' ? 'article' : 'website',
    'og:image': 'https://uthsarad.github.io' + metadata.image,
    'og:image:alt': metadata.component === 'Study' ? metadata.title : 'Uthsara Dahanaike, personal portfolio',
    'twitter:image': 'https://uthsarad.github.io' + metadata.image,
    'og:description': metadata.description,
    'og:url': 'https://uthsarad.github.io' + metadata.href,
    'twitter:title': metadata.title,
    'twitter:description': metadata.description,
  })) {
    document
      .querySelector(`meta[property="${key}"], meta[name="${key}"]`)
      ?.setAttribute('content', value)
  }
}
