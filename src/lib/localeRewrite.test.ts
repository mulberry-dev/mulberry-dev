import { afterEach, describe, expect, it, vi } from "vitest"
import {
  beginVisibleRewrite,
  endVisibleRewrite,
  holdActiveSection,
  holdElementAnchor
} from "@/lib/localeRewrite"
import { emitResize, flushAnimationFrames, installAnimationFrames } from "@/test/setup"

describe("locale rewrite", () => {
  afterEach(() => {
    endVisibleRewrite()
    endVisibleRewrite()
    endVisibleRewrite()
    vi.useRealTimers()
    vi.restoreAllMocks()
    installAnimationFrames()
  })

  it("gives up when the anchor leaves the document", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    installAnimationFrames()
    let now = 0
    vi.spyOn(performance, "now").mockImplementation(() => now)

    const node = document.createElement("div")
    const stop = holdElementAnchor(node, 40)
    now = 100
    flushAnimationFrames(2)
    vi.advanceTimersByTime(80)
    stop()
    expect(node.isConnected).toBe(false)
  })

  it("pins the anchor while it moves", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    installAnimationFrames()
    let now = 0
    vi.spyOn(performance, "now").mockImplementation(() => now)
    let scrollY = 100
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY })

    const scroller = { scrollTo: vi.fn() }
    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      get: () => scroller
    })

    const parent = document.createElement("div")
    const node = document.createElement("div")
    parent.appendChild(node)
    document.body.appendChild(parent)
    let top = 40
    node.getBoundingClientRect = () => ({ top }) as DOMRect

    const stop = holdElementAnchor(node, 200)
    top = 0
    now = 16
    flushAnimationFrames(1)
    expect(scroller.scrollTo).toHaveBeenCalled()
    expect(document.documentElement.classList.contains("is-pinning-scroll")).toBe(false)

    emitResize()
    now = 400
    flushAnimationFrames(2)
    vi.advanceTimersByTime(300)
    stop()
  })

  it("holds the active section or the project page", () => {
    expect(holdActiveSection("/portfolio/demo")()).toBeUndefined()

    const page = document.createElement("main")
    page.className = "project-page"
    document.body.appendChild(page)
    const releasePage = holdActiveSection("/portfolio/demo", 0)
    expect(typeof releasePage).toBe("function")
    releasePage()

    expect(holdActiveSection("/about")()).toBeUndefined()
    const section = document.createElement("div")
    section.id = "about"
    document.body.appendChild(section)
    const release = holdActiveSection("/about", 0)
    release()
  })

  it("keeps one scroll hold across nested rewrites", () => {
    const parent = document.createElement("div")
    parent.dataset.sectionPath = "/about"
    const child = document.createElement("span")
    parent.appendChild(child)
    const lone = document.createElement("div")

    beginVisibleRewrite(lone)
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(true)
    beginVisibleRewrite(child)
    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(true)
    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(false)
    endVisibleRewrite()
    expect(document.documentElement.classList.contains("is-locale-rewriting")).toBe(false)
  })
})
