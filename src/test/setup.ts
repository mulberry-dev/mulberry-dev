import { afterEach, beforeEach } from "vitest"

type ResizeRecord = {
  callback: ResizeObserverCallback
  targets: Element[]
  disconnect: () => void
}

type IntersectionRecord = {
  callback: IntersectionObserverCallback
  targets: Element[]
  disconnect: () => void
}

export const resizeObservers: ResizeRecord[] = []
export const intersectionObservers: IntersectionRecord[] = []

const frameCallbacks = new Map<number, FrameRequestCallback>()
let nextFrame = 1
let preferReducedMotion = false

export const installAnimationFrames = () => {
  window.requestAnimationFrame = (callback: FrameRequestCallback) => {
    const handle = nextFrame++
    frameCallbacks.set(handle, callback)
    return handle
  }

  window.cancelAnimationFrame = (handle: number) => {
    frameCallbacks.delete(handle)
  }
}

export const flushAnimationFrames = (times = 1) => {
  for (let step = 0; step < times; step += 1) {
    const batch = [...frameCallbacks.values()]
    frameCallbacks.clear()
    const now = performance.now()

    for (const callback of batch) {
      callback(now)
    }
  }
}

export const setPreferReducedMotion = (value: boolean) => {
  preferReducedMotion = value
}

export const emitResize = (index = resizeObservers.length - 1) => {
  const observer = resizeObservers[index]
  observer.callback([], observer as unknown as ResizeObserver)
}

export const emitIntersection = (
  isIntersecting: boolean,
  index = intersectionObservers.length - 1
) => {
  const observer = intersectionObservers[index]
  observer.callback(
    [{ isIntersecting } as IntersectionObserverEntry],
    observer as unknown as IntersectionObserver
  )
}

class ResizeObserverPolyfill {
  callback: ResizeObserverCallback
  targets: Element[] = []

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    resizeObservers.push(this)
  }

  observe(target: Element) {
    this.targets.push(target)
  }

  unobserve(target: Element) {
    this.targets = this.targets.filter((item) => item !== target)
  }

  disconnect() {
    this.targets = []
  }
}

class IntersectionObserverPolyfill {
  callback: IntersectionObserverCallback
  targets: Element[] = []
  root = null
  rootMargin = ""
  thresholds: number[] = []

  constructor(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit
  ) {
    this.callback = callback
    this.rootMargin = options?.rootMargin ?? ""
    intersectionObservers.push(this)
  }

  observe(target: Element) {
    this.targets.push(target)
  }

  unobserve(target: Element) {
    this.targets = this.targets.filter((item) => item !== target)
  }

  disconnect() {
    this.targets = []
  }

  takeRecords() {
    return []
  }
}

const hasDocument = () => typeof window !== "undefined" && typeof document !== "undefined"

const installBrowserShims = () => {
  if (!hasDocument()) return

  installAnimationFrames()
  window.ResizeObserver = ResizeObserverPolyfill as unknown as typeof ResizeObserver
  window.IntersectionObserver =
    IntersectionObserverPolyfill as unknown as typeof IntersectionObserver

  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("prefers-reduced-motion")
        ? preferReducedMotion
        : false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false
      }
    }) as MediaQueryList
}

installBrowserShims()

beforeEach(() => {
  resizeObservers.length = 0
  intersectionObservers.length = 0
  preferReducedMotion = false
  if (!hasDocument()) return

  installBrowserShims()
  document.body.innerHTML = ""
  document.documentElement.className = ""
  document.body.className = ""
})

afterEach(() => {
  frameCallbacks.clear()
})
