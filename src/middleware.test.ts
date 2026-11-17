import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"
import { config, middleware } from "@/middleware"

const localeOf = (pathname: string) => {
  const response = middleware(new NextRequest(`https://mulberry-dev.com${pathname}`))
  return (
    response.headers.get("x-middleware-request-x-locale") ??
    response.headers.get("x-locale")
  )
}

describe("middleware", () => {
  it("sets the locale header from the pathname", () => {
    expect(localeOf("/")).toBe("en")
    expect(localeOf("/about")).toBe("en")
    expect(localeOf("/es")).toBe("es")
    expect(localeOf("/es/contact")).toBe("es")
    expect(localeOf("/espanol")).toBe("en")
  })

  it("skips static assets in the matcher", () => {
    expect(config.matcher[0]).toContain("_next/static")
    expect(config.matcher[0]).toContain("favicon.ico")
  })
})
