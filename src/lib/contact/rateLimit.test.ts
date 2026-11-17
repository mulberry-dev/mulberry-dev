import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { checkRateLimit } from "@/lib/contact/rateLimit"

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("allows a burst up to the cap, then asks the caller to wait", () => {
    const key = "burst-key"

    for (let hit = 0; hit < 8; hit += 1) {
      expect(checkRateLimit(key)).toEqual({ allowed: true })
    }

    const blocked = checkRateLimit(key)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) {
      expect(blocked.retryAfterSec).toBe(15 * 60)
    }
  })

  it("forgets hits once the window has passed", () => {
    const key = "window-key"

    for (let hit = 0; hit < 8; hit += 1) {
      checkRateLimit(key)
    }

    vi.setSystemTime(new Date("2026-01-01T00:15:00.000Z"))
    expect(checkRateLimit(key)).toEqual({ allowed: true })
  })

  it("keeps keys independent and reports the remaining window", () => {
    const older = "older-key"
    checkRateLimit(older)
    vi.advanceTimersByTime(14 * 60 * 1000)

    for (let hit = 0; hit < 7; hit += 1) {
      checkRateLimit(older)
    }

    const blocked = checkRateLimit(older)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) {
      expect(blocked.retryAfterSec).toBe(60)
    }

    expect(checkRateLimit("other-key")).toEqual({ allowed: true })
  })
})
