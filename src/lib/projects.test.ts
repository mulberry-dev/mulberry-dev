import { describe, expect, it } from "vitest"
import { ARCHIVE_LEAD_IDS, FEATURED_PROJECT_IDS } from "@/data/workspace"
import { data as projects } from "@/data/projects"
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

const project = projects[0]

describe("projects", () => {
  it("pads counts and reads year ranges", () => {
    expect(padCount(3)).toBe("03")
    expect(padCount(12)).toBe("12")
    expect(extractYear("No year here")).toBeUndefined()
    expect(extractYear("Shipped (2022)")).toBe("2022")
    expect(extractYear("Shipped (2025-2026)")).toBe("2025-2026")
    expect(extractYear("Shipped (2025–2026)")).toBe("2025–2026")
    expect(extractStartYear("No year")).toBeUndefined()
    expect(extractStartYear("Shipped (2025–2026)")).toBe(2025)
    expect(projectYear({ id: "missing", description: "Built (2019)" })).toBe("2019")
    expect(projectYear({ id: project.id, description: "Built (1999)" })).toBe(
      extractYear(project.description)
    )
  })

  it("classifies handmade work and the 2023 cutoff", () => {
    const handmade = projects.find((item) => item.id === "SaasProject")!
    const modern = projects.find((item) => item.id === "FuenteDeVidaResidencial")!
    const classic = projects.find((item) => item.id === "SsoSamlOkta")!
    const undated = { ...project, id: "undated", description: "No year" } as Project

    expect(builtWithoutAi(handmade)).toBe(true)
    expect(builtWithAi(handmade)).toBe(false)
    expect(builtWithAi(modern)).toBe(true)
    expect(builtWithoutAi(modern)).toBe(false)
    expect(builtWithoutAi(classic)).toBe(true)
    expect(builtWithAi(classic)).toBe(false)
    expect(builtWithoutAi(undated)).toBe(false)
    expect(builtWithAi(undated)).toBe(false)
  })

  it("builds slugs, tech names, and localized copies", () => {
    expect(projectSlug("SsoSamlOkta")).toBe("sso-saml-okta")
    expect(projectSlug("HTMLParser")).toBe("html-parser")
    expect(projectSlug(2020)).toBe("2020")
    expect(techNames(["React", { tech: "Node.js", icon: "/node.svg" }] as Project["tech"])).toEqual([
      "React",
      "Node.js"
    ])

    const spanish = localizeProject(project, "es")
    expect(spanish.teaser.length).toBeGreaterThan(0)
    expect(spanish.description).not.toBe("")
    expect(localizeProject({ ...project, id: "missing-copy" }, "en")).toMatchObject({
      id: "missing-copy"
    })
  })

  it("labels live, ongoing, and private work", () => {
    const live = projects.find((item) => item.id === "MulberryMarketing")!
    const ongoing = {
      ...live,
      id: "ongoing-probe",
      url: "https://example.com",
      teaser: "Ongoing migration",
      description: "Still shipping"
    } as Project
    const privateProject = projects.find((item) => item.id === "SaasProject")!

    expect(projectStatus(live)).toEqual({ id: "live", label: "Live" })
    expect(projectStatus(ongoing)).toEqual({ id: "ongoing", label: "Ongoing" })
    expect(projectStatus(privateProject)).toEqual({ id: "private", label: "Private" })
    expect(projectStatus({ ...live, id: "unknown-live", url: "https://example.com" } as Project).id).toBe(
      "live"
    )
  })

  it("detects previews and keeps the featured and archive order", () => {
    const live = projects.find((item) => typeof item.url === "string")!
    expect(hasLivePreview(live)).toBe(true)
    expect(hasLivePreview({ ...live, url: null } as Project)).toBe(false)
    expect(hasLivePreview({ ...live, preview: false } as Project)).toBe(false)

    expect(featuredProjects.map((item) => String(item.id))).toEqual([...FEATURED_PROJECT_IDS])
    expect(archiveProjects.map((item) => String(item.id)).slice(0, ARCHIVE_LEAD_IDS.length)).toEqual([
      ...ARCHIVE_LEAD_IDS
    ])
    expect(archiveProjects.some((item) => FEATURED_PROJECT_IDS.includes(item.id as never))).toBe(false)
    expect(categoryCounts.all).toBe(projects.length)
    expect(categoryCounts.web).toBeGreaterThan(0)
    expect(CATEGORY_LABEL.api).toBe("API")
  })
})
