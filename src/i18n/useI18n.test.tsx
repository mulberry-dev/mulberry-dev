import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const pathState = vi.hoisted(() => ({ pathname: "/about" }))

vi.mock("next/navigation", () => ({
  usePathname: () => pathState.pathname
}))

import { useI18n } from "@/i18n/useI18n"
import { getMessages } from "@/i18n"

describe("useI18n", () => {
  it("localizes the current section", () => {
    pathState.pathname = "/about"
    const english = renderHook(() => useI18n())
    expect(english.result.current.locale).toBe("en")
    expect(english.result.current.sectionPath).toBe("/about")
    expect(english.result.current.href("/contact")).toBe("/contact")
    expect(english.result.current.navLabel("/contact")).toBe(getMessages("en").nav.contact)
    expect(english.result.current.t).toBe(english.result.current.messages)

    pathState.pathname = "/es/portfolio/demo"
    const spanish = renderHook(() => useI18n())
    expect(spanish.result.current.locale).toBe("es")
    expect(spanish.result.current.sectionPath).toBe("/portfolio/demo")
    expect(spanish.result.current.href("/")).toBe("/es")
    expect(spanish.result.current.pathname).toBe("/es/portfolio/demo")
  })
})
