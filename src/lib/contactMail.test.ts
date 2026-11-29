import { describe, expect, it, vi } from "vitest"
import { CONTACT_EMAIL } from "@/data/site"
import { contactMailtoHref, sendContactMails, type ContactPayload } from "@/lib/contactMail"

const payload: ContactPayload = {
  name: "Ada & Co",
  email: "ada@example.com",
  company: "Analytical",
  interest: "web-app",
  interestOther: "",
  project: "A short brief.",
  locale: "en",
  website: "https://trap.test",
  formOpenedAt: "2026-01-01T00:00:00.000Z"
}

const jsonResponse = (status: number, body: unknown) =>
  new Response(body === undefined ? "" : JSON.stringify(body), { status })

describe("contactMail", () => {
  it("posts the form and maps every API outcome", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: true, confirmationSent: true }))
    expect(await sendContactMails(payload)).toBe("sent")

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: true, confirmationSent: false }))
    expect(await sendContactMails(payload)).toBe("partial")

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: false }))
    expect(await sendContactMails(payload)).toBe("error")

    fetchMock.mockResolvedValueOnce(jsonResponse(500, { ok: true }))
    expect(await sendContactMails(payload)).toBe("error")

    fetchMock.mockResolvedValueOnce(jsonResponse(429, {}))
    expect(await sendContactMails(payload)).toBe("rate_limited")

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { error: "rate_limited" }))
    expect(await sendContactMails(payload)).toBe("rate_limited")

    fetchMock.mockResolvedValueOnce(jsonResponse(503, {}))
    expect(await sendContactMails(payload)).toBe("fallback")

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { error: "email_not_configured" }))
    expect(await sendContactMails(payload)).toBe("fallback")

    fetchMock.mockResolvedValueOnce(jsonResponse(400, { error: "name_required" }))
    expect(await sendContactMails(payload)).toEqual({ result: "invalid", error: "name_required" })

    fetchMock.mockResolvedValueOnce(jsonResponse(400, {}))
    expect(await sendContactMails(payload)).toBe("error")

    fetchMock.mockResolvedValueOnce(new Response("", { status: 200 }))
    expect(await sendContactMails(payload)).toBe("error")

    fetchMock.mockResolvedValueOnce(new Response("not-json", { status: 200 }))
    expect(await sendContactMails(payload)).toBe("error")

    fetchMock.mockRejectedValueOnce(new Error("offline"))
    expect(await sendContactMails({ ...payload, website: undefined, formOpenedAt: undefined })).toBe(
      "error"
    )

    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body))
    expect(body).toMatchObject({
      name: payload.name,
      email: payload.email,
      company: payload.company,
      interest: "web-app",
      interestOther: "",
      locale: "en",
      website: payload.website,
      formOpenedAt: payload.formOpenedAt
    })
    expect(body.submittedAt).toEqual(expect.any(String))

    const fallbackBody = JSON.parse(
      String(fetchMock.mock.calls.at(-1)?.[1].body)
    )
    expect(fallbackBody.website).toBe("")
    expect(fallbackBody.formOpenedAt).toBe("")

    vi.unstubAllGlobals()
  })

  it("builds a mailto link and drops a blank company line", () => {
    const withCompany = contactMailtoHref(payload)
    expect(withCompany.startsWith(`mailto:${CONTACT_EMAIL}?`)).toBe(true)
    expect(decodeURIComponent(withCompany)).toContain("Company: Analytical")
    expect(decodeURIComponent(withCompany)).toContain("Product or service: Custom web application")
    expect(decodeURIComponent(withCompany)).toContain("New project inquiry from Ada & Co")

    const withoutCompany = decodeURIComponent(
      contactMailtoHref({
        ...payload,
        company: "",
        locale: "es",
        interest: "other",
        interestOther: "Diseño de marca"
      })
    )
    expect(withoutCompany).not.toContain("Company:")
    expect(withoutCompany).toContain("Producto o servicio: Otro: Diseño de marca")
    expect(withoutCompany).toContain("A short brief.")
  })
})
