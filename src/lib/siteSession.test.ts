import { describe, expect, it } from "vitest"
import {
  HOME_CHROME_REVEALED_EVENT,
  HOME_NAV_WAIT_CLASS,
  didLeaveHome,
  isHomeChromeRevealed,
  markHomeChromeRevealed,
  markLeftHome,
  shouldPlayNavIntro,
  shouldRevealHomeChrome,
  syncHomeNavWaitClass
} from "@/lib/siteSession"

describe("siteSession", () => {
  it("plays the nav intro once and remembers leaving home", () => {
    expect(didLeaveHome()).toBe(false)
    expect(shouldRevealHomeChrome()).toBe(false)
    expect(shouldPlayNavIntro()).toBe(true)
    expect(shouldPlayNavIntro()).toBe(false)

    markLeftHome()
    expect(didLeaveHome()).toBe(true)
    expect(shouldRevealHomeChrome()).toBe(true)
    expect(HOME_CHROME_REVEALED_EVENT).toBe("site:home-chrome-revealed")
  })

  it("toggles the home nav wait class and marks chrome as revealed", () => {
    syncHomeNavWaitClass(true)
    expect(document.documentElement.classList.contains(HOME_NAV_WAIT_CLASS)).toBe(
      true
    )

    syncHomeNavWaitClass(false)
    expect(document.documentElement.classList.contains(HOME_NAV_WAIT_CLASS)).toBe(
      false
    )

    expect(isHomeChromeRevealed()).toBe(false)
    markHomeChromeRevealed()
    expect(isHomeChromeRevealed()).toBe(true)
  })
})
