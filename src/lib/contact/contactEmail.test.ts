import { afterEach, describe, expect, it, vi } from "vitest"
import * as i18n from "@/i18n"
import { buildContactMail } from "@/lib/contact/contactEmail"
import type { ContactLead } from "@/lib/contact/validateContact"

const lead = (overrides: Partial<ContactLead> = {}): ContactLead => ({
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical",
  project: "Line one\nLine two\rLine three\r\nLine four",
  locale: "en",
  submittedAt: "2026-03-01T18:00:00.000Z",
  ...overrides
})

describe("buildContactMail", () => {
  afterEach(() => {
    delete process.env.EMAIL_LOGO_URL
    vi.restoreAllMocks()
  })

  it("builds the visitor and owner messages", () => {
    const visitor = buildContactMail("visitor", lead())
    const owner = buildContactMail("owner", lead({ locale: "es", company: "" }))

    expect(visitor.subject).toContain("mulberry-dev")
    expect(visitor.html).toContain("Message received")
    expect(visitor.html).toContain("Santiago Morera")
    expect(visitor.html).toContain("Line one<br />Line two<br />Line three<br />Line four")
    expect(visitor.html).toContain("Analytical")
    expect(visitor.html).toContain("https://mulberry-dev.com")
    expect(visitor.html).not.toContain("https://mulberry-dev.com/es")
    expect(visitor.text).toContain("Ada Lovelace")

    expect(owner.subject).toContain("Ada Lovelace")
    expect(owner.html).toContain("https://mulberry-dev.com/es")
    expect(owner.html).toContain("mailto:ada@example.com")
    expect(owner.html).not.toContain("Analytical")
    expect(owner.text).not.toContain("— Santiago")
  })

  it("escapes markup and uses a configured logo", () => {
    process.env.EMAIL_LOGO_URL = "https://cdn.example.com/logo.png/"
    const mail = buildContactMail(
      "owner",
      lead({
        name: `Tom & "Jerry" <script> 'x'`,
        company: ""
      })
    )

    expect(mail.html).toContain("Tom &amp; &quot;Jerry&quot; &lt;script&gt; &#39;x&#39;")
    expect(mail.html).toContain("https://cdn.example.com/logo.png")
    expect(mail.html).not.toContain("<script>")
  })

  it("falls back when the timestamp cannot be formatted", () => {
    const mail = buildContactMail("visitor", lead({ submittedAt: "not-a-date" }))
    expect(mail.text).toContain("not-a-date")
  })

  it("leaves unknown placeholders empty", () => {
    const messages = structuredClone(i18n.getMessages("en"))
    messages.contact.mail.visitor.intro = "Hi {name}{missing}"
    vi.spyOn(i18n, "getMessages").mockReturnValue(messages)

    const mail = buildContactMail("visitor", lead({ name: "" }))
    expect(mail.html).toContain("Hi ")
    expect(mail.html).not.toContain("{missing}")
  })

  it("formats the received time in Mexico City for both locales", () => {
    const english = buildContactMail("visitor", lead())
    const spanish = buildContactMail("owner", lead({ locale: "es" }))

    expect(english.text).toMatch(/March/)
    expect(english.text).toMatch(/2026/)
    expect(spanish.html).toMatch(/2026/)
    expect(spanish.html).toContain("santiago@dev")
  })
})
