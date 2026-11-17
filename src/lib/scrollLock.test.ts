import { afterEach, describe, expect, it } from "vitest"
import { lockBodyScroll, unlockBodyScroll } from "@/lib/scrollLock"

describe("scrollLock", () => {
  afterEach(() => {
    unlockBodyScroll()
    unlockBodyScroll()
    unlockBodyScroll()
    document.documentElement.removeAttribute("style")
    document.body.removeAttribute("style")
  })

  it("locks once and keeps the lock until every holder releases it", () => {
    document.documentElement.style.overflow = "auto"
    document.body.style.overflow = "scroll"

    lockBodyScroll()
    lockBodyScroll()

    expect(document.documentElement.style.overflow).toBe("hidden")
    expect(document.body.style.overflow).toBe("hidden")
    expect(document.documentElement.style.overscrollBehavior).toBe("none")

    unlockBodyScroll()
    expect(document.documentElement.style.overflow).toBe("hidden")

    unlockBodyScroll()
    expect(document.documentElement.style.overflow).toBe("auto")
    expect(document.body.style.overflow).toBe("scroll")
  })

  it("pads the body when a scrollbar is present", () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1000
    })
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 980
    })

    lockBodyScroll()
    expect(document.body.style.paddingRight).toBe("20px")
    unlockBodyScroll()
    expect(document.body.style.paddingRight).toBe("")
  })

  it("does not pad the body when there is no scrollbar", () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 800
    })
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 800
    })

    lockBodyScroll()
    expect(document.body.style.paddingRight).toBe("")
    unlockBodyScroll()
  })

  it("ignores unlock when nothing is locked", () => {
    expect(() => unlockBodyScroll()).not.toThrow()
  })
})
