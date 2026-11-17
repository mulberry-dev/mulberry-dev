import { afterEach, describe, expect, it } from "vitest"
import { data as projects } from "@/data/projects"
import { SITE_NAME, SITE_URL } from "@/data/site"
import { getMessages } from "@/i18n"
import {
  breadcrumbJsonLd,
  organizationJsonLd,
  personJsonLd,
  projectJsonLd,
  websiteJsonLd
} from "@/lib/jsonLd"

describe("jsonLd", () => {
  afterEach(() => {
    const index = projects.findIndex((item) => item.id === "JsonProbe")
    if (index >= 0) {
      projects.splice(index, 1)
    }
  })

  it("describes the person, organization, and website in both locales", () => {
    const person = personJsonLd("es")
    const organization = organizationJsonLd("en")
    const website = websiteJsonLd("es")

    expect(person["@type"]).toBe("Person")
    expect(person.url).toBe(`${SITE_URL}/es`)
    expect(person.jobTitle).toBe(getMessages("es").jsonLd.jobTitle)
    expect(organization["@type"]).toBe("Organization")
    expect(organization.name).toBe(SITE_NAME)
    expect(organization.hasOfferCatalog.itemListElement).toHaveLength(
      getMessages("en").jsonLd.services.length
    )
    expect(website.inLanguage).toEqual(["es", "en"])
    expect(websiteJsonLd("en").inLanguage).toEqual(["en", "es"])
    expect(website.url).toBe(`${SITE_URL}/es`)
  })

  it("describes a project, a remote image, and a missing id", () => {
    const local = projectJsonLd("FuenteDeVidaResidencial", "en")
    const remote = projectJsonLd("Naturatours", "es")

    expect(local).toMatchObject({
      "@type": "CreativeWork",
      name: getMessages().projects.FuenteDeVidaResidencial.teaser
        ? getMessages().projects.FuenteDeVidaResidencial.name ?? "Fuente de Vida Residencial"
        : "Fuente de Vida Residencial",
      image: `${SITE_URL}/images/Webp/fuente-de-vida.webp`,
      inLanguage: "en"
    })
    expect(local?.about.length).toBeGreaterThan(0)
    expect(remote?.image).toMatch(/^https?:\/\//)
    expect(remote?.keywords.every((item) => typeof item === "string")).toBe(true)
    expect(projectJsonLd("missing", "en")).toBeNull()

    projects.push({
      id: "JsonProbe",
      name: "Probe",
      category: "api",
      teaser: "Probe",
      description: "Probe description",
      img: "https://cdn.example/probe.png",
      tech: ["React", { tech: "Node.js", icon: "/node.svg" }],
      url: null,
      thumbnail: "https://cdn.example/probe.png",
      github: null
    })

    const probe = projectJsonLd("JsonProbe", "en")
    expect(probe).toMatchObject({
      name: "Probe",
      description: "Probe description",
      image: "https://cdn.example/probe.png",
      keywords: ["React", "Node.js"],
      about: []
    })
  })

  it("builds a breadcrumb list", () => {
    const crumbs = breadcrumbJsonLd(
      [
        { name: "Home", path: "/" },
        { name: "Work", path: "/portfolio" }
      ],
      "es"
    )

    expect(crumbs.itemListElement).toEqual([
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
})
