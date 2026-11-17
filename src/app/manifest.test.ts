import { describe, expect, it } from "vitest"
import manifest from "@/app/manifest"
import { SITE_DESCRIPTION, SITE_NAME } from "@/data/site"

describe("manifest", () => {
  it("describes the installed app", () => {
    expect(manifest()).toMatchObject({
      name: `Santiago Morera — ${SITE_NAME}`,
      short_name: SITE_NAME,
      description: SITE_DESCRIPTION,
      start_url: "/",
      display: "standalone",
      lang: "en",
      icons: [
        { src: "/icon.png", sizes: "192x192", type: "image/png" },
        { src: "/apple-icon.png", sizes: "180x180", type: "image/png" }
      ]
    })
  })
})
