import { act, render, renderHook, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { emitIntersection } from "@/test/setup"

const motion = vi.hoisted(() => ({
  current: null as { reducedMotion?: boolean; contentReady?: boolean } | null
}))

vi.mock("@/components/particles", () => ({
  useMotion: () => motion.current
}))

import { useHotScene } from "@/components/build/useHotScene"

const Harness = ({ threshold = 0.18 }: { threshold?: number }) => {
  const scene = useHotScene(threshold)
  return <div ref={scene.ref} data-testid="scene" data-hot={scene.hot ? "yes" : "no"} />
}

describe("useHotScene", () => {
  it("stays cool until the scene enters the viewport", () => {
    motion.current = null
    const view = render(<Harness />)
    expect(screen.getByTestId("scene").dataset.hot).toBe("no")

    act(() => emitIntersection(true))
    expect(screen.getByTestId("scene").dataset.hot).toBe("yes")

    motion.current = { reducedMotion: false, contentReady: false }
    view.rerender(<Harness />)
    expect(screen.getByTestId("scene").dataset.hot).toBe("no")

    view.unmount()
  })

  it("stays hot after leaving the viewport so Safari does not flicker", () => {
    motion.current = { reducedMotion: false, contentReady: true }
    const view = render(<Harness />)

    act(() => emitIntersection(true))
    expect(screen.getByTestId("scene").dataset.hot).toBe("yes")

    act(() => emitIntersection(false))
    expect(screen.getByTestId("scene").dataset.hot).toBe("yes")

    view.unmount()
  })

  it("turns the scene on immediately when motion is reduced", () => {
    motion.current = { reducedMotion: true, contentReady: false }
    render(<Harness threshold={0.4} />)
    expect(screen.getByTestId("scene").dataset.hot).toBe("yes")
  })

  it("does nothing until a node is attached", () => {
    motion.current = { reducedMotion: false, contentReady: true }
    const { result } = renderHook(() => useHotScene())
    expect(result.current.hot).toBe(false)
    expect(result.current.ref.current).toBeNull()
  })
})
