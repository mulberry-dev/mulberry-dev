import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as sectionNav from "@/lib/sectionNav"
import {
  beginVisibleRewrite,
  endVisibleRewrite,
  holdActiveSection,
  holdElementAnchor
} from "@/lib/localeRewrite"

let now = 0
const frames = new Map<number, FrameRequestCallback>()
let frameId = 0
let resizeCallback: ResizeObserverCallback = () => {}
const disconnects: Array<ReturnType<typeof vi.fn>> = []

const rect = (top: number) =>
  ({
    top,
    left: 0,
    bottom: top,
    right: 0,
    width: 0,
    height: 0,
    x: 0,
    y: top,
    toJSON() {
      return {}
    }
  }) as DOMRect

const runFrame = () => {
  const next = frames.entries().next()
  if (next.done) {
    return false
  }
  frames.delete(next.value[0])
  next.value[1](now)
  return true
}

describe("locale rewrite anchoring", () => {
  beforeEach(() => {
    now += 10_000
    frames.clear()
    frameId = 0
    disconnects.length = 0
    vi.spyOn(performance, "now").mockImplementation(() => now)
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frameId += 1
      frames.set(frameId, callback)
      return frameId
    })
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames.delete(id)
    })
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect = vi.fn()
        constructor(callback: ResizeObserverCallback) {
          resizeCallback = callback
          disconnects.push(this.disconnect)
        }
        observe() {}
        unobserve() {}
      }
    )
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      writable: true,
      value: 0
    })
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
  })

  afterEach(() => {
    endVisibleRewrite()
    endVisibleRewrite()
    endVisibleRewrite()
    vi.useRealTimers()
  })

  it("pins an element when layout moves and stops when asked", () => {
    let top = 20
    const parent = document.createElement("div")
    const node = document.createElement("section")
    node.getBoundingClientRect = () => rect(top)
    parent.append(node)
    document.body.append(parent)
    const scrollTo = vi.fn()
    document.documentElement.scrollTo = scrollTo
    document.documentElement.style.scrollBehavior = "smooth"

    const stop = holdElementAnchor(node, 200)
    expect(frames.size).toBe(1)
    runFrame()
    expect(scrollTo).not.toHaveBeenCalled()

    top = 90
    runFrame()
    expect(scrollTo).toHaveBeenCalled()
    expect(document.documentElement.style.scrollBehavior).toBe("smooth")
    expect(document.documentElement.classList.contains("is-pinning-scroll")).toBe(
      false
    )

    node.remove()
    runFrame()

    resizeCallback([], {} as ResizeObserver)
    stop()
    expect(disconnects.at(-1)).toHaveBeenCalled()
    expect(frames.size).toBe(0)

    vi.advanceTimersByTime(300)
  })

  it("stops the loop after the duration and anchors a detached node", () => {
    const node = document.createElement("section")
    node.getBoundingClientRect = () => rect(0)
    const scrollTo = vi.fn()
    document.documentElement.scrollTo = scrollTo

    holdElementAnchor(node, 50)
    now += 80
    runFrame()
    expect(frames.size).toBe(0)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(disconnects.at(-1)).toBeDefined()
  })

  it("holds the active section, a project page, or nothing", () => {
    const page = document.createElement("article")
    page.className = "project-page"
    page.getBoundingClientRect = () => rect(0)
    document.body.append(page)
    const stopPage = holdActiveSection("/portfolio/SaasProject", 40)
    expect(typeof stopPage).toBe("function")
    stopPage()

    page.remove()
    const missingPage = holdActiveSection("/portfolio/SaasProject")
    expect(missingPage()).toBeUndefined()

    const section = document.createElement("section")
    section.id = "about"
    section.getBoundingClientRect = () => rect(0)
    document.body.append(section)
    const stopSection = holdActiveSection("/about", 40)
    stopSection()

    section.remove()
    expect(holdActiveSection("/about")()).toBeUndefined()

    const lookup = vi
      .spyOn(document, "getElementById")
      .mockReturnValue(document.createTextNode("x") as unknown as HTMLElement)
    expect(holdActiveSection("/contact")()).toBeUndefined()
    lookup.mockRestore()
  })

  it("holds the nearest anchor while a visible rewrite is open", () => {
    const orphan = document.createElement("span")
    beginVisibleRewrite(orphan)
    endVisibleRewrite()

    const main = document.createElement("main")
    main.id = "site-main"
    const node = document.createElement("p")
    node.getBoundingClientRect = () => rect(0)
    main.getBoundingClientRect = () => rect(12)
    main.append(node)
    document.body.append(main)

    beginVisibleRewrite(node)
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(
      true
    )

    const child = document.createElement("span")
    beginVisibleRewrite(child)
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(
      true
    )

    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(
      true
    )

    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(
      false
    )

    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(
      false
    )
  })

  it("does nothing when the path is a section but the registry misses it", () => {
    vi.spyOn(sectionNav, "isSectionPath").mockReturnValue(true)
    vi.spyOn(sectionNav, "getSectionByPath").mockReturnValue(null)
    expect(holdActiveSection("/about")()).toBeUndefined()
  })
})
