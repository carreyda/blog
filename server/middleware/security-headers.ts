const GISCUS_ORIGIN = 'https://giscus.app'
const ARTICLE_PATH = /^\/blog\/[^/]+\/?$/

export default defineEventHandler((event) => {
  const pathname = (event.path || '').split('?')[0] || ''
  const allowsGiscus = ARTICLE_PATH.test(pathname)
  const scriptSources = allowsGiscus
    ? `'self' 'unsafe-inline' ${GISCUS_ORIGIN}`
    : "'self' 'unsafe-inline'"
  const frameSources = allowsGiscus ? GISCUS_ORIGIN : "'none'"
  const styleSources = allowsGiscus
    ? `'self' 'unsafe-inline' ${GISCUS_ORIGIN}`
    : "'self' 'unsafe-inline'"

  setResponseHeaders(event, {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Content-Security-Policy': `default-src 'self'; script-src ${scriptSources}; style-src ${styleSources}; img-src 'self' http: https: data: blob:; font-src 'self'; connect-src 'self'; frame-src ${frameSources}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
  })
})
