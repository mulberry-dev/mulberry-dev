"use client"

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react"

const MOTION_QUERY = "(prefers-reduced-motion: reduce)"
// Phones and tablets. A wider dead zone keeps Safari's toolbar resize from
// bouncing the active frame back and forth.
const TOUCH_QUERY = "(max-width: 1023px), (pointer: coarse)"
/** Fraction of a frame bucket that must clear before the active index changes. */
const FRAME_SLACK = 0.18
const TOUCH_SLACK = 0.34
// Scrolling back has to clear more of the previous frame than a toolbar
// show/hide can fake, so a chrome resize cannot reverse the active service.
const TOUCH_BACK_SLACK = 0.52
const TOOLBAR_SHIFT = 24
const TOOLBAR_HOLD = 420
const pinTop = new WeakMap<HTMLElement, number>()
const pinViewport = new WeakMap<HTMLElement, number>()

const resolveHeldIndex = (
  raw: number,
  frames: number,
  previous: number,
  slack = FRAME_SLACK,
  backSlack = slack
) => {
  const capped = Math.min(Math.max(raw, 0), frames - Number.EPSILON)
  const next = Math.min(frames - 1, Math.floor(capped))

  if (next === previous) {
    return previous
  }

  if (next > previous) {
    // A fast flick can cross more than one frame in a single sample.
    // Measure slack at every boundary so we still advance through the
    // frames that were fully entered, instead of sticking on the old one.
    let resolved = previous

    for (let index = previous + 1; index <= next; index += 1) {
      if (capped - index < slack) {
        break
      }

      resolved = index
    }

    return resolved
  }

  const passed = previous - capped

  if (passed < backSlack) {
    return previous
  }

  return next
}

const publishProgress = (track: HTMLElement, value: string) => {
  // Keep the variable off the scene root. Writing it there restyles every
  // descendant on each scroll frame, including gradient-clipped service titles.
  const bars = track.querySelectorAll<HTMLElement>(".step-track")

  bars.forEach((bar) => {
    if (bar.style.getPropertyValue("--scene-progress") === value) {
      return
    }

    bar.style.setProperty("--scene-progress", value)
  })
}

const documentTop = (node: HTMLElement) =>
  Math.round(node.getBoundingClientRect().top + window.scrollY)

/** Visible height of a held scene: sticky offset plus the pinned frame height. */
export const sceneViewport = (track: HTMLElement, touch = false) => {
  const sticky = track.firstElementChild as HTMLElement | null

  if (!sticky) {
    return window.innerHeight
  }

  const cached = pinViewport.get(sticky)

  // On touch, freeze the first layout height. Safari toolbar show/hide changes
  // dvh / visualViewport and was bouncing mid-page held scenes (Services).
  if (touch && cached) {
    return cached
  }

  let top = pinTop.get(sticky)

  if (top === undefined) {
    top = parseFloat(window.getComputedStyle(sticky).top) || 0
    pinTop.set(sticky, top)
  }

  // Prefer offsetHeight (layout) over getBoundingClientRect (visual viewport).
  const next = top + sticky.offsetHeight
  pinViewport.set(sticky, next)
  return next
}

const ScrollScene = ({
  frames,
  className = "",
  holdFrom = 1024,
  holdQuery,
  children
}: {
  frames: number
  className?: string
  holdFrom?: number
  /** Media query that enables holding; overrides `holdFrom`. */
  holdQuery?: string
  children: (active: number, progress: number, held: boolean) => ReactNode
}) => {
  const query = holdQuery ?? `(min-width: ${holdFrom}px)`
  const trackRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef(0)
  const heldRef = useRef(false)
  const originRef = useRef<number | null>(null)
  const chromeRef = useRef({ height: 0, until: 0, scrollY: -1 })
  const [active, setActive] = useState(0)
  const [held, setHeld] = useState(false)

  const measure = useCallback(() => {
    const track = trackRef.current

    if (!track) {
      return
    }

    const canHold =
      frames > 1 &&
      window.matchMedia(query).matches &&
      !window.matchMedia(MOTION_QUERY).matches
    const touch = window.matchMedia(TOUCH_QUERY).matches

    if (heldRef.current !== canHold) {
      heldRef.current = canHold
      setHeld(canHold)
      originRef.current = null
      const sticky = track.firstElementChild as HTMLElement | null
      if (sticky) {
        pinViewport.delete(sticky)
        pinTop.delete(sticky)
      }
    }

    if (!canHold) {
      publishProgress(track, "1")
      originRef.current = null
      return
    }

    if (originRef.current === null) {
      originRef.current = documentTop(track)
    }

    const viewport = sceneViewport(track, touch)
    const travel = Math.max(track.offsetHeight - viewport, 1)
    // Document-space scroll is stable while Safari's chrome resizes.
    // getBoundingClientRect().top jitters with the visual viewport mid-page.
    const scrolled = Math.min(
      Math.max(window.scrollY - originRef.current, 0),
      travel
    )
    const next = scrolled / travel
    const index = resolveHeldIndex(
      next * frames,
      frames,
      activeRef.current,
      touch ? TOUCH_SLACK : FRAME_SLACK,
      touch ? TOUCH_BACK_SLACK : FRAME_SLACK
    )
    const chrome = chromeRef.current
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight
    const scrollY = window.scrollY
    const toolbarShift =
      touch && chrome.height > 0 && Math.abs(viewportHeight - chrome.height) >= TOOLBAR_SHIFT

    if (toolbarShift) {
      if (chrome.scrollY < 0) {
        chrome.scrollY = scrollY
      }

      chrome.until = performance.now() + TOOLBAR_HOLD
    }

    chrome.height = viewportHeight
    publishProgress(track, next.toFixed(4))

    // A toolbar resize changes dvh layout without a gesture. Keep the active
    // frame until the finger actually moves the document.
    const toolbarLocked =
      touch &&
      chrome.scrollY >= 0 &&
      (performance.now() < chrome.until || Math.abs(scrollY - chrome.scrollY) < 16)

    if (toolbarLocked) {
      return
    }

    chrome.scrollY = -1

    if (activeRef.current !== index) {
      activeRef.current = index
      setActive(index)
    }
  }, [frames, query])

  useLayoutEffect(() => {
    measure()

    let frame = 0
    let catchUp = 0
    const onScroll = () => {
      if (frame) {
        return
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0
        measure()
      })
    }
    const onChrome = () => {
      // Toolbar resize must not rewrite the active frame; only refresh lock.
      const chrome = chromeRef.current
      chrome.height = window.visualViewport?.height ?? window.innerHeight
      chrome.until = performance.now() + TOOLBAR_HOLD
      if (chrome.scrollY < 0) {
        chrome.scrollY = window.scrollY
      }
      window.clearTimeout(catchUp)
      catchUp = window.setTimeout(onScroll, TOOLBAR_HOLD + 40)
    }

    const hold = window.matchMedia(query)
    const motion = window.matchMedia(MOTION_QUERY)
    const viewport = window.visualViewport

    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    hold.addEventListener("change", measure)
    motion.addEventListener("change", measure)
    viewport?.addEventListener("resize", onChrome)

    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      hold.removeEventListener("change", measure)
      motion.removeEventListener("change", measure)
      viewport?.removeEventListener("resize", onChrome)
      window.clearTimeout(catchUp)

      if (frame) {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [measure, query])

  return (
    <div
      ref={trackRef}
      data-scene-frame={active}
      className={["scroll-scene", held ? "is-held" : "is-flat", className]
        .filter(Boolean)
        .join(" ")}
      style={{ "--scene-frames": frames } as CSSProperties}
    >
      <div className="scroll-scene__sticky">
        {children(active, held ? active / Math.max(frames - 1, 1) : 1, held)}
      </div>
    </div>
  )
}

export default ScrollScene
