import { afterEach, describe, expect, it, vi } from "vitest"
import { SITE_URL } from "@/data/site"
import type { ContactLead } from "@/lib/contact/validateContact"

const state = vi.hoisted(() => ({ extra: "" }))

vi.mock("@/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/i18n")>()
  return {
    ...actual,
    getMessages: (locale?: "en" | "es") => {
      const messages = actual.getMessages(locale)
      if (!state.extra) {
        return messages
      }

      return {
        ...messages,
        contact: {
          ...messages.contact,
          mail: {
            ...messages.contact.mail,
            receivedAt: `${messages.contact.mail.receivedAt}${state.extra}`
          }
        }
      }
    }
  }
})

import { buildContactMail } from "@/lib/contact/contactEmail"

const lead = (overrides: Partial<ContactLead> = {}): ContactLead => ({
  name: `Ada & <Co> "Q" 'Z'`,
  email: "ada@example.com",
  company: "Analytical",
  interest: "web-app" as const,
  interestOther: "",
  project: "Line one\r\nLine two\rLine three\nLine four",
  locale: "en",
  submittedAt: "2026-03-01T15:04:00.000Z",
  ...overrides
})

describe("buildContactMail", () => {
  afterEach(() => {
    state.extra = ""
    delete process.env.EMAIL_LOGO_URL
  })

  it("renders a visitor message and an owner message", () => {
    const visitor = buildContactMail("visitor", lead())
    const owner = buildContactMail(
      "owner",
      lead({
        locale: "es",
        company: "",
        interest: "other",
        interestOther: "Diseño de marca"
      })
    )

    expect(visitor.subject).toContain("mulberry-dev")
    expect(visitor.html).toContain("Ada &amp; &lt;Co&gt; &quot;Q&quot; &#39;Z&#39;")
    expect(visitor.html).toContain("<br />")
    expect(visitor.html).toContain("Analytical")
    expect(visitor.html).toContain("Custom web application")
    expect(visitor.html).toContain("Santiago Morera")
    expect(visitor.text).toContain("Line one")
    expect(visitor.text).toContain(SITE_URL)

    expect(owner.subject).toContain("Ada")
    expect(owner.html).toContain(`${SITE_URL}/es`)
    expect(owner.html).not.toContain("Analytical")
    expect(owner.html).toContain("Otro: Diseño de marca")
    expect(owner.text).toContain("Otro: Diseño de marca")
    expect(owner.text).toContain("mailto:ada@example.com")
    expect(owner.text).not.toContain("— ")
  })

  it("strips a trailing slash from the logo and survives a bad timestamp", () => {
    process.env.EMAIL_LOGO_URL = "https://cdn.example/logo.png/"
    const mail = buildContactMail("owner", lead({ name: "", submittedAt: "not-a-date" }))

    expect(mail.html).toContain("https://cdn.example/logo.png")
    expect(mail.html).not.toContain("https://cdn.example/logo.png/")
    expect(mail.text).toContain("not-a-date")
  })

  it("leaves unknown template tokens empty", () => {
    state.extra = " {missing}"
    const mail = buildContactMail("visitor", lead())
    expect(mail.text).not.toContain("{missing}")
    expect(mail.text).toContain("Received")
  })
})
