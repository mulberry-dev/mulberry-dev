import { afterEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_LOCALE,
  LOCALE_BOOTSTRAP_SCRIPT,
  LOCALE_PREFIX,
  LOCALE_STORAGE_KEY,
  LOCALES,
  detectBrowserLocale,
  getLocale,
  isHomePath,
  isLocale,
  isLocaleOnlyPathChange,
  localeHrefLang,
  localizePath,
  ogLocale,
  stripLocale,
  writeStoredLocale
} from "@/lib/locale"

const runBootstrap = (page: {
  pathname: string
  search?: string
  hash?: string
  stored?: string | null
  languages?: string[]
  language?: string
  userAgent?: string
  getItem?: () => string | null
  setItem?: (key: string, value: string) => void
}) => {
  const classes: string[] = []
  const sandbox = {
    location: {
      pathname: page.pathname,
      search: page.search ?? "",
      hash: page.hash ?? "",
      replace: vi.fn()
    },
    localStorage: {
      getItem:
        page.getItem ??
        vi.fn(() => (page.stored === undefined ? null : page.stored)),
      setItem: page.setItem ?? vi.fn()
    },
    navigator: {
      userAgent: page.userAgent ?? "Mozilla/5.0",
      languages: page.languages ?? ["en-US"],
      language: page.language ?? "en-US"
    },
    document: {
      documentElement: {
        lang: "",
        classList: {
          add: (name: string) => {
            classes.push(name)
          }
        }
      }
    }
  }

  // The bootstrap ships as a string so it can run before React hydrates.
  // Execute it here against a fake page so the branches stay locked.
  const runner = new Function(
    "location",
    "localStorage",
    "navigator",
    "document",
    LOCALE_BOOTSTRAP_SCRIPT
  )
  runner(sandbox.location, sandbox.localStorage, sandbox.navigator, sandbox.document)

  return { ...sandbox, classes }
}

describe("locale helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("recognizes the supported locales", () => {
    expect(LOCALES).toEqual(["en", "es"])
    expect(DEFAULT_LOCALE).toBe("en")
    expect(LOCALE_PREFIX).toBe("es")
    expect(isLocale("en")).toBe(true)
    expect(isLocale("es")).toBe(true)
    expect(isLocale("fr")).toBe(false)
    expect(isLocale(null)).toBe(false)
    expect(isLocale(undefined)).toBe(false)
  })

  it("stores the locale and ignores private-mode failures", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem")
    writeStoredLocale("es")
    expect(setItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY, "es")

    setItem.mockImplementation(() => {
      throw new Error("quota")
    })
    expect(() => writeStoredLocale("en")).not.toThrow()

    vi.stubGlobal("window", undefined)
    expect(() => writeStoredLocale("es")).not.toThrow()
  })

  it("maps browser languages onto the site locales", () => {
    expect(detectBrowserLocale(undefined)).toBe("en")
    expect(detectBrowserLocale("")).toBe("en")
    expect(detectBrowserLocale("fr-FR")).toBe("en")
    expect(detectBrowserLocale("es")).toBe("es")
    expect(detectBrowserLocale("ES_mx")).toBe("es")
    expect(detectBrowserLocale("es-419")).toBe("es")
  })

  it("reads and strips the locale prefix", () => {
    expect(getLocale("/about")).toBe("en")
    expect(getLocale("/es")).toBe("es")
    expect(getLocale("/es/about")).toBe("es")
    expect(getLocale("/esfoo")).toBe("en")

    expect(stripLocale("/es")).toBe("/")
    expect(stripLocale("/es/")).toBe("/")
    expect(stripLocale("/es/about")).toBe("/about")
    expect(stripLocale("/about")).toBe("/about")
    expect(stripLocale("/esfoo")).toBe("/esfoo")
    expect(stripLocale("")).toBe("/")

    expect(isHomePath("/")).toBe(true)
    expect(isHomePath("/es")).toBe(true)
    expect(isHomePath("/es/about")).toBe(false)
  })

  it("builds localized paths and detects locale-only changes", () => {
    expect(localizePath("about", "en")).toBe("/about")
    expect(localizePath("/about", "en")).toBe("/about")
    expect(localizePath("/", "es")).toBe("/es")
    expect(localizePath("/about", "es")).toBe("/es/about")
    expect(localizePath("about", "es")).toBe("/es/about")

    expect(isLocaleOnlyPathChange("/about", "/es/about")).toBe(true)
    expect(isLocaleOnlyPathChange("/about", "/about")).toBe(false)
    expect(isLocaleOnlyPathChange("/about", "/es/contact")).toBe(false)
    expect(localeHrefLang("es")).toBe("es")
    expect(localeHrefLang("en")).toBe("en")
    expect(ogLocale("es")).toBe("es_MX")
    expect(ogLocale("en")).toBe("en_US")
  })

  it("embeds the storage key in the bootstrap script", () => {
    expect(LOCALE_BOOTSTRAP_SCRIPT).toContain(LOCALE_STORAGE_KEY)
  })

  it("follows a stored locale when the url disagrees", () => {
    const spanish = runBootstrap({ pathname: "/", stored: "es", search: "?q=1", hash: "#top" })
    expect(spanish.location.replace).toHaveBeenCalledWith("/es?q=1#top")

    const english = runBootstrap({ pathname: "/es/portfolio/demo", stored: "en" })
    expect(english.location.replace).toHaveBeenCalledWith("/portfolio/demo")

    const already = runBootstrap({ pathname: "/es/about", stored: "es" })
    expect(already.location.replace).not.toHaveBeenCalled()
    expect(already.document.documentElement.lang).toBe("es")

    const admin = runBootstrap({ pathname: "/admin/login", stored: "es" })
    expect(admin.location.replace).not.toHaveBeenCalled()

    const prefixed = runBootstrap({ pathname: "/es/admin/login", stored: "es" })
    expect(prefixed.location.replace).toHaveBeenCalledWith("/admin/login")
  })

  it("keeps a stored english page on the unprefixed url", () => {
    const page = runBootstrap({ pathname: "/about", stored: "en" })
    expect(page.location.replace).not.toHaveBeenCalled()
    expect(page.document.documentElement.lang).toBe("en")
    expect(page.classes).not.toContain("home-nav-wait")
  })

  it("redirects first visits toward the browser language", () => {
    const toSpanish = runBootstrap({
      pathname: "/",
      languages: ["es-MX"],
      language: "es-MX"
    })
    expect(toSpanish.localStorage.setItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY, "es")
    expect(toSpanish.location.replace).toHaveBeenCalledWith("/es")

    const toEnglish = runBootstrap({
      pathname: "/es/",
      languages: [],
      language: "en-US"
    })
    expect(toEnglish.location.replace).toHaveBeenCalledWith("/")
  })

  it("does not redirect crawlers and still marks the home document", () => {
    const home = runBootstrap({
      pathname: "/es",
      userAgent: "Googlebot",
      languages: ["es-MX"]
    })
    expect(home.location.replace).not.toHaveBeenCalled()
    expect(home.document.documentElement.lang).toBe("es")
    expect(home.classes).toContain("home-nav-wait")

    const inner = runBootstrap({
      pathname: "/about",
      userAgent: "bingpreview",
      languages: ["es"]
    })
    expect(inner.location.replace).not.toHaveBeenCalled()
    expect(inner.classes).not.toContain("home-nav-wait")
  })

  it("ignores storage failures and falls back to navigator.language", () => {
    const blocked = runBootstrap({
      pathname: "",
      languages: [],
      language: "es",
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      }
    })

    expect(blocked.location.replace).toHaveBeenCalledWith("/es")
  })

  it("treats an unknown stored value as a first visit", () => {
    const page = runBootstrap({
      pathname: "/contact",
      stored: "fr",
      languages: ["en"],
      language: "en"
    })
    expect(page.location.replace).not.toHaveBeenCalled()
    expect(page.document.documentElement.lang).toBe("en")
  })
})
