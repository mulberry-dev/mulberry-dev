import { afterEach, describe, expect, it, vi } from "vitest"
import { isHoneypotTriggered, isTooFastSubmission, MIN_SUBMIT_MS } from "@/lib/contact/antiSpam"

describe("antiSpam", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("flags a filled honeypot and ignores everything else", () => {
    expect(isHoneypotTriggered(null)).toBe(false)
    expect(isHoneypotTriggered("bot")).toBe(false)
    expect(isHoneypotTriggered({})).toBe(false)
    expect(isHoneypotTriggered({ website: "   " })).toBe(false)
    expect(isHoneypotTriggered({ website: "https://spam.test" })).toBe(true)
    expect(isHoneypotTriggered({ website: 12 })).toBe(true)
  })

  it("flags only unrealistically fast submits", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
    const now = Date.now()

    expect(MIN_SUBMIT_MS).toBe(300)
    expect(isTooFastSubmission(null)).toBe(false)
    expect(isTooFastSubmission({})).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: "" })).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: 1 })).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: "nope" })).toBe(false)
    expect(
      isTooFastSubmission({ formOpenedAt: new Date(now + 50).toISOString() })
    ).toBe(false)
    expect(
      isTooFastSubmission({ formOpenedAt: new Date(now - 50).toISOString() })
    ).toBe(true)
    expect(
      isTooFastSubmission({ formOpenedAt: new Date(now - 300).toISOString() })
    ).toBe(false)
  })
})
