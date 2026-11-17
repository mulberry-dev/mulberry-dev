import { afterEach, describe, expect, it, vi } from "vitest"

const load = async () => {
  vi.resetModules()
  return import("@/lib/siteSession")
}

describe("siteSession", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it("starts with the home chrome still waiting", async () => {
    const session = await load()
    expect(session.didLeaveHome()).toBe(false)
    expect(session.isHomeChromeRevealed()).toBe(false)
    expect(session.shouldRevealHomeChrome()).toBe(false)
    expect(session.shouldPlayNavIntro()).toBe(true)
    expect(session.shouldPlayNavIntro()).toBe(false)
  })

  it("reveals the chrome after it has played once", async () => {
    const session = await load()
    session.markHomeChromeRevealed()
    expect(session.isHomeChromeRevealed()).toBe(true)
    expect(session.shouldRevealHomeChrome()).toBe(true)
    expect(session.didLeaveHome()).toBe(false)
  })

  it("reveals the chrome after the visitor leaves home", async () => {
    const session = await load()
    session.markLeftHome()
    expect(session.didLeaveHome()).toBe(true)
    expect(session.isHomeChromeRevealed()).toBe(false)
    expect(session.shouldRevealHomeChrome()).toBe(true)
  })

  it("toggles the nav wait class and skips that work without a document", async () => {
    const session = await load()
    session.syncHomeNavWaitClass(true)
    expect(document.documentElement.classList.contains(session.HOME_NAV_WAIT_CLASS)).toBe(true)
    session.syncHomeNavWaitClass(false)
    expect(document.documentElement.classList.contains(session.HOME_NAV_WAIT_CLASS)).toBe(false)

    vi.stubGlobal("document", undefined)
    expect(() => session.syncHomeNavWaitClass(true)).not.toThrow()
  })
})
