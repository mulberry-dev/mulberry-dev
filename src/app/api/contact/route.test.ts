import { beforeEach, describe, expect, it, vi } from "vitest"

const processContactSubmission = vi.hoisted(() => vi.fn())
const getClientKey = vi.hoisted(() => vi.fn(() => "203.0.113.5"))

vi.mock("@/lib/contact/processContact", () => ({
  processContactSubmission,
  getClientKey
}))

import { GET, OPTIONS, POST } from "@/app/api/contact/route"

describe("contact route", () => {
  beforeEach(() => {
    processContactSubmission.mockReset()
    getClientKey.mockClear()
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("rejects a body that is not JSON", async () => {
    const response = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: "not-json",
        headers: { "Content-Type": "application/json" }
      })
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "invalid_json"
    })
    expect(response.headers.get("Cache-Control")).toBe("no-store")
  })

  it("returns the submission result and extra headers", async () => {
    processContactSubmission.mockResolvedValue({
      status: 429,
      body: { ok: false, error: "rate_limited" },
      headers: { "Retry-After": "30" }
    })

    const request = new Request("https://mulberry-dev.com/api/contact", {
      method: "POST",
      body: JSON.stringify({ name: "Ada" })
    })
    const response = await POST(request)

    expect(getClientKey).toHaveBeenCalledWith(request)
    expect(processContactSubmission).toHaveBeenCalledWith(
      { name: "Ada" },
      { clientKey: "203.0.113.5" }
    )
    expect(response.status).toBe(429)
    expect(response.headers.get("Retry-After")).toBe("30")
    expect(response.headers.get("Cache-Control")).toBe("no-store")
  })

  it("returns a successful body when there are no extra headers", async () => {
    processContactSubmission.mockResolvedValue({
      status: 200,
      body: { ok: true, confirmationSent: true }
    })

    const response = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: "{}"
      })
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      confirmationSent: true
    })
  })

  it("hides unexpected failures", async () => {
    processContactSubmission.mockRejectedValue(new Error("boom"))
    const response = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: "{}"
      })
    )

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "submit_failed"
    })
    expect(console.error).toHaveBeenCalled()
  })

  it("answers OPTIONS and GET", async () => {
    const options = await OPTIONS()
    expect(options.status).toBe(204)
    expect(options.headers.get("Cache-Control")).toBe("no-store")

    const get = await GET()
    expect(get.status).toBe(405)
    await expect(get.json()).resolves.toEqual({
      ok: false,
      error: "method_not_allowed"
    })
  })
})
