import { afterEach, describe, expect, it, vi } from "vitest"
import { data as projects } from "@/data/projects"
import { SITE_NAME, SITE_URL } from "@/data/site"
import * as i18n from "@/i18n"
import { getMessages } from "@/i18n"
import {
  absoluteUrl,
  languageAlternates,
  projectPageMetadata,
  sectionPageMetadata
} from "@/lib/sectionMeta"

describe("sectionMeta", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("builds absolute urls and language alternates", () => {
    expect(absoluteUrl("/")).toBe(SITE_URL)
    expect(absoluteUrl("/", "es")).toBe(`${SITE_URL}/es`)
    expect(absoluteUrl("/about", "es")).toBe(`${SITE_URL}/es/about`)
    expect(languageAlternates("/")).toEqual({
      en: SITE_URL,
      es: `${SITE_URL}/es`,
      "x-default": SITE_URL
    })
    expect(languageAlternates("/about").en).toBe(`${SITE_URL}/about`)
  })

  it("describes section pages, including unknown paths", () => {
    const home = sectionPageMetadata("/")
    const spanish = sectionPageMetadata("/about", "es")
    const unknown = sectionPageMetadata("/missing")
    const messages = getMessages("en")

    expect(home.title).toEqual({ absolute: messages.site.title })
    expect(home.openGraph).toMatchObject({
      title: messages.site.title,
      locale: "en_US"
    })
    expect(spanish.openGraph).toMatchObject({
      locale: "es_MX",
      title: expect.stringContaining(SITE_NAME)
    })
    expect(spanish.title).toBe(getMessages("es").sections["/about"].title)
    expect(unknown.title).toBe(messages.site.title)
    expect(unknown.description).toBe(messages.site.description)
  })

  it("describes a project page and the missing-project fallback", () => {
    const page = projectPageMetadata("Naturatours", "es")
    const english = projectPageMetadata("MiBlog")
    const missing = projectPageMetadata("Missing", "en")

    expect(page.title).toBe(getMessages("es").projects.Naturatours?.name ?? "Naturatours")
    expect(english.openGraph).toMatchObject({ locale: "en_US" })
    expect(page.openGraph).toMatchObject({
      type: "article",
      locale: "es_MX"
    })
    expect(missing).toEqual({ title: getMessages("en").project.notFound })

    const messages = structuredClone(getMessages("en"))
    delete messages.projects.MiBlog
    vi.spyOn(i18n, "getMessages").mockReturnValue(messages)
    const source = projects.find(item => item.id === "MiBlog")
    const fallback = projectPageMetadata("MiBlog", "en")
    expect(fallback.description).toBe(source?.description)
    expect(fallback.title).toBe(source?.name)
  })
})
