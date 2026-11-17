import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const pathname = vi.hoisted(() => ({ value: "/" }))

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value
}))

import { useI18n } from "@/i18n/useI18n"

describe("useI18n", () => {
  beforeEach(() => {
    pathname.value = "/"
  })

  it("reads the English home page", () => {
    const { result } = renderHook(() => useI18n())

    expect(result.current.locale).toBe("en")
    expect(result.current.pathname).toBe("/")
    expect(result.current.sectionPath).toBe("/")
    expect(result.current.href("/about")).toBe("/about")
    expect(result.current.navLabel("/contact")).toBe(result.current.messages.nav.contact)
    expect(result.current.t).toBe(result.current.messages)
  })

  it("prefixes links on the Spanish tree", () => {
    pathname.value = "/es/portfolio/SaasProject"
    const { result } = renderHook(() => useI18n())

    expect(result.current.locale).toBe("es")
    expect(result.current.sectionPath).toBe("/portfolio/SaasProject")
    expect(result.current.href("/contact")).toBe("/es/contact")
    expect(result.current.navLabel("/")).toBe(result.current.messages.nav.home)
  })
})
