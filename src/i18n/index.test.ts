import { describe, expect, it } from "vitest"
import { data as projects } from "@/data/projects"
import { en } from "@/i18n/en"
import { es } from "@/i18n/es"
import { SECTION_PATHS } from "@/i18n/types"
import { getMessages, isSectionMetaPath, navLabel } from "@/i18n"

const keyPaths = (value: unknown, path = ""): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => keyPaths(item, `${path}[${index}]`))
  }

  if (value && typeof value === "object") {
    return Object.keys(value as object)
      .sort()
      .flatMap(key => {
        const next = path ? `${path}.${key}` : key
        return [next, ...keyPaths((value as Record<string, unknown>)[key], next)]
      })
  }

  return []
}

describe("i18n", () => {
  it("returns the requested dictionary and falls back to English", () => {
    expect(getMessages("es").locale).toBe("es")
    expect(getMessages("en").locale).toBe("en")
    expect(getMessages().htmlLang).toBe("en")
    expect(getMessages("fr" as "en").locale).toBe("en")
  })

  it("labels every nav path and ignores unknown ones", () => {
    const messages = getMessages("en")
    expect(navLabel(messages, "/")).toBe(messages.nav.home)
    expect(navLabel(messages, "/about")).toBe(messages.nav.about)
    expect(navLabel(messages, "/skills")).toBe(messages.nav.skills)
    expect(navLabel(messages, "/portfolio")).toBe(messages.nav.portfolio)
    expect(navLabel(messages, "/process")).toBe(messages.nav.process)
    expect(navLabel(messages, "/certifications")).toBe(messages.nav.certifications)
    expect(navLabel(messages, "/contact")).toBe(messages.nav.contact)
    expect(navLabel(messages, "/nope")).toBe(messages.nav.home)
  })

  it("recognizes section metadata paths", () => {
    for (const path of SECTION_PATHS) {
      expect(isSectionMetaPath(path)).toBe(true)
    }
    expect(isSectionMetaPath("/nope")).toBe(false)
  })

  it("keeps both dictionaries and the project catalog in the same shape", () => {
    expect(keyPaths(en)).toEqual(keyPaths(es))
    expect(Object.keys(en.projects).sort()).toEqual(
      projects.map(project => String(project.id)).sort()
    )
    expect(Object.keys(es.projects).sort()).toEqual(Object.keys(en.projects).sort())
  })
})
