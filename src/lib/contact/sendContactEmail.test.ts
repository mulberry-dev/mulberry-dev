import { afterEach, describe, expect, it, vi } from "vitest"
import { CONTACT_EMAIL, SITE_NAME } from "@/data/site"
import { sendContactEmail } from "@/lib/contact/sendContactEmail"
import type { ContactLead } from "@/lib/contact/validateContact"

const lead: ContactLead = {
  name: "Ada",
  email: "ada@example.com",
  company: "",
  interest: "web-app",
  interestOther: "",
  project: "A project brief.",
  locale: "en",
  submittedAt: "2026-03-01T15:04:00.000Z"
}

const jsonResponse = (status: number, body: unknown, textThrows = false) => ({
  ok: status >= 200 && status < 300,
  status,
  text: textThrows ? vi.fn().mockRejectedValue(new Error("text")) : vi.fn().mockResolvedValue("nope"),
  json: vi.fn().mockResolvedValue(body)
})

describe("sendContactEmail", () => {
  const original = { ...process.env }

  afterEach(() => {
    process.env = { ...original }
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("reports a missing API key before trying to send", async () => {
    delete process.env.RESEND_API_KEY
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_not_configured"
    })
    expect(error).toHaveBeenCalled()
  })

  it("sends both messages and records a skipped confirmation", async () => {
    process.env.RESEND_API_KEY = "key"
    delete process.env.CONTACT_RECIPIENT_EMAIL
    delete process.env.EMAIL_FROM
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: vi.fn().mockRejectedValue(new Error("json")),
        text: vi.fn()
      })
      .mockResolvedValueOnce(jsonResponse(500, {}, true))
    vi.stubGlobal("fetch", fetchMock)
    const error = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: true,
      id: undefined,
      confirmationSent: false
    })

    const first = fetchMock.mock.calls[0]
    expect(first[0]).toBe("https://api.resend.com/emails")
    expect(JSON.parse(String(first[1].body))).toMatchObject({
      from: `${SITE_NAME} <onboarding@resend.dev>`,
      to: [CONTACT_EMAIL],
      reply_to: lead.email
    })
    expect(error).toHaveBeenCalled()
  })

  it("returns the owner failure and a network failure", async () => {
    process.env.RESEND_API_KEY = "key"
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    process.env.EMAIL_FROM = "Site <mail@example.com>"
    const error = vi.spyOn(console, "error").mockImplementation(() => {})

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        text: vi.fn().mockResolvedValue("bad request"),
        json: vi.fn()
      })
    )
    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_send_failed"
    })

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))
    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_send_failed"
    })
    expect(error).toHaveBeenCalled()
  })

  it("returns the owner id when both deliveries succeed", async () => {
    process.env.RESEND_API_KEY = "key"
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: vi.fn().mockResolvedValue({ id: "msg_1" }),
          text: vi.fn()
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: vi.fn().mockResolvedValue({ id: "msg_2" }),
          text: vi.fn()
        })
    )

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: true,
      id: "msg_1",
      confirmationSent: true
    })
  })
})
