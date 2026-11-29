import { beforeEach, describe, expect, it, vi } from "vitest"

const processContactSubmission = vi.hoisted(() => vi.fn())
const getClientKey = vi.hoisted(() => vi.fn(() => "203.0.113.4"))

vi.mock("@/lib/contact/processContact", () => ({
  processContactSubmission,
  getClientKey
}))

import { GET, OPTIONS, POST, dynamic } from "@/app/api/contact/route"

describe("contact route", () => {
  beforeEach(() => {
    processContactSubmission.mockReset()
    getClientKey.mockClear()
  })

  it("rejects malformed JSON and unexpected failures", async () => {
    const invalid = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: "{",
        headers: { "content-type": "application/json" }
      })
    )
    expect(invalid.status).toBe(400)
    await expect(invalid.json()).resolves.toEqual({ ok: false, error: "invalid_json" })

    processContactSubmission.mockRejectedValueOnce(new Error("boom"))
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const failed = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: "{}",
        headers: { "content-type": "application/json" }
      })
    )
    expect(failed.status).toBe(500)
    await expect(failed.json()).resolves.toEqual({ ok: false, error: "submit_failed" })
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it("forwards the processor result and the client key", async () => {
    processContactSubmission.mockResolvedValueOnce({
      status: 429,
      body: { ok: false, error: "rate_limited" },
      headers: { "Retry-After": "12" }
    })

    const response = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: JSON.stringify({ name: "Ada" }),
        headers: { "content-type": "application/json" }
      })
    )

    expect(getClientKey).toHaveBeenCalled()
    expect(processContactSubmission).toHaveBeenCalledWith(
      { name: "Ada" },
      { clientKey: "203.0.113.4", userAgent: "" }
    )
    expect(response.status).toBe(429)
    expect(response.headers.get("Retry-After")).toBe("12")
    expect(response.headers.get("Cache-Control")).toBe("no-store")

    processContactSubmission.mockResolvedValueOnce({
      status: 200,
      body: { ok: true }
    })
    const ok = await POST(
      new Request("https://mulberry-dev.com/api/contact", {
        method: "POST",
        body: JSON.stringify({ ok: true }),
        headers: { "content-type": "application/json" }
      })
    )
    expect(ok.status).toBe(200)
  })

  it("answers the other verbs", async () => {
    expect(dynamic).toBe("force-dynamic")
    expect((await OPTIONS()).status).toBe(204)
    const get = await GET()
    expect(get.status).toBe(405)
    await expect(get.json()).resolves.toEqual({ ok: false, error: "method_not_allowed" })
  })
})
