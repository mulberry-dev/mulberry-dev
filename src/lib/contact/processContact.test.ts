import { beforeEach, describe, expect, it, vi } from "vitest"

const sendContactEmail = vi.hoisted(() => vi.fn())

vi.mock("@/lib/contact/sendContactEmail", () => ({
  sendContactEmail
}))

import { getClientKey, processContactSubmission } from "@/lib/contact/processContact"

const lead = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical",
  interest: "web-app",
  interestOther: "",
  project: "A bilingual portfolio with a contact form.",
  locale: "en",
  submittedAt: "2026-03-01T12:00:00.000Z",
  formOpenedAt: "2020-01-01T00:00:00.000Z"
}

describe("processContactSubmission", () => {
  beforeEach(() => {
    sendContactEmail.mockReset()
  })

  it("stays quiet for honeypots and slows instant submits", async () => {
    await expect(
      processContactSubmission({ ...lead, website: "https://spam.test" })
    ).resolves.toEqual({ status: 200, body: { ok: true } })

    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"))
    await expect(
      processContactSubmission({
        ...lead,
        formOpenedAt: new Date(Date.now() - 20).toISOString()
      })
    ).resolves.toEqual({
      status: 429,
      body: { ok: false, error: "rate_limited" }
    })
    vi.useRealTimers()
    expect(sendContactEmail).not.toHaveBeenCalled()
  })

  it("rejects invalid leads and rate limits a noisy client", async () => {
    await expect(processContactSubmission({ name: "" }, { clientKey: "invalid" })).resolves.toEqual({
      status: 400,
      body: { ok: false, error: "name_required" }
    })

    for (let hit = 0; hit < 8; hit += 1) {
      await processContactSubmission({ name: "" }, { clientKey: "noisy" })
    }

    const blocked = await processContactSubmission(lead, { clientKey: "noisy" })
    expect(blocked.status).toBe(429)
    expect(blocked.body).toEqual({ ok: false, error: "rate_limited" })
    expect(Number(blocked.headers?.["Retry-After"])).toBeGreaterThan(0)
  })

  it("maps mailer failures and successful deliveries", async () => {
    sendContactEmail.mockResolvedValueOnce({ ok: false, error: "email_not_configured" })
    await expect(processContactSubmission(lead, { clientKey: "mail-1" })).resolves.toEqual({
      status: 503,
      body: { ok: false, error: "email_not_configured" }
    })

    sendContactEmail.mockResolvedValueOnce({ ok: false, error: "email_send_failed" })
    await expect(processContactSubmission(lead, { clientKey: "mail-2" })).resolves.toEqual({
      status: 502,
      body: { ok: false, error: "email_send_failed" }
    })

    sendContactEmail.mockResolvedValueOnce({ ok: true, id: "1", confirmationSent: false })
    await expect(processContactSubmission(lead, { clientKey: "" })).resolves.toEqual({
      status: 200,
      body: { ok: true, confirmationSent: false }
    })

    sendContactEmail.mockResolvedValueOnce({ ok: true, id: "2", confirmationSent: true })
    await expect(processContactSubmission(lead)).resolves.toEqual({
      status: 200,
      body: { ok: true, confirmationSent: true }
    })
  })

  it("reads the client address from proxy headers", () => {
    expect(
      getClientKey(
        new Request("https://mulberry-dev.com/api/contact", {
          headers: { "x-forwarded-for": " 1.2.3.4 , 5.6.7.8" }
        })
      )
    ).toBe("1.2.3.4")

    expect(
      getClientKey(
        new Request("https://mulberry-dev.com/api/contact", {
          headers: { "x-forwarded-for": " , 9.9.9.9", "x-real-ip": "8.8.8.8" }
        })
      )
    ).toBe("8.8.8.8")

    expect(getClientKey(new Request("https://mulberry-dev.com/api/contact"))).toBe("anonymous")
    expect(
      getClientKey(
        new Request("https://mulberry-dev.com/api/contact", {
          headers: { "x-real-ip": "a".repeat(200) }
        })
      )
    ).toHaveLength(128)
  })
})
