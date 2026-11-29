import { describe, expect, it } from "vitest"
import robots from "@/app/robots"
import { SITE_URL } from "@/data/site"

describe("robots", () => {
  it("allows the site and points at the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/backend"] },
      sitemap: `${SITE_URL}/sitemap.xml`,
      host: SITE_URL
    })
  })
})
