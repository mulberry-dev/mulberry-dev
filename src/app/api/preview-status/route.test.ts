import { afterEach, describe, expect, it, vi } from "vitest"
import { data as projects } from "@/data/projects"
import { hasLivePreview } from "@/lib/projects"
import { GET, dynamic } from "@/app/api/preview-status/route"

const liveUrl = projects.find(hasLivePreview)!.url.replace(/\/+$/, "")

const request = (url?: string | null, origin?: string) => {
  const params = new URLSearchParams()
  if (url) {
    params.set("url", url)
  }
  if (origin) {
    params.set("origin", origin)
  }
  return new Request(`https://mulberry-dev.com/api/preview-status?${params}`)
}

const headThen = (head: Response | Promise<Response>, get?: Response) => {
  vi.stubGlobal(
    "fetch",
    vi.fn((_: string, init?: RequestInit) => {
      if (init?.method === "HEAD") {
        return Promise.resolve(head)
      }
      return Promise.resolve(get ?? new Response("ok", { status: 200 }))
    })
  )
}

describe("preview status", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("rejects unknown targets", async () => {
    expect(dynamic).toBe("force-dynamic")
    expect((await GET(request())).status).toBe(400)
    expect((await GET(request("https://evil.example"))).status).toBe(400)
    expect((await GET(request(`${liveUrl}/`))).status).not.toBe(400)
  })

  it("probes with HEAD and falls back when HEAD is not allowed", async () => {
    headThen(new Response(null, { status: 200, headers: { "x-vercel-error": "DEPLOYMENT_PAUSED" } }))
    const live = await GET(request(liveUrl, "https://parent.example"))
    await expect(live.json()).resolves.toMatchObject({
      live: true,
      paused: true,
      embeddable: true
    })
    expect(live.headers.get("Cache-Control")).toBe("no-store")

    headThen(new Response(null, { status: 405 }), new Response("ok", { status: 200 }))
    await expect(GET(request(liveUrl)).then((response) => response.json())).resolves.toMatchObject({
      live: true
    })

    headThen(new Response(null, { status: 501 }), new Response(null, { status: 404 }))
    await expect(GET(request(liveUrl)).then((response) => response.json())).resolves.toMatchObject({
      live: false,
      embeddable: false
    })
  })

  it("reports an uncertain result when the probe fails or times out", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")))
    await expect(GET(request(liveUrl)).then((response) => response.json())).resolves.toEqual({
      live: false,
      uncertain: true
    })

    vi.useFakeTimers()
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"))
          })
        })
      )
    )
    const pending = GET(request(liveUrl))
    await vi.advanceTimersByTimeAsync(4000)
    await expect((await pending).json()).resolves.toEqual({ live: false, uncertain: true })
  })

  it("honors frame ancestors and X-Frame-Options", async () => {
    const cases: Array<{ headers: HeadersInit; origin?: string; embeddable: boolean; finalUrl?: string }> = [
      { headers: { "content-security-policy": "frame-ancestors 'self'" }, origin: liveUrl, embeddable: true },
      {
        headers: { "content-security-policy": "frame-ancestors 'self'" },
        origin: "https://parent.example",
        embeddable: false
      },
      { headers: { "content-security-policy": "frame-ancestors *" }, embeddable: true },
      {
        headers: { "content-security-policy": "frame-ancestors https:" },
        origin: "https://parent.example",
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors https:" },
        origin: "http://parent.example",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors http:" },
        origin: "https://parent.example",
        embeddable: true
      },
      { headers: { "content-security-policy": "frame-ancestors !!!" }, embeddable: false },
      {
        headers: { "content-security-policy": "frame-ancestors https://*.vercel.app" },
        origin: "https://demo.vercel.app",
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://*.vercel.app" },
        origin: "https://example.com",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://evil.example" },
        origin: "https://parent.example",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://parent.example" },
        origin: "http://parent.example",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors *.vercel.app" },
        origin: "https://demo.vercel.app",
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://mulberry-dev.com:*" },
        origin: "https://mulberry-dev.com:444",
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://mulberry-dev.com:443" },
        origin: "https://mulberry-dev.com",
        embeddable: true
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://mulberry-dev.com:444" },
        origin: "https://mulberry-dev.com",
        embeddable: false
      },
      {
        headers: { "content-security-policy": "frame-ancestors https://*" },
        origin: "https://parent.example",
        embeddable: true
      },
      { headers: { "content-security-policy": "frame-ancestors" }, embeddable: false },
      {
        headers: {
          "content-security-policy": "frame-ancestors *, frame-ancestors 'none'"
        },
        embeddable: false
      },
      {
        headers: { "content-security-policy": "default-src 'self', frame-ancestors *" },
        embeddable: true
      },
      { headers: { "x-frame-options": "DENY" }, embeddable: false },
      { headers: { "x-frame-options": "SAMEORIGIN" }, origin: liveUrl, embeddable: true },
      { headers: { "x-frame-options": "SAMEORIGIN" }, origin: "https://parent.example", embeddable: false },
      { headers: { "x-frame-options": "ALLOWALL" }, embeddable: true },
      { headers: {}, embeddable: true, origin: "not a url" },
      { headers: {}, embeddable: true, origin: "ftp://files.example" }
    ]

    for (const item of cases) {
      const response = new Response("ok", { status: 200, headers: item.headers })
      if (item.finalUrl) {
        Object.defineProperty(response, "url", { value: item.finalUrl })
      }
      headThen(response)
      const body = await GET(request(liveUrl, item.origin)).then((result) => result.json())
      expect(body.embeddable, JSON.stringify(item)).toBe(item.embeddable)
    }
  })

  it("uses the redirected url when the probe follows a redirect", async () => {
    const response = new Response("ok", {
      status: 200,
      headers: { "content-security-policy": "frame-ancestors 'self'" }
    })
    Object.defineProperty(response, "url", { value: "https://landed.example/app" })
    headThen(response)

    const denied = await GET(request(liveUrl, liveUrl)).then((result) => result.json())
    expect(denied.embeddable).toBe(false)

    const responseMatch = new Response("ok", {
      status: 200,
      headers: { "content-security-policy": "frame-ancestors 'self'" }
    })
    Object.defineProperty(responseMatch, "url", { value: `${liveUrl}/landed` })
    headThen(responseMatch)
    const allowed = await GET(request(liveUrl, liveUrl)).then((result) => result.json())
    expect(allowed.embeddable).toBe(true)
  })
})
