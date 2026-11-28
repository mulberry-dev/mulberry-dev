// @vitest-environment node

import { describe, expect, it } from "vitest"
import { syncHomeNavWaitClass } from "@/lib/siteSession"

describe("syncHomeNavWaitClass without a document", () => {
  it("returns before touching the DOM", () => {
    expect(typeof document).toBe("undefined")
    expect(() => syncHomeNavWaitClass(true)).not.toThrow()
  })
})
