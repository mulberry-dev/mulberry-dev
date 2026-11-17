import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SITE_NAME } from "@/data/site"
import { getMessages } from "@/i18n"
import {
  SECTION_CHANGE_EVENT,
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
  waitForSections
} from "@/lib/sectionNav"

let now = 0
const frames = new Map<number, FrameRequestCallback>()
let frameId = 0

const rect = (top: number) =>
  ({
    top,
    left: 0,
    right: 0,
    bottom: top,
    width: 0,
    height: 0,
    x: 0,
    y: top,
    toJSON() {
      return {}
    }
  }) as DOMRect

const flushFrames = () => {
  const queued = [...frames.entries()]
  frames.clear()
  queued.forEach(([, callback]) => callback(now))
}

const setReducedMotion = (matches: boolean) => {
  window.matchMedia = ((query: string) =>
    ({
      matches,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false
      }
    }) as MediaQueryList)
}

describe("section navigation", () => {
  beforeEach(() => {
    now += 20_000
    frameId = 0
    frames.clear()
    vi.spyOn(performance, "now").mockImplementation(() => now)
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frameId += 1
      frames.set(frameId, callback)
      return frameId
    })
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames.delete(id)
    })
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 1000
    })
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      writable: true,
      value: 0
    })
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 0
    })
    Object.defineProperty(document.documentElement, "clientHeight", {
      configurable: true,
      value: 0
    })
    Object.defineProperty(document.documentElement, "scrollTop", {
      configurable: true,
      value: 0
    })
    delete document.documentElement.dataset.padding
    setReducedMotion(false)
    vi.spyOn(window, "getComputedStyle").mockImplementation(element => {
      const node = element as HTMLElement
      return {
        scrollMarginTop: node.dataset.margin ?? "0",
        scrollPaddingTop: node.dataset.padding ?? "0"
      } as CSSStyleDeclaration
    })
  })

  afterEach(() => {
    now += 20_000
  })

  it("classifies paths and indexes sections", () => {
    expect(isSectionPath("/about")).toBe(true)
    expect(isSectionPath("/es/contact")).toBe(true)
    expect(isSectionPath("/portfolio/SaasProject")).toBe(false)
    expect(isProjectDetailPath("/portfolio/SaasProject")).toBe(true)
    expect(isProjectDetailPath("/es/portfolio/SaasProject")).toBe(true)
    expect(isProjectDetailPath("/portfolio")).toBe(false)
    expect(isProjectDetailPath("/es")).toBe(false)
    expect(getSectionIndex("/skills")).toBe(1)
    expect(getSectionIndex("/missing")).toBe(-1)
    expect(getSectionByPath("/es/about")?.id).toBe("about")
    expect(getSectionByPath("/missing")).toBeNull()
    expect(requiredSectionIds("/")).toEqual(["index"])
    expect(requiredSectionIds("/missing")).toEqual(["index"])
    expect(requiredSectionIds("/contact")).toEqual(SECTIONS.map(section => section.id))
  })

  it("builds document titles and announces a clean path", () => {
    expect(sectionDocumentTitle("/")).toBe(getMessages("en").site.title)
    expect(sectionDocumentTitle("/es")).toBe(getMessages("es").site.title)
    expect(sectionDocumentTitle("/about")).toBe(
      `${getMessages("en").nav.about} | ${SITE_NAME}`
    )
    expect(sectionDocumentTitle("/es/skills")).toBe(
      `${getMessages("es").nav.skills} | ${SITE_NAME}`
    )

    applySectionTitle("/contact")
    expect(document.title).toBe(`${getMessages("en").nav.contact} | ${SITE_NAME}`)

    let detail = ""
    const onChange = (event: Event) => {
      detail = (event as CustomEvent<{ path: string }>).detail.path
    }
    window.addEventListener(SECTION_CHANGE_EVENT, onChange)
    announceSection("/about?lang=es#team")
    window.removeEventListener(SECTION_CHANGE_EVENT, onChange)
    expect(detail).toBe("/about")
  })

  it("prefetches only section paths and unsubscribes", () => {
    const first = vi.fn()
    const second = vi.fn()
    const unsubscribe = subscribeSectionPrefetch(first)
    subscribeSectionPrefetch(second)

    prefetchSectionPath("/about")
    prefetchSectionPath("/portfolio/SaasProject")
    expect(first).toHaveBeenCalledWith("/about")
    expect(second).toHaveBeenCalledTimes(1)

    unsubscribe()
    prefetchSectionPath("/contact")
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledWith("/contact")
  })

  it("knows when a section node can take focus", () => {
    expect(isSectionReady(null)).toBe(false)
    expect(
      isSectionReady(document.createElementNS("http://www.w3.org/2000/svg", "svg"))
    ).toBe(false)

    const deferred = document.createElement("section")
    deferred.classList.add("is-deferred")
    expect(isSectionReady(deferred)).toBe(false)
    deferred.classList.remove("is-deferred")
    expect(isSectionReady(deferred)).toBe(true)
  })

  it("waits for a section that is ready, appears, or times out", async () => {
    const ready = document.createElement("section")
    ready.id = "index"
    document.body.append(ready)
    await waitForSection("index")

    const host = document.createElement("div")
    document.body.append(host)
    const deferred = document.createElement("section")
    deferred.id = "services"
    deferred.classList.add("is-deferred")
    const appearing = waitForSection("services")
    host.append(deferred)
    await Promise.resolve()
    deferred.classList.remove("is-deferred")
    host.append(document.createElement("span"))
    await appearing

    vi.useFakeTimers()
    const timed = waitForSection("missing-section", 25)
    await vi.advanceTimersByTimeAsync(25)
    await timed
    vi.useRealTimers()
  })

  it("waits for every section and two frames", async () => {
    const node = document.createElement("section")
    node.id = "index"
    document.body.append(node)

    const pending = waitForSections(["index"])
    await Promise.resolve()
    await Promise.resolve()
    flushFrames()
    flushFrames()
    await pending
  })

  it("focuses a ready section once", () => {
    const node = document.createElement("section")
    node.id = "about"
    document.body.append(node)
    const focus = vi.spyOn(node, "focus")

    focusSection("/about")
    expect(node.tabIndex).toBe(-1)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })

    focus.mockClear()
    focusSection("/about")
    expect(focus).not.toHaveBeenCalled()

    const preset = document.createElement("section")
    preset.id = "contact"
    preset.tabIndex = 2
    document.body.append(preset)
    focusSection("/contact")
    expect(preset.tabIndex).toBe(2)

    const deferred = document.createElement("section")
    deferred.id = "process"
    deferred.classList.add("is-deferred")
    document.body.append(deferred)
    const deferredFocus = vi.spyOn(deferred, "focus")
    focusSection("/process")
    expect(deferredFocus).not.toHaveBeenCalled()
    expect(() => focusSection("/portfolio/SaasProject")).not.toThrow()
  })

  it("tracks programmatic scrolling", () => {
    expect(isProgrammaticSectionScroll()).toBe(false)
    markProgrammaticSectionScroll(100)
    expect(isProgrammaticSectionScroll()).toBe(true)
    markProgrammaticSectionScroll(10)
    now += 50
    expect(isProgrammaticSectionScroll()).toBe(true)
    now += 200
    expect(isProgrammaticSectionScroll()).toBe(false)
  })

  it("measures scroll targets", () => {
    expect(getSectionScrollTop("/")).toBe(0)
    expect(getSectionScrollTop("/about")).toBeNull()

    const node = document.createElement("section")
    node.id = "about"
    node.dataset.margin = "40"
    node.getBoundingClientRect = () => rect(200)
    document.body.append(node)
    window.scrollY = 100
    expect(getSectionScrollTop("/about")).toBe(260)

    node.dataset.margin = "0"
    document.documentElement.dataset.padding = "24"
    window.scrollY = 0
    node.getBoundingClientRect = () => rect(80)
    expect(getSectionScrollTop("/about")).toBe(56)

    node.getBoundingClientRect = () => rect(-40)
    expect(getSectionScrollTop("/about")).toBe(0)

    node.classList.add("is-deferred")
    expect(getSectionScrollTop("/about")).toBeNull()
  })

  it("checks whether the section is already in view", () => {
    expect(isSectionInViewport("/")).toBe(true)
    window.scrollY = 100
    expect(isSectionInViewport("/", 28)).toBe(false)
    expect(isSectionInViewport("/", 200)).toBe(true)
    expect(isSectionInViewport("/about")).toBe(false)
    expect(isSectionInViewport("/missing")).toBe(false)
    expect(getSectionScrollTop("/missing")).toBeNull()

    const node = document.createElement("section")
    node.id = "about"
    node.dataset.margin = "40"
    node.getBoundingClientRect = () => rect(40)
    document.body.append(node)
    window.scrollY = 0
    expect(isSectionInViewport("/about")).toBe(true)

    node.getBoundingClientRect = () => rect(100)
    expect(isSectionInViewport("/about")).toBe(false)

    node.dataset.margin = "0"
    node.getBoundingClientRect = () => rect(10)
    expect(isSectionInViewport("/about")).toBe(true)

    node.classList.add("is-deferred")
    expect(isSectionInViewport("/about")).toBe(false)
  })

  it("scrolls immediately or smoothly and restores the previous behavior", () => {
    const node = document.createElement("section")
    node.id = "about"
    node.dataset.margin = "0"
    document.documentElement.dataset.padding = "0"
    node.getBoundingClientRect = () => rect(300)
    document.body.append(node)
    const scrollTo = vi.fn()
    const scroller = document.scrollingElement || document.documentElement
    scroller.scrollTo = scrollTo
    document.documentElement.style.scrollBehavior = "smooth"

    scrollToSection("/about", "auto")
    expect(scrollTo).toHaveBeenCalledWith({ top: 300, behavior: "auto" })
    expect(document.documentElement.style.scrollBehavior).toBe("smooth")
    expect(document.documentElement.classList.contains("is-pinning-scroll")).toBe(
      false
    )

    setReducedMotion(true)
    scrollToSection("/about", "smooth")
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: "auto" })

    setReducedMotion(false)
    scrollToSection("/about")
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: "smooth" })

    scrollTo.mockClear()
    scrollToSection("/missing")
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("settles a section that is already in view and one that is not", () => {
    const scrollTo = vi.fn()
    const scroller = document.scrollingElement || document.documentElement
    scroller.scrollTo = scrollTo
    window.scrollY = 0

    settleSectionInView("/")
    flushFrames()
    flushFrames()
    expect(scrollTo).toHaveBeenCalledTimes(1)

    const node = document.createElement("section")
    node.id = "about"
    node.dataset.margin = "0"
    node.getBoundingClientRect = () => rect(400)
    document.body.append(node)
    scrollTo.mockClear()
    settleSectionInView("/about")
    flushFrames()
    flushFrames()
    expect(scrollTo.mock.calls.length).toBeGreaterThanOrEqual(3)
  })

  it("corrects layout shifts while a section settles", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    let top = 120
    const node = document.createElement("section")
    node.id = "about"
    node.dataset.margin = "0"
    node.getBoundingClientRect = () => rect(top)
    const shell = document.createElement("div")
    shell.className = "site-experience"
    shell.append(node)
    document.body.append(shell)

    let callback: ResizeObserverCallback = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(next: ResizeObserverCallback) {
          callback = next
        }
        observe() {}
        unobserve() {}
        disconnect() {
          disconnect()
        }
      }
    )

    const scrollTo = vi.fn()
    const scroller = document.scrollingElement || document.documentElement
    scroller.scrollTo = scrollTo
    const stop = stabilizeSection("/about", 500)

    callback([], {} as ResizeObserver)
    expect(scrollTo).not.toHaveBeenCalled()

    top = 180
    callback([], {} as ResizeObserver)
    expect(scrollTo).toHaveBeenCalled()

    node.classList.add("is-deferred")
    callback([], {} as ResizeObserver)

    stop()
    expect(disconnect).toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    vi.useRealTimers()
  })

  it("reads the section under the reading line and the page end", () => {
    expect(readActiveSectionPath()).toBe("/")

    SECTIONS.forEach((section, index) => {
      const node = document.createElement("section")
      node.id = section.id
      node.getBoundingClientRect = () => rect(index === 0 ? 0 : index === 1 ? 100 : 800)
      document.body.append(node)
    })
    expect(readActiveSectionPath()).toBe("/skills")

    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 2000
    })
    Object.defineProperty(document.documentElement, "clientHeight", {
      configurable: true,
      value: 800
    })
    Object.defineProperty(document.documentElement, "scrollTop", {
      configurable: true,
      value: 1196
    })
    expect(readActiveSectionPath()).toBe("/contact")
  })

  it("falls back when the section list is empty", () => {
    const saved = SECTIONS.splice(0, SECTIONS.length)

    try {
      Object.defineProperty(document.documentElement, "scrollHeight", {
        configurable: true,
        value: 1000
      })
      Object.defineProperty(document.documentElement, "clientHeight", {
        configurable: true,
        value: 100
      })
      Object.defineProperty(document.documentElement, "scrollTop", {
        configurable: true,
        value: 900
      })
      expect(readActiveSectionPath()).toBe("/")
    } finally {
      SECTIONS.push(...saved)
    }
  })

  it("observes visible sections and ignores programmatic movement", () => {
    const onPath = vi.fn()
    let callback: () => void = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(next: () => void) {
          callback = next
        }
        observe() {}
        unobserve() {}
        disconnect() {
          disconnect()
        }
      }
    )

    const node = document.createElement("section")
    node.id = "index"
    node.getBoundingClientRect = () => rect(0)
    document.body.append(node)

    const stop = observeActiveSection(onPath)
    callback()
    callback()
    expect(frames.size).toBe(1)
    flushFrames()
    expect(onPath).toHaveBeenCalledWith("/")

    markProgrammaticSectionScroll(5000)
    callback()
    flushFrames()
    expect(onPath).toHaveBeenCalledTimes(1)

    now += 6000
    callback()
    stop()
    expect(frames.size).toBe(0)
    expect(disconnect).toHaveBeenCalled()

    const idle = observeActiveSection(onPath)
    flushFrames()
    idle()
    expect(disconnect).toHaveBeenCalledTimes(2)
  })
})
