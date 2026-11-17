import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  MIN_SUBMIT_MS,
  isHoneypotTriggered,
  isTooFastSubmission
} from "@/lib/contact/antiSpam"

describe("antiSpam", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-01T12:00:00.000Z"))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("ignores values that are not objects", () => {
    for (const value of [null, undefined, "", 0, false, "bot"]) {
      expect(isHoneypotTriggered(value)).toBe(false)
      expect(isTooFastSubmission(value)).toBe(false)
    }
  })

  it("flags a filled honeypot and ignores blanks", () => {
    expect(isHoneypotTriggered({})).toBe(false)
    expect(isHoneypotTriggered({ website: "   " })).toBe(false)
    expect(isHoneypotTriggered({ website: "https://spam.test" })).toBe(true)
  })

  it("ignores missing, empty, or unparseable timestamps", () => {
    expect(isTooFastSubmission({})).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: 123 })).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: "" })).toBe(false)
    expect(isTooFastSubmission({ formOpenedAt: "not-a-date" })).toBe(false)
  })

  it("ignores timestamps in the future", () => {
    expect(
      isTooFastSubmission({ formOpenedAt: "2026-06-01T12:00:01.000Z" })
    ).toBe(false)
  })

  it("flags submits faster than the minimum and allows slower ones", () => {
    const opened = new Date(Date.now() - (MIN_SUBMIT_MS - 1)).toISOString()
    expect(isTooFastSubmission({ formOpenedAt: opened })).toBe(true)

    const boundary = new Date(Date.now() - MIN_SUBMIT_MS).toISOString()
    expect(isTooFastSubmission({ formOpenedAt: boundary })).toBe(false)

    const slow = new Date(Date.now() - 5000).toISOString()
    expect(isTooFastSubmission({ formOpenedAt: slow })).toBe(false)
  })
})
