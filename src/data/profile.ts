export const profile = {
  name: 'Uthsara Dahanaike',
  email: 'uthsarad@gmail.com',
  // Drop an approved PDF into public/resume.pdf and rebuild to enable download.
  resume: __RESUME_AVAILABLE__
    ? { href: '/resume.pdf', filename: 'Uthsara-Dahanaike-Resume.pdf' }
    : null,
  links: {
    github: 'https://github.com/uthsarad',
    linkedin: 'https://www.linkedin.com/in/uthsara-dahanaike',
  },
}
