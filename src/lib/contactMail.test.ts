import { afterEach, describe, expect, it, vi } from "vitest"
import { contactMailtoHref, sendContactMails } from "@/lib/contactMail"
import type { ContactPayload } from "@/lib/contactMail"

const payload = (overrides: Partial<ContactPayload> = {}): ContactPayload => ({
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical",
  project: "A custom web app.",
  locale: "en",
  ...overrides
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })

describe("sendContactMails", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("posts the form and reports each API outcome", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-02T15:04:05.000Z"))
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ ok: true, confirmationSent: true }))
      .mockResolvedValueOnce(json({ ok: true, confirmationSent: false }))
      .mockResolvedValueOnce(json({ ok: false, error: "rate_limited" }, 200))
      .mockResolvedValueOnce(json({}, 429))
      .mockResolvedValueOnce(json({ error: "email_not_configured" }, 200))
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json({ error: "name_required" }, 400))
      .mockResolvedValueOnce(json({ ok: false }, 500))
      .mockResolvedValueOnce(new Response("", { status: 200 }))
      .mockResolvedValueOnce(new Response("nope", { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(sendContactMails(payload())).resolves.toBe("sent")
    await expect(sendContactMails(payload())).resolves.toBe("partial")
    await expect(sendContactMails(payload())).resolves.toBe("rate_limited")
    await expect(sendContactMails(payload())).resolves.toBe("rate_limited")
    await expect(sendContactMails(payload())).resolves.toBe("fallback")
    await expect(sendContactMails(payload())).resolves.toBe("fallback")
    await expect(sendContactMails(payload())).resolves.toEqual({
      result: "invalid",
      error: "name_required"
    })
    await expect(sendContactMails(payload())).resolves.toBe("error")
    await expect(sendContactMails(payload())).resolves.toBe("error")
    await expect(sendContactMails(payload())).resolves.toBe("error")

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))
    expect(body).toMatchObject({
      name: "Ada Lovelace",
      website: "",
      formOpenedAt: "",
      submittedAt: "2026-04-02T15:04:05.000Z"
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/contact")
  })

  it("keeps optional client fields and turns network failures into an error", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"))
    vi.stubGlobal("fetch", fetchMock)

    await expect(
      sendContactMails(
        payload({
          locale: "es",
          website: "https://example.com",
          formOpenedAt: "2026-04-02T15:00:00.000Z",
          company: ""
        })
      )
    ).resolves.toBe("error")
  })

  it("returns invalid only when a 400 includes an error code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json({}, 400))
    )

    await expect(sendContactMails(payload())).resolves.toBe("error")
  })
})

describe("contactMailtoHref", () => {
  it("uses localized field labels and skips an empty company", () => {
    const english = contactMailtoHref(payload())
    const spanish = contactMailtoHref(
      payload({ locale: "es", company: "", name: "Ada & Co" })
    )

    expect(english.startsWith("mailto:mulberry.developer@gmail.com?")).toBe(true)
    expect(decodeURIComponent(english)).toContain("Name: Ada Lovelace")
    expect(decodeURIComponent(english)).toContain("Company / business: Analytical")
    expect(decodeURIComponent(spanish)).toContain("Nombre: Ada & Co")
    expect(decodeURIComponent(spanish)).not.toContain("Empresa")
    expect(decodeURIComponent(spanish)).toContain("A custom web app.")
  })

  it("collapses only consecutive blank lines", () => {
    const href = contactMailtoHref(payload({ company: "" }))
    const body = decodeURIComponent(href.split("body=")[1] ?? "")
    expect(body).toContain("Email: ada@example.com\n\nA custom web app.")
    expect(body).not.toContain("\n\n\n")
  })
})
