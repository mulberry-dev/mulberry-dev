import { describe, expect, it } from "vitest"
import {
  CONTACT_LIMITS,
  EMAIL_PATTERN,
  FIELD_ERROR_TO_FIELD,
  getContactFieldError,
  getContactFieldErrors,
  validateContact
} from "@/lib/contact/validateContact"

const project = "A custom web app for the team."

describe("validateContact", () => {
  it("rejects payloads that are not objects", () => {
    for (const value of [null, undefined, "", 0, false]) {
      expect(validateContact(value)).toEqual({
        ok: false,
        error: "invalid_payload"
      })
    }
  })

  it("reports the first field error in name, email, company, project order", () => {
    expect(
      validateContact({
        name: "",
        email: "nope",
        company: "x".repeat(CONTACT_LIMITS.companyMax + 1),
        project: ""
      })
    ).toEqual({ ok: false, error: "name_required" })

    expect(
      validateContact({
        name: "Ada",
        email: "",
        company: "",
        project: ""
      }).error
    ).toBe("email_required")

    expect(
      validateContact({
        name: "Ada",
        email: "ada@example.com",
        company: "x".repeat(CONTACT_LIMITS.companyMax + 1),
        project: project
      }).error
    ).toBe("company_long")

    expect(
      validateContact({
        name: "Ada",
        email: "ada@example.com",
        company: "",
        project: ""
      }).error
    ).toBe("project_required")
  })

  it("normalizes a valid lead", () => {
    const submittedAt = "2026-03-01T18:30:00.000Z"
    const result = validateContact({
      name: "  Ada Lovelace  ",
      email: "  Ada@Example.com ",
      company: "  Analytical  ",
      project: `  ${project}  `,
      locale: "es",
      submittedAt
    })

    expect(result).toEqual({
      ok: true,
      data: {
        name: "Ada Lovelace",
        email: "ada@example.com",
        company: "Analytical",
        project,
        locale: "es",
        submittedAt
      }
    })
  })

  it("defaults an unknown locale and replaces bad timestamps", () => {
    const before = Date.now()
    const invalid = validateContact({
      name: "Ada",
      email: "ada@example.com",
      company: "",
      project,
      locale: "fr",
      submittedAt: "yesterday"
    })
    const missing = validateContact({
      name: "Ada",
      email: "ada@example.com",
      project,
      submittedAt: "x".repeat(41)
    })
    const numeric = validateContact({
      name: "Ada",
      email: "ada@example.com",
      project,
      submittedAt: 123
    })

    expect(invalid.ok).toBe(true)
    if (!invalid.ok || !missing.ok || !numeric.ok) {
      throw new Error("expected valid leads")
    }

    expect(invalid.data.locale).toBe("en")
    expect(Date.parse(invalid.data.submittedAt)).toBeGreaterThanOrEqual(before)
    expect(missing.data.company).toBe("")
    expect(Date.parse(missing.data.submittedAt)).toBeGreaterThanOrEqual(before)
    expect(Date.parse(numeric.data.submittedAt)).toBeGreaterThanOrEqual(before)
  })

  it("checks each field boundary", () => {
    expect(getContactFieldError("name", " ")).toBe("name_required")
    expect(getContactFieldError("name", "A")).toBe("name_short")
    expect(getContactFieldError("name", "A".repeat(CONTACT_LIMITS.nameMax + 1))).toBe(
      "name_long"
    )
    expect(getContactFieldError("name", "Ada")).toBeNull()

    expect(getContactFieldError("email", " ")).toBe("email_required")
    expect(
      getContactFieldError("email", `${"a".repeat(CONTACT_LIMITS.emailMax)}@b.co`)
    ).toBe("email_long")
    expect(getContactFieldError("email", "ada@")).toBe("email_invalid")
    expect(getContactFieldError("email", "Ada@Example.com")).toBeNull()

    expect(
      getContactFieldError("company", "A".repeat(CONTACT_LIMITS.companyMax + 1))
    ).toBe("company_long")
    expect(getContactFieldError("company", "")).toBeNull()

    expect(getContactFieldError("project", " ")).toBe("project_required")
    expect(getContactFieldError("project", "too short")).toBe("project_short")
    expect(
      getContactFieldError("project", "A".repeat(CONTACT_LIMITS.projectMax + 1))
    ).toBe("project_long")
    expect(getContactFieldError("project", project)).toBeNull()
  })

  it("collects every field error and maps codes back to fields", () => {
    expect(
      getContactFieldErrors({
        name: "",
        email: "bad",
        company: "C".repeat(CONTACT_LIMITS.companyMax + 1),
        project: "short"
      })
    ).toEqual({
      name: "name_required",
      email: "email_invalid",
      company: "company_long",
      project: "project_short"
    })

    expect(getContactFieldErrors({
      name: "Ada",
      email: "ada@example.com",
      company: "Analytical",
      project
    })).toEqual({})

    expect(EMAIL_PATTERN.test("ada@example.com")).toBe(true)
    expect(FIELD_ERROR_TO_FIELD.invalid_name).toBe("name")
    expect(FIELD_ERROR_TO_FIELD.invalid_email).toBe("email")
    expect(FIELD_ERROR_TO_FIELD.invalid_company).toBe("company")
    expect(FIELD_ERROR_TO_FIELD.invalid_project).toBe("project")
    expect(FIELD_ERROR_TO_FIELD.email_long).toBe("email")
    expect(FIELD_ERROR_TO_FIELD.project_long).toBe("project")
  })
})
