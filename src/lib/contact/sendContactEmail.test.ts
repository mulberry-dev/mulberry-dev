import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/data/site", async () => {
  const actual = await vi.importActual<typeof import("@/data/site")>(
    "@/data/site"
  )
  return { ...actual, CONTACT_EMAIL: "" }
})

import { sendContactEmail } from "@/lib/contact/sendContactEmail"
import type { ContactLead } from "@/lib/contact/validateContact"

const lead: ContactLead = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical",
  project: "A custom web app for the team.",
  locale: "en",
  submittedAt: "2026-03-01T18:00:00.000Z"
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  })

describe("sendContactEmail", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    delete process.env.RESEND_API_KEY
    delete process.env.CONTACT_RECIPIENT_EMAIL
    delete process.env.EMAIL_FROM
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("reports a missing API key", async () => {
    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_not_configured"
    })
    expect(console.error).toHaveBeenCalledWith(
      "[contact] RESEND_API_KEY is not configured"
    )
  })

  it("reports a missing recipient", async () => {
    process.env.RESEND_API_KEY = "re_test"
    process.env.CONTACT_RECIPIENT_EMAIL = "   "

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_not_configured"
    })
    expect(console.error).toHaveBeenCalledWith(
      "[contact] CONTACT_RECIPIENT_EMAIL is not configured"
    )
  })

  it("returns the owner failure without emailing the visitor", async () => {
    process.env.RESEND_API_KEY = "re_test"
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ message: "no" }, 422))
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_send_failed"
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("still accepts the lead when only the visitor copy fails", async () => {
    process.env.RESEND_API_KEY = " re_test "
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    process.env.EMAIL_FROM = " Site <mail@example.com> "
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "owner_1" }))
      .mockResolvedValueOnce(jsonResponse({ message: "bounce" }, 500))
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: true,
      id: "owner_1",
      confirmationSent: false
    })
    expect(console.error).toHaveBeenCalledWith(
      "[contact] visitor confirmation skipped",
      "email_send_failed"
    )

    const ownerCall = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(ownerCall.headers).toMatchObject({
      Authorization: "Bearer re_test"
    })
    expect(JSON.parse(String(ownerCall.body))).toMatchObject({
      from: "Site <mail@example.com>",
      to: ["owner@example.com"],
      reply_to: "ada@example.com"
    })
  })

  it("sends both messages and survives a body that is not JSON", async () => {
    process.env.RESEND_API_KEY = "re_test"
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    const fetchMock = vi.fn().mockImplementation(async () => {
      const response = new Response("ok", { status: 200 })
      vi.spyOn(response, "json").mockRejectedValue(new Error("bad json"))
      return response
    })
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: true,
      id: undefined,
      confirmationSent: true
    })

    const visitorCall = fetchMock.mock.calls[1]?.[1] as RequestInit
    expect(JSON.parse(String(visitorCall.body)).to).toEqual(["ada@example.com"])
    expect(JSON.parse(String(visitorCall.body)).from).toBe(
      "mulberry-dev <onboarding@resend.dev>"
    )
  })

  it("logs network errors and unreadable error bodies", async () => {
    process.env.RESEND_API_KEY = "re_test"
    process.env.CONTACT_RECIPIENT_EMAIL = "owner@example.com"
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"))
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_send_failed"
    })
    expect(console.error).toHaveBeenCalledWith(
      "[contact] Resend network error",
      expect.any(Error)
    )

    const badBody = new Response("nope", { status: 500 })
    vi.spyOn(badBody, "text").mockRejectedValue(new Error("unreadable"))
    fetchMock.mockResolvedValue(badBody)

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_send_failed"
    })
    expect(console.error).toHaveBeenCalledWith(
      "[contact] Resend error",
      500,
      ""
    )
  })
})
