import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getMessages } from "@/i18n"
import { SITE_NAME } from "@/data/site"
import {
  SECTIONS,
  announceSection,
  applySectionTitle,
  focusSection,
  getSectionByPath,
  getSectionIndex,
  getSectionScrollTop,
  isProgrammaticSectionScroll,
  isProjectDetailPath,
  isSectionInViewport,
  isSectionPath,
  isSectionReady,
  markProgrammaticSectionScroll,
  observeActiveSection,
  prefetchSectionPath,
  readActiveSectionPath,
  requiredSectionIds,
  scrollToSection,
  sectionDocumentTitle,
  settleSectionInView,
  stabilizeSection,
  subscribeSectionPrefetch,
  waitForSection,
  waitForSections,
  SECTION_CHANGE_EVENT
} from "@/lib/sectionNav"
import {
  emitIntersection,
  emitResize,
  flushAnimationFrames,
  resizeObservers,
  setPreferReducedMotion
} from "@/test/setup"

const scroller = {
  scrollTo: vi.fn(),
  scrollHeight: 0,
  clientHeight: 0,
  scrollTop: 0
}

let scrollY = 0
let margin = "0px"
let padding = "0px"

const rect = (top: number) =>
  ({
    top,
    left: 0,
    right: 0,
    bottom: top + 100,
    width: 0,
    height: 100,
    x: 0,
    y: top,
    toJSON() {
      return {}
    }
  }) as DOMRect

describe("section navigation", () => {
  beforeEach(() => {
    scrollY = 0
    margin = "0px"
    padding = "0px"
    scroller.scrollTo.mockClear()
    scroller.scrollHeight = 0
    scroller.clientHeight = 0
    scroller.scrollTop = 0
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 1000 })
    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      get: () => scroller
    })
    vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
      const node = element as HTMLElement
      return {
        scrollMarginTop: node.id ? margin : "0px",
        scrollPaddingTop: element === document.documentElement ? padding : "0px",
        getPropertyValue: () => ""
      } as CSSStyleDeclaration
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it("classifies paths and builds the section list", () => {
    expect(isSectionPath("/es/about")).toBe(true)
    expect(isSectionPath("/missing")).toBe(false)
    expect(isProjectDetailPath("/es/portfolio/demo")).toBe(true)
    expect(isProjectDetailPath("/portfolio")).toBe(false)
    expect(getSectionIndex("/missing")).toBe(-1)
    expect(getSectionIndex("/es/about")).toBeGreaterThan(0)
    expect(getSectionByPath("/nope")).toBeNull()
    expect(getSectionByPath("/skills")?.id).toBe("services")
    expect(requiredSectionIds("/")).toEqual([SECTIONS[0].id])
    expect(requiredSectionIds("/nope")).toEqual([SECTIONS[0].id])
    expect(requiredSectionIds("/contact")).toEqual(SECTIONS.map((section) => section.id))
  })

  it("titles the document and announces a clean path", () => {
    expect(sectionDocumentTitle("/")).toBe(getMessages().site.title)
    expect(sectionDocumentTitle("/about")).toBe(`${getMessages().nav.about} | ${SITE_NAME}`)
    expect(sectionDocumentTitle("/nope")).toBe(getMessages().site.title)
    applySectionTitle("/contact")
    expect(document.title).toContain(SITE_NAME)

    const received: string[] = []
    const onChange = (event: Event) => {
      received.push((event as CustomEvent<{ path: string }>).detail.path)
    }
    window.addEventListener(SECTION_CHANGE_EVENT, onChange)
    announceSection("/about?x=1#y")
    window.removeEventListener(SECTION_CHANGE_EVENT, onChange)
    expect(received).toEqual(["/about"])
  })

  it("prefetches only real section paths for current subscribers", () => {
    const prefetch = vi.fn()
    const unsubscribe = subscribeSectionPrefetch(prefetch)
    prefetchSectionPath("/about")
    prefetchSectionPath("/missing")
    unsubscribe()
    prefetchSectionPath("/about")
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch).toHaveBeenCalledWith("/about")
  })

  it("knows when a section node can take focus", () => {
    expect(isSectionReady(null)).toBe(false)
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    expect(isSectionReady(svg)).toBe(false)
    const deferred = document.createElement("div")
    deferred.classList.add("is-deferred")
    expect(isSectionReady(deferred)).toBe(false)
    expect(isSectionReady(document.createElement("div"))).toBe(true)
  })

  it("resolves immediately, after a mutation, and on timeout", async () => {
    const ready = document.createElement("div")
    ready.id = "index"
    document.body.appendChild(ready)
    await waitForSection("index", 20)

    ready.classList.add("is-deferred")
    vi.useFakeTimers()
    const pending = waitForSection("index", 40)
    ready.appendChild(document.createElement("span"))
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(40)
    await pending
    vi.useRealTimers()

    const born = waitForSection("born", 1000)
    const node = document.createElement("div")
    node.id = "born"
    document.body.appendChild(node)
    await born

    vi.useFakeTimers()
    const timed = waitForSection("missing-node", 30)
    await vi.advanceTimersByTimeAsync(30)
    await timed
  })

  it("waits for several sections and two frames", async () => {
    for (const id of ["index", "services"]) {
      const node = document.createElement("div")
      node.id = id
      document.body.appendChild(node)
    }

    const pending = waitForSections(["index", "services"])
    await Promise.resolve()
    await Promise.resolve()
    flushAnimationFrames(2)
    await pending
  })

  it("focuses a ready section once", () => {
    focusSection("/missing")
    const node = document.createElement("div")
    node.id = "about"
    node.classList.add("is-deferred")
    document.body.appendChild(node)
    const focus = vi.spyOn(node, "focus")
    focusSection("/about")
    expect(focus).not.toHaveBeenCalled()

    node.classList.remove("is-deferred")
    focusSection("/about")
    expect(node.tabIndex).toBe(-1)

    node.setAttribute("tabindex", "2")
    Object.defineProperty(document, "activeElement", {
      configurable: true,
      get: () => document.body
    })
    focusSection("/about")
    expect(node.getAttribute("tabindex")).toBe("2")

    Object.defineProperty(document, "activeElement", { configurable: true, get: () => node })
    focusSection("/about")
    expect(focus).toHaveBeenCalled()
  })

  it("measures scroll targets and viewport alignment", () => {
    expect(getSectionScrollTop("/")).toBe(0)
    expect(getSectionScrollTop("/nope")).toBeNull()
    expect(getSectionScrollTop("/about")).toBeNull()
    expect(isSectionInViewport("/", 28)).toBe(true)
    scrollY = 100
    expect(isSectionInViewport("/")).toBe(false)
    expect(isSectionInViewport("/about")).toBe(false)
    expect(isSectionInViewport("/nope")).toBe(false)

    const node = document.createElement("div")
    node.id = "about"
    node.getBoundingClientRect = () => rect(200)
    document.body.appendChild(node)
    margin = "80px"
    scrollY = 50
    expect(getSectionScrollTop("/about")).toBe(170)
    expect(isSectionInViewport("/about", 28)).toBe(false)

    margin = "0px"
    padding = "20px"
    node.getBoundingClientRect = () => rect(20)
    expect(getSectionScrollTop("/about")).toBe(50)
    expect(isSectionInViewport("/about", 28)).toBe(true)
  })

  it("scrolls immediately, smoothly, or not at all", () => {
    document.documentElement.style.scrollBehavior = "smooth"
    setPreferReducedMotion(true)
    scrollToSection("/about", "smooth")
    expect(scroller.scrollTo).not.toHaveBeenCalled()
    expect(document.documentElement.style.scrollBehavior).toBe("smooth")
    expect(document.documentElement.classList.contains("is-pinning-scroll")).toBe(false)

    const node = document.createElement("div")
    node.id = "about"
    node.getBoundingClientRect = () => rect(80)
    document.body.appendChild(node)
    margin = "0px"
    padding = "0px"
    scrollToSection("/about")
    expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 80, behavior: "auto" })

    setPreferReducedMotion(false)
    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      get: () => null
    })
    const fallback = vi.fn()
    document.documentElement.scrollTo = fallback
    scrollToSection("/about", "smooth")
    expect(fallback).toHaveBeenCalledWith({ top: 80, behavior: "smooth" })
  })

  it("settles a section that is still outside the viewport", () => {
    scrollY = 0
    settleSectionInView("/")
    flushAnimationFrames(2)
    expect(scroller.scrollTo).toHaveBeenCalledTimes(1)

    scroller.scrollTo.mockClear()
    scrollY = 200
    settleSectionInView("/")
    flushAnimationFrames(2)
    expect(scroller.scrollTo.mock.calls.length).toBeGreaterThan(1)
  })

  it("corrects the scroll position while the page is still settling", () => {
    vi.useFakeTimers()
    const shell = document.createElement("div")
    shell.className = "site-experience"
    const node = document.createElement("section")
    node.id = "about"
    let top = 40
    node.getBoundingClientRect = () => rect(top)
    shell.appendChild(node)
    document.body.appendChild(shell)
    margin = "0px"
    padding = "0px"

    const stop = stabilizeSection("/about", 50)
    top = 90
    const index = resizeObservers.findIndex((item) => item.targets.includes(node))
    emitResize(index)
    top = 91
    emitResize(index)
    node.remove()
    emitResize(index)
    vi.advanceTimersByTime(50)
    stop()
    expect(scroller.scrollTo).toHaveBeenCalled()
  })

  it("reads the section under the reading line and at the page end", () => {
    expect(readActiveSectionPath()).toBe("/")
    for (const section of SECTIONS) {
      if (section.id === "services") {
        continue
      }
      const node = document.createElement("div")
      node.id = section.id
      node.getBoundingClientRect = () => rect(section.path === "/about" ? 100 : 800)
      document.body.appendChild(node)
    }
    scroller.scrollHeight = 100
    scroller.clientHeight = 100
    expect(readActiveSectionPath()).toBe("/about")

    scroller.scrollHeight = 1000
    scroller.clientHeight = 100
    scroller.scrollTop = 900
    expect(readActiveSectionPath()).toBe(SECTIONS[SECTIONS.length - 1].path)

    Object.defineProperty(document, "scrollingElement", {
      configurable: true,
      get: () => null
    })
    expect(readActiveSectionPath()).toBe("/about")
  })

  it("observes section movement unless a programmatic scroll is in progress", () => {
    let now = 1_000_000_000
    vi.spyOn(performance, "now").mockImplementation(() => now)
    const onPath = vi.fn()
    const empty = observeActiveSection(onPath)
    empty()

    const node = document.createElement("div")
    node.id = "index"
    document.body.appendChild(node)
    const stop = observeActiveSection(onPath)
    emitIntersection(true)
    emitIntersection(true)
    flushAnimationFrames(1)
    expect(onPath).toHaveBeenCalled()

    onPath.mockClear()
    expect(isProgrammaticSectionScroll()).toBe(false)
    markProgrammaticSectionScroll(500)
    now += 50
    markProgrammaticSectionScroll(10)
    expect(isProgrammaticSectionScroll()).toBe(true)
    emitIntersection(true)
    flushAnimationFrames(1)
    expect(onPath).not.toHaveBeenCalled()
    now += 500
    expect(isProgrammaticSectionScroll()).toBe(false)

    onPath.mockClear()
    emitIntersection(true)
    stop()
    flushAnimationFrames(2)
    expect(onPath).not.toHaveBeenCalled()
  })
})
