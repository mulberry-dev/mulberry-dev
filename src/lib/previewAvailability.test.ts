import { createElement } from "react"
import { render, renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  fetchPreviewAvailability,
  usePreviewAvailability
} from "@/lib/previewAvailability"

describe("preview availability", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("classifies live, unknown, offline, and failed probes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ live: true, embeddable: true }))
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ uncertain: true, embeddable: true }))
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ live: false })))
      .mockRejectedValueOnce(new Error("offline"))
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchPreviewAvailability("https://example.com")).resolves.toEqual({
      status: "live",
      embeddable: true
    })
    await expect(fetchPreviewAvailability("https://example.com")).resolves.toEqual({
      status: "unknown",
      embeddable: false
    })
    await expect(fetchPreviewAvailability("https://example.com")).resolves.toEqual({
      status: "offline",
      embeddable: false
    })
    await expect(fetchPreviewAvailability("https://example.com")).resolves.toEqual({
      status: "unknown",
      embeddable: false
    })

    const url = String(fetchMock.mock.calls[0]?.[0])
    expect(url).toContain("/api/preview-status?")
    expect(url).toContain(encodeURIComponent("https://example.com"))
    expect(url).toContain("origin=")
  })

  it("stays offline when there is no url", async () => {
    const { result } = renderHook(() => usePreviewAvailability(null))
    expect(result.current.status).toBe("offline")
    expect(result.current.embeddable).toBe(false)
    await expect(result.current.resolve()).resolves.toBe("offline")
  })

  it("resolves a live preview and ignores a cancelled update", async () => {
    let finish: (value: Response) => void = () => {}
    const pending = new Promise<Response>(resolve => {
      finish = resolve
    })
    const fetchMock = vi.fn().mockReturnValue(pending)
    vi.stubGlobal("fetch", fetchMock)

    const { result, rerender, unmount } = renderHook(
      ({ url }) => usePreviewAvailability(url),
      { initialProps: { url: "https://example.com" as string | null } }
    )

    expect(result.current.status).toBe("checking")
    const resolving = result.current.resolve()

    rerender({ url: null })
    finish(new Response(JSON.stringify({ live: true, embeddable: true })))
    await waitFor(() => expect(result.current.status).toBe("offline"))
    await expect(resolving).resolves.toBe("live")

    unmount()
  })

  it("stores a live result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ live: true, embeddable: false }))
      )
    )

    const { result } = renderHook(() =>
      usePreviewAvailability("https://example.com")
    )

    await waitFor(() => expect(result.current.status).toBe("live"))
    expect(result.current.embeddable).toBe(false)
    await expect(result.current.resolve()).resolves.toBe("live")
  })

  it("returns unknown before a probe is stored", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ live: true, embeddable: true }))
      )
    )

    let captured: Promise<string> | null = null

    function Probe() {
      const api = usePreviewAvailability("https://example.com")
      if (!captured) {
        captured = api.resolve()
      }
      return null
    }

    render(createElement(Probe))
    await expect(captured).resolves.toBe("unknown")
  })
})
