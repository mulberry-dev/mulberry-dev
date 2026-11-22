import { afterEach, describe, expect, it, vi } from "vitest"

const load = async () => {
  vi.resetModules()
  return import("@/lib/scrollLock")
}

const setWidths = (inner: number, client: number) => {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: inner
  })
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: client
  })
}

describe("scrollLock", () => {
  afterEach(() => {
    document.documentElement.style.overflow = ""
    document.body.style.overflow = ""
    document.documentElement.style.overscrollBehavior = ""
    document.body.style.overscrollBehavior = ""
    document.body.style.paddingRight = ""
    vi.resetModules()
  })

  it("locks once, ignores nested locks, and restores the previous styles", async () => {
    const { lockBodyScroll, unlockBodyScroll } = await load()
    document.documentElement.style.overflow = "scroll"
    document.body.style.overflow = "auto"
    setWidths(120, 100)

    lockBodyScroll()
    expect(document.documentElement.style.overflow).toBe("hidden")
    expect(document.body.style.paddingRight).toBe("20px")

    lockBodyScroll()
    expect(document.body.style.paddingRight).toBe("20px")

    unlockBodyScroll()
    expect(document.documentElement.style.overflow).toBe("hidden")

    unlockBodyScroll()
    expect(document.documentElement.style.overflow).toBe("scroll")
    expect(document.body.style.overflow).toBe("auto")
    expect(document.body.style.paddingRight).toBe("")
  })

  it("skips the scrollbar padding when nothing is overflowing", async () => {
    const { lockBodyScroll, unlockBodyScroll } = await load()
    setWidths(100, 100)
    lockBodyScroll()
    expect(document.body.style.paddingRight).toBe("")
    unlockBodyScroll()
    unlockBodyScroll()
  })
})
