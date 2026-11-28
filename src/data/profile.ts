export const profile = {
  name: 'Uthsara Dahanaike',
  badge: 'Cybersecurity student · Data Science intern',
  hero: 'Computer Science student in Colombo. I work on cybersecurity, data science + AI, and the tools around them.',
  bio: 'I’m studying Computer Science at Edith Cowan University, majoring in Cybersecurity, and working as a Data Science Intern at Sala Enterprises. My work spans Linux systems, SQL infrastructure, digital forensics, geospatial data, and machine learning, including assisting in the development of GeoSpine (historical map georeferencing) and Visora (enterprise digital signage).',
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
