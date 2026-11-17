import { afterEach, describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/preview-status/route"

const TARGET = "https://fuente-de-vida-residencial.vercel.app/"
const NORMALIZED = "https://fuente-de-vida-residencial.vercel.app"

const requestFor = (url: string | null, origin?: string) => {
  const params = new URLSearchParams()
  if (url !== null) {
    params.set("url", url)
  }
  if (origin) {
    params.set("origin", origin)
  }
  return new Request(
    `https://mulberry-dev.com/api/preview-status?${params.toString()}`
  )
}

const reply = (
  status: number,
  headers: Record<string, string> = {},
  finalUrl = NORMALIZED
) => {
  const response = new Response(status === 204 ? null : "ok", { status, headers })
  Object.defineProperty(response, "url", { value: finalUrl })
  return response
}

describe("preview status route", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("rejects urls that are not a known live preview", async () => {
    expect((await GET(requestFor(null))).status).toBe(400)
    expect((await GET(requestFor("https://evil.example"))).status).toBe(400)
    await expect(GET(requestFor("https://evil.example")).then(res => res.json())).resolves.toEqual({
      live: false
    })
  })

  it("reports a live, embeddable page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        reply(200, { "x-vercel-error": "DEPLOYMENT_PAUSED" })
      )
    )

    const response = await GET(requestFor(TARGET, "https://mulberry-dev.com"))
    await expect(response.json()).resolves.toEqual({
      live: true,
      paused: true,
      embeddable: true
    })
    expect(response.headers.get("Cache-Control")).toBe("no-store")
  })

  it("retries when HEAD is not allowed", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(405))
      .mockResolvedValueOnce(reply(200))
      .mockResolvedValueOnce(reply(501))
      .mockResolvedValueOnce(reply(204))
    vi.stubGlobal("fetch", fetchMock)

    await expect(GET(requestFor(TARGET)).then(res => res.json())).resolves.toMatchObject({
      live: true
    })
    await expect(GET(requestFor(TARGET)).then(res => res.json())).resolves.toMatchObject({
      live: true
    })

    const methods = fetchMock.mock.calls.map(call => call[1]?.method)
    expect(methods).toEqual(["HEAD", "GET", "HEAD", "GET"])
  })

  it("marks a down site as offline and an aborted probe as uncertain", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(404)))
    await expect(GET(requestFor(TARGET)).then(res => res.json())).resolves.toMatchObject({
      live: false,
      paused: false,
      embeddable: false
    })

    vi.useFakeTimers()
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("aborted"))
          })
        })
      })
    )

    const pending = GET(requestFor(NORMALIZED))
    await vi.advanceTimersByTimeAsync(4000)
    await expect(pending.then(res => res.json())).resolves.toEqual({
      live: false,
      uncertain: true
    })
  })

  it("uses the target url when the probe response has none", async () => {
    const response = new Response("ok", { status: 200 })
    Object.defineProperty(response, "url", { value: "" })
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response))

    await expect(GET(requestFor(TARGET)).then(res => res.json())).resolves.toMatchObject({
      live: true,
      embeddable: true
    })
  })

  it("honors frame-ancestors and X-Frame-Options", async () => {
    const cases: Array<{
      headers: Record<string, string>
      origin?: string
      embeddable: boolean
    }> = [
      { headers: { "x-frame-options": "DENY" }, embeddable: false },
      { headers: { "x-frame-options": "SAMEORIGIN" }, embeddable: false },
      {
        headers: { "x-frame-options": "SAMEORIGIN" },
        origin: NORMALIZED,
        embeddable: true
      },
      { headers: { "x-frame-options": "ALLOWALL" }, embeddable: true },
      {
        headers: { "content-security-policy": "frame-ancestors 'self'" },
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors 'self'" },
        origin: NORMALIZED,
        embeddable: true
      },
      { headers: { "content-security-policy": "frame-ancestors *" }, embeddable: true },
      {
        headers: { "content-security-policy": "frame-ancestors https:" },
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors http:" },
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors ftp:" },
        embeddable: false
      },
      {
        headers: {
          "content-security-policy": "frame-ancestors https://*.vercel.app"
        },
        origin: "https://demo.vercel.app",
        embeddable: true
      },
      {
        headers: {
          "content-security-policy": "frame-ancestors https://*.vercel.app"
        },
        origin: "https://mulberry-dev.com",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors ftp://files.example" },
        embeddable: false
      },
      {
        headers: {
          "content-security-policy": "frame-ancestors https://evil.example"
        },
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://*:*" },
        embeddable: true
      },
      {
        headers: {
          "content-security-policy": "frame-ancestors https://mulberry-dev.com:443"
        },
        origin: "https://mulberry-dev.com",
        embeddable: true
      },
      {
        headers: {
          "content-security-policy": "frame-ancestors https://mulberry-dev.com:8443"
        },
        origin: "https://mulberry-dev.com",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors not a source" },
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors" },
        embeddable: false
      },
      {
        headers: {
          "content-security-policy":
            "frame-ancestors 'none', frame-ancestors *"
        },
        embeddable: false
      },
      {
        headers: {
          "content-security-policy": "default-src 'self'; frame-ancestors *"
        },
        embeddable: true
      }
    ]

    for (const item of cases) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200, item.headers)))
      const body = await GET(requestFor(TARGET, item.origin)).then(res => res.json())
      expect(body.embeddable, JSON.stringify(item)).toBe(item.embeddable)
    }
  })

  it("ignores an origin that is not http(s)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200)))
    const body = await GET(requestFor(TARGET, "notaurl")).then(res => res.json())
    expect(body.embeddable).toBe(true)

    const ftp = await GET(requestFor(TARGET, "ftp://files.example")).then(res =>
      res.json()
    )
    expect(ftp.embeddable).toBe(true)
  })
})
