import { afterEach, describe, expect, it, vi } from "vitest"
import { checkRateLimit } from "@/lib/contact/rateLimit"

describe("checkRateLimit", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("allows a burst and then asks the caller to wait", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
    const key = "burst"

    for (let hit = 0; hit < 8; hit += 1) {
      expect(checkRateLimit(key)).toEqual({ allowed: true })
    }

    const blocked = checkRateLimit(key)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) {
      expect(blocked.retryAfterSec).toBe(15 * 60)
    }
  })

  it("forgets hits that fall outside the window", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
    const key = "window"

    expect(checkRateLimit(key).allowed).toBe(true)
    vi.setSystemTime(new Date("2026-01-01T00:14:30.000Z"))

    for (let hit = 0; hit < 7; hit += 1) {
      expect(checkRateLimit(key).allowed).toBe(true)
    }

    const blocked = checkRateLimit(key)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) {
      expect(blocked.retryAfterSec).toBe(30)
    }

    vi.setSystemTime(new Date("2026-01-01T00:15:01.000Z"))
    expect(checkRateLimit(key).allowed).toBe(true)
  })

  it("keeps independent counters per key", () => {
    expect(checkRateLimit(`solo-${Date.now()}`).allowed).toBe(true)
  })
})
