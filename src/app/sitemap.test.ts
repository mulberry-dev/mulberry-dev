import { describe, expect, it } from "vitest"
import sitemap from "@/app/sitemap"
import { data as projects } from "@/data/projects"
import { sections } from "@/data/navegation"
import { SITE_URL } from "@/data/site"

describe("sitemap", () => {
  it("lists every section and project in both locales", () => {
    const entries = sitemap()
    const urls = entries.map((entry) => entry.url)

    expect(entries).toHaveLength((sections.length + projects.length) * 2)
    expect(urls).toContain(SITE_URL)
    expect(urls).toContain(`${SITE_URL}/es`)
    expect(urls).toContain(`${SITE_URL}/about`)
    expect(urls).toContain(`${SITE_URL}/es/about`)
    expect(urls).toContain(`${SITE_URL}/portfolio/${projects[0].id}`)
    expect(urls).toContain(`${SITE_URL}/es/portfolio/${projects[0].id}`)

    const home = entries.find((entry) => entry.url === SITE_URL)
    const about = entries.find((entry) => entry.url === `${SITE_URL}/about`)
    const project = entries.find((entry) => entry.url === `${SITE_URL}/portfolio/${projects[0].id}`)

    expect(home).toMatchObject({ priority: 1, changeFrequency: "monthly" })
    expect(about).toMatchObject({ priority: 0.7 })
    expect(project).toMatchObject({ priority: 0.6 })
    expect(home?.alternates?.languages?.es).toBe(`${SITE_URL}/es`)
    expect(home?.alternates?.languages?.en).toBe(SITE_URL)
  })
})
