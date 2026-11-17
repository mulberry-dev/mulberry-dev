import vm from "node:vm"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_LOCALE,
  LOCALE_BOOTSTRAP_SCRIPT,
  LOCALE_PREFIX,
  LOCALE_STORAGE_KEY,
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

const runBootstrap = (sandbox: {
  pathname: string
  search?: string
  hash?: string
  stored?: string | null
  getItem?: () => string | null
  language?: string
  languages?: string[]
  userAgent?: string
}) => {
  const setItem = vi.fn()
  const replace = vi.fn()
  const add = vi.fn()
  const localStorage = {
    getItem:
      sandbox.getItem ??
      (() => (sandbox.stored === undefined ? null : sandbox.stored)),
    setItem
  }
  const documentElement = { lang: "", classList: { add } }
  const context = vm.createContext({
    location: {
      pathname: sandbox.pathname,
      search: sandbox.search ?? "",
      hash: sandbox.hash ?? "",
      replace
    },
    localStorage,
    navigator: {
      userAgent: sandbox.userAgent ?? "Mozilla/5.0",
      language: sandbox.language ?? "en-US",
      languages: sandbox.languages
    },
    document: { documentElement }
  })

  vm.runInContext(LOCALE_BOOTSTRAP_SCRIPT, context)
  return { setItem, replace, add, lang: documentElement.lang }
}

describe("locale helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("recognizes supported locales", () => {
    expect(isLocale("en")).toBe(true)
    expect(isLocale("es")).toBe(true)
    expect(isLocale("fr")).toBe(false)
    expect(isLocale(null)).toBe(false)
    expect(isLocale(undefined)).toBe(false)
    expect(DEFAULT_LOCALE).toBe("en")
    expect(LOCALE_PREFIX).toBe("es")
  })

  it("stores the locale and ignores private-mode failures", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem")
    writeStoredLocale("es")
    expect(setItem).toHaveBeenCalledWith(LOCALE_STORAGE_KEY, "es")
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es")

    setItem.mockImplementation(() => {
      throw new Error("quota")
    })
    expect(() => writeStoredLocale("en")).not.toThrow()
  })

  it("does nothing when window is unavailable", () => {
    const current = globalThis.window
    // @ts-expect-error exercise the server guard
    globalThis.window = undefined
    expect(() => writeStoredLocale("es")).not.toThrow()
    globalThis.window = current
  })

  it("detects Spanish browser languages", () => {
    expect(detectBrowserLocale(undefined)).toBe("en")
    expect(detectBrowserLocale("")).toBe("en")
    expect(detectBrowserLocale("en-US")).toBe("en")
    expect(detectBrowserLocale("fr")).toBe("en")
    expect(detectBrowserLocale("es")).toBe("es")
    expect(detectBrowserLocale("ES_mx")).toBe("es")
    expect(detectBrowserLocale("es-MX")).toBe("es")
  })

  it("reads and strips the locale prefix", () => {
    expect(getLocale("/")).toBe("en")
    expect(getLocale("/about")).toBe("en")
    expect(getLocale("/espanol")).toBe("en")
    expect(getLocale("/es")).toBe("es")
    expect(getLocale("/es/about")).toBe("es")

    expect(stripLocale("/es")).toBe("/")
    expect(stripLocale("/es/")).toBe("/")
    expect(stripLocale("/es/about")).toBe("/about")
    expect(stripLocale("/about")).toBe("/about")
    expect(stripLocale("")).toBe("/")
    expect(stripLocale("/esabout")).toBe("/esabout")
  })

  it("builds localized paths", () => {
    expect(localizePath("about", "en")).toBe("/about")
    expect(localizePath("/about", "en")).toBe("/about")
    expect(localizePath("/", "en")).toBe("/")
    expect(localizePath("/", "es")).toBe("/es")
    expect(localizePath("/about", "es")).toBe("/es/about")
    expect(localizePath("about", "es")).toBe("/es/about")
  })

  it("compares home and locale-only changes", () => {
    expect(isHomePath("/")).toBe(true)
    expect(isHomePath("/es")).toBe(true)
    expect(isHomePath("/es/")).toBe(true)
    expect(isHomePath("/about")).toBe(false)

    expect(isLocaleOnlyPathChange("/about", "/es/about")).toBe(true)
    expect(isLocaleOnlyPathChange("/es", "/")).toBe(true)
    expect(isLocaleOnlyPathChange("/about", "/es/contact")).toBe(false)
    expect(isLocaleOnlyPathChange("/about", "/about")).toBe(false)
  })

  it("maps locale codes used by metadata", () => {
    expect(localeHrefLang("en")).toBe("en")
    expect(localeHrefLang("es")).toBe("es")
    expect(ogLocale("en")).toBe("en_US")
    expect(ogLocale("es")).toBe("es_MX")
  })
})

describe("locale bootstrap script", () => {
  it("redirects toward the stored locale and keeps search and hash", () => {
    const toSpanish = runBootstrap({
      pathname: "/",
      search: "?q=1",
      hash: "#work",
      stored: "es"
    })
    expect(toSpanish.replace).toHaveBeenCalledWith("/es?q=1#work")

    const toEnglish = runBootstrap({
      pathname: "/es/about",
      stored: "en"
    })
    expect(toEnglish.replace).toHaveBeenCalledWith("/about")

    const home = runBootstrap({ pathname: "/es", stored: "en" })
    expect(home.replace).toHaveBeenCalledWith("/")

    const slash = runBootstrap({ pathname: "/es/", stored: "en" })
    expect(slash.replace).toHaveBeenCalledWith("/")
  })

  it("keeps the current page when the stored locale already matches", () => {
    const result = runBootstrap({ pathname: "/", stored: "en" })
    expect(result.replace).not.toHaveBeenCalled()
    expect(result.lang).toBe("en")
    expect(result.add).toHaveBeenCalledWith("home-nav-wait")
    expect(result.setItem).toHaveBeenCalledWith("mulberry-locale", "en")

    const spanishHome = runBootstrap({ pathname: "/es", stored: "es" })
    expect(spanishHome.replace).not.toHaveBeenCalled()
    expect(spanishHome.add).toHaveBeenCalledWith("home-nav-wait")

    const inner = runBootstrap({ pathname: "/about", stored: "en" })
    expect(inner.add).not.toHaveBeenCalled()
  })

  it("follows the browser language when nothing is stored", () => {
    const spanish = runBootstrap({
      pathname: "/",
      language: "es-MX",
      languages: ["es-MX", "en"]
    })
    expect(spanish.replace).toHaveBeenCalledWith("/es")
    expect(spanish.setItem).toHaveBeenCalledWith("mulberry-locale", "es")

    const english = runBootstrap({
      pathname: "/es/about",
      language: "en-US",
      languages: []
    })
    expect(english.replace).toHaveBeenCalledWith("/about")

    const already = runBootstrap({
      pathname: "/about",
      language: "fr",
      languages: undefined
    })
    expect(already.replace).not.toHaveBeenCalled()
    expect(already.lang).toBe("en")
  })

  it("does not redirect crawlers", () => {
    const result = runBootstrap({
      pathname: "/",
      language: "es",
      userAgent: "Googlebot"
    })
    expect(result.replace).not.toHaveBeenCalled()
    expect(result.lang).toBe("en")
  })

  it("survives storage failures", () => {
    const thrown = runBootstrap({
      pathname: "/",
      stored: "es",
      getItem() {
        throw new Error("blocked")
      }
    })
    expect(thrown.replace).not.toHaveBeenCalled()

    const writeFails = runBootstrap({
      pathname: "/es/contact",
      language: "en-US",
      languages: ["en-US"]
    })
    writeFails.setItem.mockImplementation(() => {
      throw new Error("quota")
    })
  })

  it("still sets the document language when saving the preference throws", () => {
    const setItem = vi.fn(() => {
      throw new Error("quota")
    })
    const replace = vi.fn()
    const documentElement = { lang: "", classList: { add: vi.fn() } }
    vm.runInContext(
      LOCALE_BOOTSTRAP_SCRIPT,
      vm.createContext({
        location: { pathname: "/about", search: "", hash: "", replace },
        localStorage: { getItem: () => "en", setItem },
        navigator: { userAgent: "Mozilla", language: "en", languages: ["en"] },
        document: { documentElement }
      })
    )
    expect(replace).not.toHaveBeenCalled()
    expect(documentElement.lang).toBe("en")
  })

  it("redirects an empty path to Spanish", () => {
    const result = runBootstrap({
      pathname: "",
      language: "es",
      languages: ["es"]
    })
    expect(result.replace).toHaveBeenCalledWith("/es")
  })
})
