import { act, renderHook, waitFor } from "@testing-library/react"
import { useRef } from "react"
import { describe, expect, it, vi } from "vitest"
import {
  fetchPreviewAvailability,
  usePreviewAvailability
} from "@/lib/previewAvailability"

const json = (body: unknown, ok = true) =>
  ({
    ok,
    json: vi.fn().mockResolvedValue(body)
  }) as unknown as Response

describe("preview availability", () => {
  it("classifies the probe response", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    fetchMock.mockResolvedValueOnce(json({ live: true, embeddable: true }))
    await expect(fetchPreviewAvailability("https://demo.test")).resolves.toEqual({
      status: "live",
      embeddable: true
    })

    fetchMock.mockResolvedValueOnce(json({ live: true, embeddable: false }))
    await expect(fetchPreviewAvailability("https://demo.test")).resolves.toEqual({
      status: "live",
      embeddable: false
    })

    fetchMock.mockResolvedValueOnce(json({ uncertain: true }))
    await expect(fetchPreviewAvailability("https://demo.test")).resolves.toEqual({
      status: "unknown",
      embeddable: false
    })

    fetchMock.mockResolvedValueOnce(json({ live: false }))
    await expect(fetchPreviewAvailability("https://demo.test")).resolves.toEqual({
      status: "offline",
      embeddable: false
    })

    fetchMock.mockRejectedValueOnce(new Error("down"))
    await expect(fetchPreviewAvailability("https://demo.test")).resolves.toEqual({
      status: "unknown",
      embeddable: false
    })

    expect(String(fetchMock.mock.calls[0][0])).toContain("url=https")
    expect(String(fetchMock.mock.calls[0][0])).toContain("origin=")
    vi.unstubAllGlobals()
  })

  it("tracks a url and ignores a stale response", async () => {
    let resolveFirst: (response: Response) => void = () => {}
    const fetchMock = vi.fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveFirst = resolve
          })
      )
      .mockResolvedValueOnce(json({ live: true, embeddable: true }))
    vi.stubGlobal("fetch", fetchMock)

    const hook = renderHook(
      ({ url }: { url?: string | null }) => usePreviewAvailability(url),
      { initialProps: { url: "https://first.test" as string | null } }
    )

    expect(hook.result.current.status).toBe("checking")
    hook.rerender({ url: "https://second.test" })

    await act(async () => {
      resolveFirst(json({ live: false }))
    })
    await waitFor(() => expect(hook.result.current.status).toBe("live"))
    expect(hook.result.current.embeddable).toBe(true)
    await expect(hook.result.current.resolve()).resolves.toBe("live")

    hook.rerender({ url: null })
    await waitFor(() => expect(hook.result.current.status).toBe("offline"))
    await expect(hook.result.current.resolve()).resolves.toBe("offline")
    vi.unstubAllGlobals()
  })

  it("returns unknown when a check has not started yet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json({ live: true, embeddable: false }))
    )
    const early = renderHook(() => {
      const preview = usePreviewAvailability("https://early.test")
      const first = useRef<Promise<string> | null>(null)
      if (!first.current) {
        first.current = preview.resolve()
      }
      return { preview, first }
    })

    await expect(early.result.current.first.current).resolves.toBe("unknown")
    await waitFor(() => expect(early.result.current.preview.status).toBe("live"))
    vi.unstubAllGlobals()
  })
})
