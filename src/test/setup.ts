import { cleanup } from "@testing-library/react"
import { afterEach } from "vitest"

afterEach(() => {
  if (typeof document === "undefined") {
    return
  }

  cleanup()
  document.body.innerHTML = ""
  document.documentElement.className = ""
  document.body.className = ""
  document.documentElement.removeAttribute("style")
  document.body.removeAttribute("style")
  document.title = ""
})

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false
      }
    }) as MediaQueryList
}

if (typeof window !== "undefined" && typeof ResizeObserver === "undefined") {
  class ResizeObserverPolyfill {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  globalThis.ResizeObserver =
    ResizeObserverPolyfill as unknown as typeof ResizeObserver
}

if (typeof window !== "undefined" && typeof IntersectionObserver === "undefined") {
  class IntersectionObserverPolyfill {
    readonly root = null
    readonly rootMargin = ""
    readonly thresholds = []
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }

  globalThis.IntersectionObserver =
    IntersectionObserverPolyfill as unknown as typeof IntersectionObserver
}
