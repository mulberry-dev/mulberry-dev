import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/contact/sendContactEmail", () => ({
  sendContactEmail: vi.fn()
}))

import { sendContactEmail } from "@/lib/contact/sendContactEmail"
import * as rateLimit from "@/lib/contact/rateLimit"
import {
  getClientKey,
  processContactSubmission
} from "@/lib/contact/processContact"

const sendContactEmailMock = vi.mocked(sendContactEmail)

const validBody = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical",
  project: "A custom web app for the team.",
  locale: "en",
  formOpenedAt: "2020-01-01T00:00:00.000Z"
}

describe("processContactSubmission", () => {
  beforeEach(() => {
    sendContactEmailMock.mockReset()
    sendContactEmailMock.mockResolvedValue({
      ok: true,
      id: "msg_1",
      confirmationSent: true
    })
  })

  it("stays silent when the honeypot is filled", async () => {
    await expect(
      processContactSubmission({ ...validBody, website: "https://spam.test" })
    ).resolves.toEqual({ status: 200, body: { ok: true } })
    expect(sendContactEmailMock).not.toHaveBeenCalled()
  })

  it("rejects a submission that was filled too quickly", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-01T12:00:00.000Z"))

    await expect(
      processContactSubmission({
        ...validBody,
        formOpenedAt: "2026-06-01T12:00:00.000Z"
      })
    ).resolves.toEqual({
      status: 429,
      body: { ok: false, error: "rate_limited" }
    })

    vi.useRealTimers()
  })

  it("propagates the rate-limit window when present", async () => {
    const spy = vi
      .spyOn(rateLimit, "checkRateLimit")
      .mockReturnValue({ allowed: false, retryAfterSec: 30 })

    await expect(
      processContactSubmission(validBody, { clientKey: "limited" })
    ).resolves.toEqual({
      status: 429,
      body: { ok: false, error: "rate_limited" },
      headers: { "Retry-After": "30" }
    })

    spy.mockRestore()
  })

  it("omits Retry-After when the limiter does not provide a delay", async () => {
    const spy = vi
      .spyOn(rateLimit, "checkRateLimit")
      .mockReturnValue({ allowed: false, retryAfterSec: 0 })

    await expect(processContactSubmission(validBody)).resolves.toEqual({
      status: 429,
      body: { ok: false, error: "rate_limited" },
      headers: undefined
    })

    spy.mockRestore()
  })

  it("returns the validation error for a bad payload", async () => {
    await expect(processContactSubmission({ name: "" })).resolves.toEqual({
      status: 400,
      body: { ok: false, error: "name_required" }
    })
  })

  it("maps mail configuration and delivery failures", async () => {
    sendContactEmailMock.mockResolvedValueOnce({
      ok: false,
      error: "email_not_configured"
    })
    await expect(
      processContactSubmission(validBody, { clientKey: "config" })
    ).resolves.toEqual({
      status: 503,
      body: { ok: false, error: "email_not_configured" }
    })

    sendContactEmailMock.mockResolvedValueOnce({
      ok: false,
      error: "email_send_failed"
    })
    await expect(
      processContactSubmission(validBody, { clientKey: "send" })
    ).resolves.toEqual({
      status: 502,
      body: { ok: false, error: "email_send_failed" }
    })
  })

  it("returns success and whether the visitor copy was sent", async () => {
    sendContactEmailMock.mockResolvedValueOnce({
      ok: true,
      id: "msg_2",
      confirmationSent: false
    })

    await expect(
      processContactSubmission(validBody, { clientKey: "ok" })
    ).resolves.toEqual({
      status: 200,
      body: { ok: true, confirmationSent: false }
    })

    expect(sendContactEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ada Lovelace",
        email: "ada@example.com"
      })
    )
  })

  it("uses an anonymous key when none is provided", async () => {
    const spy = vi.spyOn(rateLimit, "checkRateLimit")
    await processContactSubmission(validBody, {})
    expect(spy).toHaveBeenCalledWith("anonymous")
    spy.mockRestore()
  })
})

describe("getClientKey", () => {
  it("prefers the first forwarded address", () => {
    const request = new Request("https://mulberry-dev.com/api/contact", {
      headers: {
        "x-forwarded-for": " 203.0.113.5, 198.51.100.8 ",
        "x-real-ip": "198.51.100.1"
      }
    })

    expect(getClientKey(request)).toBe("203.0.113.5")
  })

  it("falls back to x-real-ip and then anonymous", () => {
    expect(
      getClientKey(
        new Request("https://mulberry-dev.com/api/contact", {
          headers: { "x-forwarded-for": "   ", "x-real-ip": "198.51.100.1" }
        })
      )
    ).toBe("198.51.100.1")

    expect(
      getClientKey(new Request("https://mulberry-dev.com/api/contact"))
    ).toBe("anonymous")
  })

  it("caps very long keys", () => {
    const request = new Request("https://mulberry-dev.com/api/contact", {
      headers: { "x-real-ip": "a".repeat(200) }
    })

    expect(getClientKey(request)).toHaveLength(128)
  })
})
