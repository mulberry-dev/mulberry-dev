import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/data/site", () => ({
  CONTACT_EMAIL: "",
  SITE_NAME: "mulberry-dev",
  SITE_URL: "https://mulberry-dev.com",
  SITE_LOGO: "/images/Icons/logo.png",
  GITHUB_URL: "https://github.com/mulberry-dev",
  LINKEDIN_URL: "https://www.linkedin.com/in/mulberry-dev/"
}))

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

describe("sendContactEmail without a recipient", () => {
  afterEach(() => {
    delete process.env.RESEND_API_KEY
    delete process.env.CONTACT_RECIPIENT_EMAIL
    vi.restoreAllMocks()
  })

  it("reports that mail is not configured", async () => {
    process.env.RESEND_API_KEY = "key"
    delete process.env.CONTACT_RECIPIENT_EMAIL
    const error = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(sendContactEmail(lead)).resolves.toEqual({
      ok: false,
      error: "email_not_configured"
    })
    expect(error).toHaveBeenCalledWith(
      "[contact] CONTACT_RECIPIENT_EMAIL is not configured"
    )
  })
})
