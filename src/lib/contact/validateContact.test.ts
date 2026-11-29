import { afterEach, describe, expect, it, vi } from "vitest"
import {
  CONTACT_LIMITS,
  FIELD_ERROR_TO_FIELD,
  getContactFieldError,
  getContactFieldErrors,
  validateContact
} from "@/lib/contact/validateContact"

const valid = {
  name: "Ada Lovelace",
  email: "Ada@Example.com",
  company: "Analytical",
  interest: "web-app",
  interestOther: "",
  project: "A bilingual portfolio with a contact form.",
  locale: "es",
  submittedAt: "2026-03-01T12:00:00.000Z"
}

describe("validateContact", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("maps every field error onto a field", () => {
    expect(FIELD_ERROR_TO_FIELD.invalid_name).toBe("name")
    expect(FIELD_ERROR_TO_FIELD.email_invalid).toBe("email")
    expect(FIELD_ERROR_TO_FIELD.company_long).toBe("company")
    expect(FIELD_ERROR_TO_FIELD.interest_required).toBe("interest")
    expect(FIELD_ERROR_TO_FIELD.interest_other_short).toBe("interestOther")
    expect(FIELD_ERROR_TO_FIELD.project_short).toBe("project")
  })

  it("checks each field boundary", () => {
    expect(getContactFieldError("name", "  ")).toBe("name_required")
    expect(getContactFieldError("name", "A")).toBe("name_short")
    expect(getContactFieldError("name", "Al")).toBeNull()
    expect(getContactFieldError("name", "A".repeat(CONTACT_LIMITS.nameMax))).toBeNull()
    expect(getContactFieldError("name", "A".repeat(CONTACT_LIMITS.nameMax + 1))).toBe("name_long")

    expect(getContactFieldError("email", " ")).toBe("email_required")
    expect(getContactFieldError("email", `${"a".repeat(CONTACT_LIMITS.emailMax)}@b.co`)).toBe("email_long")
    expect(getContactFieldError("email", "not-an-email")).toBe("email_invalid")
    expect(getContactFieldError("email", "a@b.co")).toBeNull()

    expect(getContactFieldError("company", "")).toBeNull()
    expect(getContactFieldError("company", "A".repeat(CONTACT_LIMITS.companyMax))).toBeNull()
    expect(getContactFieldError("company", "A".repeat(CONTACT_LIMITS.companyMax + 1))).toBe("company_long")

    expect(getContactFieldError("interest", " ")).toBe("interest_required")
    expect(getContactFieldError("interest", "nope")).toBe("interest_invalid")
    expect(getContactFieldError("interest", "website")).toBeNull()
    expect(getContactFieldError("interestOther", "", { interest: "website" })).toBeNull()
    expect(getContactFieldError("interestOther", "", { interest: "other" })).toBe(
      "interest_other_required"
    )
    expect(getContactFieldError("interestOther", "A", { interest: "other" })).toBe(
      "interest_other_short"
    )
    expect(
      getContactFieldError("interestOther", "A".repeat(CONTACT_LIMITS.interestOtherMax), {
        interest: "other"
      })
    ).toBeNull()
    expect(
      getContactFieldError("interestOther", "A".repeat(CONTACT_LIMITS.interestOtherMax + 1), {
        interest: "other"
      })
    ).toBe("interest_other_long")

    expect(getContactFieldError("project", " ")).toBe("project_required")
    expect(getContactFieldError("project", "too short")).toBe("project_short")
    expect(getContactFieldError("project", "A".repeat(CONTACT_LIMITS.projectMin))).toBeNull()
    expect(getContactFieldError("project", "A".repeat(CONTACT_LIMITS.projectMax))).toBeNull()
    expect(getContactFieldError("project", "A".repeat(CONTACT_LIMITS.projectMax + 1))).toBe("project_long")
  })

  it("collects every invalid field", () => {
    expect(
      getContactFieldErrors({
        name: "",
        email: "bad",
        company: "C".repeat(121),
        interest: "",
        interestOther: "",
        project: "short"
      })
    ).toEqual({
      name: "name_required",
      email: "email_invalid",
      company: "company_long",
      interest: "interest_required",
      project: "project_short"
    })
    expect(
      getContactFieldErrors({
        name: "Ada",
        email: "a@b.co",
        company: "",
        interest: "other",
        interestOther: "A",
        project: "A long enough brief."
      })
    ).toEqual({ interestOther: "interest_other_short" })
    expect(
      getContactFieldErrors({
        name: "Ada",
        email: "a@b.co",
        company: "",
        interest: "mvp",
        interestOther: "",
        project: "A long enough brief."
      })
    ).toEqual({})
  })

  it("rejects payloads that are not objects and reports the first field error", () => {
    expect(validateContact(null)).toEqual({ ok: false, error: "invalid_payload" })
    expect(validateContact("nope")).toEqual({ ok: false, error: "invalid_payload" })
    expect(validateContact([])).toEqual({ ok: false, error: "name_required" })
    expect(
      validateContact({
        name: "A",
        email: "bad",
        company: "",
        project: ""
      })
    ).toEqual({ ok: false, error: "name_short" })
  })

  it("normalizes a valid lead and repairs the timestamp", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-02T08:00:00.000Z"))

    const result = validateContact(valid)
    expect(result).toEqual({
      ok: true,
      data: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        company: "Analytical",
        interest: "web-app",
        interestOther: "",
        project: "A bilingual portfolio with a contact form.",
        locale: "es",
        submittedAt: "2026-03-01T12:00:00.000Z"
      }
    })

    expect(validateContact({ ...valid, locale: "fr" })).toMatchObject({
      ok: true,
      data: { locale: "en" }
    })
    expect(validateContact({ ...valid, locale: "  es  " })).toMatchObject({
      ok: true,
      data: { locale: "es" }
    })
    expect(validateContact({ ...valid, name: 4, email: null, company: false, project: valid.project })).toMatchObject({
      ok: false
    })
    expect(validateContact({ ...valid, interest: "nope" })).toEqual({
      ok: false,
      error: "interest_invalid"
    })
    expect(validateContact({ ...valid, interest: "other", interestOther: "  " })).toEqual({
      ok: false,
      error: "interest_other_required"
    })
    expect(validateContact({ ...valid, interest: "other", interestOther: "Brand system" })).toMatchObject({
      ok: true,
      data: { interest: "other", interestOther: "Brand system" }
    })
    expect(validateContact({ ...valid, interest: "website", interestOther: "ignore me" })).toMatchObject({
      ok: true,
      data: { interest: "website", interestOther: "" }
    })

    expect(validateContact({ ...valid, submittedAt: "not-a-date" })).toMatchObject({
      ok: true,
      data: { submittedAt: "2026-04-02T08:00:00.000Z" }
    })
    expect(validateContact({ ...valid, submittedAt: "x".repeat(41) })).toMatchObject({
      ok: true,
      data: { submittedAt: "2026-04-02T08:00:00.000Z" }
    })
    expect(validateContact({ ...valid, submittedAt: 12 })).toMatchObject({
      ok: true,
      data: { submittedAt: "2026-04-02T08:00:00.000Z" }
    })
  })
})
