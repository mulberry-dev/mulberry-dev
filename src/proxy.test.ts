import { describe, expect, it, vi } from "vitest"

const next = vi.hoisted(() => vi.fn())
const redirect = vi.hoisted(() => vi.fn((url: URL) => ({ redirected: url.pathname })))

vi.mock("next/server", () => ({
  NextResponse: {
    next,
    redirect
  }
}))

import { config, proxy } from "@/proxy"

describe("proxy", () => {
  it("stamps the locale header from the pathname", () => {
    next.mockImplementation((init) => init)

    const spanish = proxy({
      nextUrl: { pathname: "/es/about" },
      headers: new Headers({ "x-test": "1" })
    } as never)
    expect(spanish.request.headers.get("x-locale")).toBe("es")
    expect(spanish.request.headers.get("x-test")).toBe("1")

    const home = proxy({
      nextUrl: { pathname: "/es" },
      headers: new Headers()
    } as never)
    expect(home.request.headers.get("x-locale")).toBe("es")

    const english = proxy({
      nextUrl: { pathname: "/esfoo" },
      headers: new Headers()
    } as never)
    expect(english.request.headers.get("x-locale")).toBe("en")
    expect(config.matcher[0]).toContain("_next/static")
  })

  it("sends the Spanish admin url back to the real admin page", () => {
    const url = new URL("http://localhost:3000/es/admin/login?error=google")
    const nextUrl = Object.assign(url, { clone: () => url })
    const result = proxy({
      nextUrl,
      headers: new Headers()
    } as never)

    expect(redirect).toHaveBeenCalled()
    expect(result).toEqual({ redirected: "/admin/login" })
    expect(url.pathname).toBe("/admin/login")
    expect(url.search).toBe("?error=google")
  })
})
