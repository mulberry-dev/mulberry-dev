import { describe, expect, it } from "vitest"
import sitemap from "@/app/sitemap"
import { sections } from "@/data/navegation"
import { data as projects } from "@/data/projects"
import { SITE_URL } from "@/data/site"

describe("sitemap", () => {
  it("lists every section and project in both locales", () => {
    const entries = sitemap()
    const urls = entries.map(entry => entry.url)

    expect(entries).toHaveLength((sections.length + projects.length) * 2)
    expect(urls).toContain(SITE_URL)
    expect(urls).toContain(`${SITE_URL}/es`)
    expect(urls).toContain(`${SITE_URL}/portfolio/${projects[0]?.id}`)
    expect(urls).toContain(`${SITE_URL}/es/portfolio/${projects[0]?.id}`)
    expect(entries[0]?.changeFrequency).toBe("monthly")
    expect(entries[0]?.lastModified).toBeInstanceOf(Date)
    expect(entries[0]?.priority).toBe(1)
    expect(entries.find(entry => entry.url === `${SITE_URL}/about`)?.priority).toBe(0.7)
    expect(entries[0]?.alternates?.languages?.es).toBe(`${SITE_URL}/es`)
  })
})
