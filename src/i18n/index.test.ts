import { describe, expect, it } from "vitest"
import { en } from "@/i18n/en"
import { es } from "@/i18n/es"
import { SECTION_PATHS } from "@/i18n/types"
import { getMessages, isSectionMetaPath, navLabel } from "@/i18n"

describe("i18n", () => {
  it("returns the dictionary for each locale and falls back to english", () => {
    expect(getMessages("en")).toBe(en)
    expect(getMessages("es")).toBe(es)
    expect(getMessages()).toBe(en)
    expect(getMessages("fr" as "en")).toBe(en)
  })

  it("labels every section and falls back for unknown paths", () => {
    const messages = getMessages("en")
    expect(navLabel(messages, "/")).toBe(messages.nav.home)
    expect(navLabel(messages, "/about")).toBe(messages.nav.about)
    expect(navLabel(messages, "/skills")).toBe(messages.nav.skills)
    expect(navLabel(messages, "/portfolio")).toBe(messages.nav.portfolio)
    expect(navLabel(messages, "/process")).toBe(messages.nav.process)
    expect(navLabel(messages, "/certifications")).toBe(messages.nav.certifications)
    expect(navLabel(messages, "/contact")).toBe(messages.nav.contact)
    expect(navLabel(messages, "/missing")).toBe(messages.nav.home)
    expect(navLabel(getMessages("es"), "/contact")).toBe(es.nav.contact)
  })

  it("recognizes section metadata paths", () => {
    for (const path of SECTION_PATHS) {
      expect(isSectionMetaPath(path)).toBe(true)
    }
    expect(isSectionMetaPath("/portfolio/demo")).toBe(false)
  })
})
