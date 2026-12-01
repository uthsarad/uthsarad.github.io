import type { PageId } from '@/lib/pages'

export const sectionEntries = [
  { id: 'hero', label: 'Introduction', topic: 'Portfolio', scene: 'home', number: '01' },
  { id: 'projects', label: 'Projects', topic: 'Selected work', scene: 'projects', number: '02' },
  { id: 'skills', label: 'Skills', topic: 'Skills', scene: 'security', number: '03' },
  { id: 'experience', label: 'Experience', topic: 'Experience', scene: 'about', number: '04' },
  { id: 'about', label: 'About', topic: 'About', scene: 'about', number: '05' },
  { id: 'contact', label: 'Contact', topic: 'Contact', scene: 'contact', number: '06' },
] as const

export const primarySections = sectionEntries.filter(({ id }) => id !== 'hero')
export type SectionId = (typeof sectionEntries)[number]['id'] | PageId

export const studyLinks: Readonly<Record<string, string | undefined>> = {
  megis: '/projects/megis/', forensics: '/coursework/forensics/', neos: '/projects/neos/',
}
