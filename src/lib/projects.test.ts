import { describe, expect, it } from "vitest"
import { data as projects } from "@/data/projects"
import { ARCHIVE_LEAD_IDS, FEATURED_PROJECT_IDS } from "@/data/workspace"
import {
  CATEGORY_LABEL,
  archiveProjects,
  builtWithAi,
  builtWithoutAi,
  categoryCounts,
  extractStartYear,
  extractYear,
  featuredProjects,
  hasLivePreview,
  localizeProject,
  padCount,
  projectSlug,
  projectStatus,
  projectYear,
  techNames,
  type Project
} from "@/lib/projects"

const byId = (id: string) => {
  const project = projects.find(item => String(item.id) === id)
  if (!project) {
    throw new Error(`missing project ${id}`)
  }
  return project
}

describe("project helpers", () => {
  it("pads counts and reads years", () => {
    expect(padCount(3)).toBe("03")
    expect(padCount(12)).toBe("12")
    expect(extractYear("Done. (2024)")).toBe("2024")
    expect(extractYear("Range (2025–2026)")).toBe("2025–2026")
    expect(extractYear("Range (2021-2022)")).toBe("2021-2022")
    expect(extractYear("No year")).toBeUndefined()
    expect(extractStartYear("Range (2025–2026)")).toBe(2025)
    expect(extractStartYear("No year")).toBeUndefined()
    expect(projectYear(byId("SaasProject"))).toBe("2025–2026")

    const ghost = {
      id: "Ghost",
      description: "Custom copy (2019)"
    } as Pick<Project, "id" | "description">
    expect(projectYear(ghost)).toBe("2019")
  })

  it("classifies handmade, pre-AI, and AI-assisted work", () => {
    expect(builtWithoutAi(byId("ThisIsSantiOriginal"))).toBe(true)
    expect(builtWithAi(byId("ThisIsSantiOriginal"))).toBe(false)
    expect(builtWithoutAi(byId("TecnoShop"))).toBe(true)
    expect(builtWithAi(byId("FuenteDeVidaResidencial"))).toBe(true)
    expect(builtWithoutAi(byId("ElectronicBilling"))).toBe(true)
    expect(builtWithAi(byId("ElectronicBilling"))).toBe(false)

    const undated = {
      ...byId("MiBlog"),
      id: "Undated",
      description: "No year here"
    } as Project
    expect(builtWithoutAi(undated)).toBe(false)
    expect(builtWithAi(undated)).toBe(false)
  })

  it("builds slugs and tech names", () => {
    expect(projectSlug("SaasProject")).toBe("saas-project")
    expect(projectSlug("eCommerceJs")).toBe("e-commerce-js")
    expect(projectSlug("HTMLParser")).toBe("html-parser")
    expect(projectSlug(5)).toBe("5")
    expect(techNames(byId("MiBlog").tech)).toContain("Next.js")
    expect(techNames(["TypeScript", { tech: "Node.js", icon: "" }] as Project["tech"])).toEqual([
      "TypeScript",
      "Node.js"
    ])
  })

  it("localizes copy and reports status", () => {
    const source = byId("FuenteDeVidaResidencial")
    expect(localizeProject(source, "en").teaser).toBe(source.teaser)
    expect(localizeProject(source, "es").description).not.toBe(source.description)

    const unknown = { ...source, id: "MissingCopy" } as Project
    expect(localizeProject(unknown, "es")).toBe(unknown)

    expect(projectStatus(byId("SaasProject"))).toEqual({
      id: "private",
      label: "Private"
    })
    expect(projectStatus(byId("FuenteDeVidaResidencial"))).toEqual({
      id: "live",
      label: "Live"
    })

    const ongoing = {
      ...byId("FuenteDeVidaResidencial"),
      id: "OngoingOnly",
      teaser: "Ongoing refresh",
      description: "Still shipping."
    } as Project
    expect(projectStatus(ongoing)).toEqual({ id: "ongoing", label: "Ongoing" })
  })

  it("detects a live preview", () => {
    expect(hasLivePreview(byId("TreeHug"))).toBe(true)
    expect(hasLivePreview(byId("Pokedex"))).toBe(false)

    const hidden = { ...byId("TreeHug"), preview: false } as Project
    expect(hasLivePreview(hidden)).toBe(false)
  })

  it("splits featured work from the archive and counts categories", () => {
    expect(featuredProjects.map(project => String(project.id))).toEqual([
      ...FEATURED_PROJECT_IDS
    ])

    const archiveIds = archiveProjects.map(project => String(project.id))
    expect(archiveIds.slice(0, ARCHIVE_LEAD_IDS.length)).toEqual([
      ...ARCHIVE_LEAD_IDS
    ])
    expect(archiveIds.some(id => FEATURED_PROJECT_IDS.includes(id as never))).toBe(
      false
    )
    expect(categoryCounts.all).toBe(projects.length)
    expect(categoryCounts.web).toBeGreaterThan(0)
    expect(CATEGORY_LABEL.ecommerce).toBe("eCommerce")
  })
})
