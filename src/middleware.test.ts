import { describe, expect, it, vi } from "vitest"

const next = vi.hoisted(() => vi.fn())

vi.mock("next/server", () => ({
  NextResponse: {
    next
  }
}))

import { config, middleware } from "@/middleware"

describe("middleware", () => {
  it("stamps the locale header from the pathname", () => {
    next.mockImplementation((init) => init)

    const spanish = middleware({
      nextUrl: { pathname: "/es/about" },
      headers: new Headers({ "x-test": "1" })
    } as never)
    expect(spanish.request.headers.get("x-locale")).toBe("es")
    expect(spanish.request.headers.get("x-test")).toBe("1")

    const home = middleware({
      nextUrl: { pathname: "/es" },
      headers: new Headers()
    } as never)
    expect(home.request.headers.get("x-locale")).toBe("es")

    const english = middleware({
      nextUrl: { pathname: "/esfoo" },
      headers: new Headers()
    } as never)
    expect(english.request.headers.get("x-locale")).toBe("en")
    expect(config.matcher[0]).toContain("_next/static")
  })
})
