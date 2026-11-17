import { afterEach, describe, expect, it, vi } from "vitest"
import { data as projects } from "@/data/projects"
import { projectHighlights } from "@/data/projectHighlights"
import * as i18n from "@/i18n"
import { SITE_URL } from "@/data/site"
import {
  breadcrumbJsonLd,
  organizationJsonLd,
  personJsonLd,
  projectJsonLd,
  websiteJsonLd
} from "@/lib/jsonLd"

describe("jsonLd", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("describes the person, organization, and website in both locales", () => {
    const person = personJsonLd("en")
    const organization = organizationJsonLd("es")
    const englishSite = websiteJsonLd("en")
    const spanishSite = websiteJsonLd("es")

    expect(person["@type"]).toBe("Person")
    expect(person.url).toBe(SITE_URL)
    expect(person.knowsLanguage).toEqual(["en", "es"])
    expect(organization.url).toBe(SITE_URL)
    expect(organization.hasOfferCatalog.itemListElement.length).toBeGreaterThan(0)
    expect(organization.hasOfferCatalog.itemListElement[0]?.position).toBe(1)
    expect(englishSite.inLanguage).toEqual(["en", "es"])
    expect(spanishSite.inLanguage).toEqual(["es", "en"])
    expect(spanishSite.url).toBe(`${SITE_URL}/es`)
  })

  it("builds project and breadcrumb nodes", () => {
    const relative = projectJsonLd("FuenteDeVidaResidencial", "en")
    const remote = projectJsonLd("Naturatours", "es")

    expect(relative?.image.startsWith(SITE_URL)).toBe(true)
    expect(relative?.keywords.length).toBeGreaterThan(0)
    expect(relative?.about).toContain("Nature-first brand")
    expect(remote?.image.startsWith("https://")).toBe(true)
    expect(remote?.url).toBe(`${SITE_URL}/es/portfolio/Naturatours`)
    expect(projectJsonLd("Missing", "en")).toBeNull()

    expect(
      breadcrumbJsonLd(
        [
          { name: "Home", path: "/" },
          { name: "Work", path: "/portfolio" }
        ],
        "es"
      ).itemListElement
    ).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${SITE_URL}/es`
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Work",
        item: `${SITE_URL}/es/portfolio`
      }
    ])
  })

  it("falls back to catalog highlights and string technologies", () => {
    const messages = structuredClone(i18n.getMessages("en"))
    delete messages.projects.FuenteDeVidaResidencial
    vi.spyOn(i18n, "getMessages").mockReturnValue(messages)

    const fallback = projectJsonLd("FuenteDeVidaResidencial", "en")
    expect(fallback?.name).toBe("Fuente de Vida Residencial")
    expect(fallback?.about).toEqual(
      projectHighlights.FuenteDeVidaResidencial.map(item => item.title)
    )

    const source = projects.find(item => item.id === "MiBlog")
    if (!source) {
      throw new Error("missing MiBlog")
    }
    projects.push({
      ...source,
      id: "StringTech",
      name: "String Tech",
      img: "/images/string.webp",
      tech: ["TypeScript", { tech: "Node.js", icon: "/node.svg" }] as never
    })

    try {
      const mixed = projectJsonLd("StringTech", "en")
      expect(mixed?.keywords).toEqual(["TypeScript", "Node.js"])
    } finally {
      projects.pop()
    }
  })
})
