export const LOCALES = ["en", "es"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "en"
export const LOCALE_PREFIX = "es"
export const LOCALE_STORAGE_KEY = "mulberry-locale"

export const isLocale = (value: string | null | undefined): value is Locale =>
  value === "en" || value === "es"

export const writeStoredLocale = (locale: Locale) => {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Ignore quota errors and private-mode blocks.
  }
}

// Restores an explicit language choice before paint. The first visit stays on
// the requested URL: a client redirect here costs a second document load and
// pushes LCP past several seconds on a cold mobile profile.
export const LOCALE_BOOTSTRAP_SCRIPT = `(function(){var k=${JSON.stringify(LOCALE_STORAGE_KEY)};var p=location.pathname;var isEs=p==="/es"||p.indexOf("/es/")===0;var bare=isEs?(p==="/es"||p==="/es/"?"/":(p.slice(3)||"/")):(p||"/");var fixed=bare==="/admin"||bare.indexOf("/admin/")===0||bare==="/backend"||bare.indexOf("/backend/")===0;var current=isEs?"es":"en";var stored=null;try{stored=localStorage.getItem(k)}catch(e){}function toPath(l){if(fixed)return bare;if(l==="es")return bare==="/"?"/es":"/es"+bare;return bare}function go(l){var dest=toPath(l);if(dest===p)return false;location.replace(dest+location.search+location.hash);return true}if(stored==="en"||stored==="es"){if(go(stored))return;current=stored}try{localStorage.setItem(k,current)}catch(e){}document.documentElement.lang=current;if(bare==="/")document.documentElement.classList.add("home-nav-wait")})()`

export const getLocale = (pathname: string): Locale => {
  const first = pathname.split("/").filter(Boolean)[0]
  return first === LOCALE_PREFIX ? "es" : DEFAULT_LOCALE
}

export const stripLocale = (pathname: string): string => {
  if (pathname === `/${LOCALE_PREFIX}` || pathname === `/${LOCALE_PREFIX}/`) {
    return "/"
  }

  if (pathname.startsWith(`/${LOCALE_PREFIX}/`)) {
    return pathname.slice(LOCALE_PREFIX.length + 1)
  }

  return pathname || "/"
}

export const localizePath = (path: string, locale: Locale): string => {
  const normalized = path.startsWith("/") ? path : `/${path}`

  if (locale === DEFAULT_LOCALE) {
    return normalized
  }

  return normalized === "/" ? `/${LOCALE_PREFIX}` : `/${LOCALE_PREFIX}${normalized}`
}

export const isHomePath = (pathname: string) => stripLocale(pathname) === "/"

export const isLocaleOnlyPathChange = (from: string, to: string) =>
  stripLocale(from) === stripLocale(to) && getLocale(from) !== getLocale(to)

export const localeHrefLang = (locale: Locale) => (locale === "es" ? "es" : "en")

export const ogLocale = (locale: Locale) => (locale === "es" ? "es_MX" : "en_US")
