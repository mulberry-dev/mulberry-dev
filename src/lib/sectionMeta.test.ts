import { afterEach, describe, expect, it } from "vitest"
import { data as projects } from "@/data/projects"
import { AUTHOR_NAME, SITE_NAME, SITE_OG_IMAGE, SITE_URL } from "@/data/site"
import { getMessages } from "@/i18n"
import {
  absoluteUrl,
  languageAlternates,
  projectPageMetadata,
  sectionPageMetadata
} from "@/lib/sectionMeta"

describe("sectionMeta", () => {
  afterEach(() => {
    const index = projects.findIndex((item) => item.id === "NoCopyProbe")
    if (index >= 0) {
      projects.splice(index, 1)
    }
  })

  it("builds language alternates and absolute urls", () => {
    expect(languageAlternates("/")).toEqual({
      en: SITE_URL,
      es: `${SITE_URL}/es`,
      "x-default": SITE_URL
    })
    expect(languageAlternates("/about")).toEqual({
      en: `${SITE_URL}/about`,
      es: `${SITE_URL}/es/about`,
      "x-default": `${SITE_URL}/about`
    })
    expect(absoluteUrl("/")).toBe(SITE_URL)
    expect(absoluteUrl("/about")).toBe(`${SITE_URL}/about`)
    expect(absoluteUrl("/", "es")).toBe(`${SITE_URL}/es`)
    expect(absoluteUrl("/about", "es")).toBe(`${SITE_URL}/es/about`)
  })

  it("builds home and section metadata in both locales", () => {
    const home = sectionPageMetadata("/")
    const about = sectionPageMetadata("/about", "es")
    const unknown = sectionPageMetadata("/missing")
    const messages = getMessages("es")

    expect(home.title).toEqual({ absolute: getMessages("en").site.title })
    expect(home.openGraph).toMatchObject({
      title: getMessages("en").site.title,
      locale: "en_US",
      images: [SITE_OG_IMAGE]
    })
    expect(about.title).toBe(messages.sections["/about"].title)
    expect(about.description).toBe(messages.sections["/about"].description)
    expect(about.openGraph).toMatchObject({
      title: `${messages.sections["/about"].title} | ${SITE_NAME}`,
      locale: "es_MX",
      url: `${SITE_URL}/es/about`
    })
    expect(about.twitter).toMatchObject({
      card: "summary_large_image",
      images: [SITE_OG_IMAGE.url]
    })
    expect(unknown.title).toBe(getMessages().site.title)
    expect(unknown.description).toBe(getMessages().site.description)
    expect(about.authors).toEqual([{ name: AUTHOR_NAME, url: SITE_URL }])
  })

  it("builds project metadata and falls back when copy or the project is missing", () => {
    const known = projectPageMetadata("SaasProject", "es")
    const unnamed = projectPageMetadata("FuenteDeVidaResidencial")
    const missing = projectPageMetadata("missing-project", "es")

    expect(known.title).toBe(getMessages("es").projects.SaasProject.name)
    expect(known.openGraph).toMatchObject({
      locale: "es_MX",
      type: "article"
    })
    expect(unnamed.title).toBe("Fuente de Vida Residencial")
    expect(unnamed.description).toBe(getMessages().projects.FuenteDeVidaResidencial.description)
    expect(missing).toEqual({ title: getMessages("es").project.notFound })

    projects.push({
      id: "NoCopyProbe",
      name: "From Data",
      category: "web",
      teaser: "Probe",
      description: "Probe description from data",
      img: "/probe.png",
      tech: [],
      url: null,
      thumbnail: "/probe.png",
      github: null
    })

    const probe = projectPageMetadata("NoCopyProbe")
    expect(probe.title).toBe("From Data")
    expect(probe.description).toBe("Probe description from data")
    expect(probe.openGraph).toMatchObject({
      title: `From Data | ${SITE_NAME}`,
      images: [{ url: "/probe.png" }]
    })
  })
})
