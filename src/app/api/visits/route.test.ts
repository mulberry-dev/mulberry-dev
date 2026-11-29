import { afterEach, describe, expect, it, vi } from "vitest"
import { POST } from "@/app/api/visits/route"

const originalUrl = process.env.MULBERRY_API_URL
const originalKey = process.env.INTERNAL_API_KEY

afterEach(() => {
  if (originalUrl === undefined) delete process.env.MULBERRY_API_URL
  else process.env.MULBERRY_API_URL = originalUrl
  if (originalKey === undefined) delete process.env.INTERNAL_API_KEY
  else process.env.INTERNAL_API_KEY = originalKey
  vi.unstubAllGlobals()
})

describe("visit route", () => {
  it("stays quiet when the API is not configured", async () => {
    delete process.env.MULBERRY_API_URL
    delete process.env.INTERNAL_API_KEY
    const response = await POST(
      new Request("http://localhost:3000/api/visits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: "/" })
      })
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true, stored: false })
  })

  it("forwards the visitor without exposing the internal key to the browser", async () => {
    process.env.MULBERRY_API_URL = "http://api.test"
    process.env.INTERNAL_API_KEY = "local-dev-internal-key"
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true, created: true }), { status: 201 })
    )
    vi.stubGlobal("fetch", fetchMock)

    const response = await POST(
      new Request("http://localhost:3000/api/visits", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "TestBrowser",
          "x-forwarded-for": "203.0.113.9"
        },
        body: JSON.stringify({ path: "/contact", locale: "en" })
      })
    )

    expect(response.status).toBe(201)
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    const headers = init.headers as Record<string, string>
    expect(headers["x-internal-key"]).toBe("local-dev-internal-key")
    expect(headers["x-visitor-ip"]).toBe("203.0.113.9")
    expect(headers["x-visitor-user-agent"]).toBe("TestBrowser")
  })
})
