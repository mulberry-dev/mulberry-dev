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
const TOUCH_SLACK = 0.28
const pinTop = new WeakMap<HTMLElement, number>()

const resolveHeldIndex = (
  raw: number,
  frames: number,
  previous: number,
  slack = FRAME_SLACK
) => {
  const capped = Math.min(Math.max(raw, 0), frames - Number.EPSILON)
  const next = Math.min(frames - 1, Math.floor(capped))

  if (next === previous) {
    return previous
  }

  if (next > previous) {
    const entered = capped - next

    if (entered < slack) {
      return previous
    }
  } else {
    const passed = previous - capped

    if (passed < slack) {
      return previous
    }
  }

  return next
}

/** Visible height of a held scene: sticky offset plus the pinned frame height. */
export const sceneViewport = (track: HTMLElement) => {
  const sticky = track.firstElementChild as HTMLElement | null

  if (!sticky) {
    return window.innerHeight
  }

  let top = pinTop.get(sticky)

  if (top === undefined) {
    top = parseFloat(window.getComputedStyle(sticky).top) || 0
    pinTop.set(sticky, top)
  }

  // Layout height stays put while the iOS toolbar shows and hides.
  // getBoundingClientRect().height tracks the visual viewport and jitters.
  return top + sticky.offsetHeight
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

    if (heldRef.current !== canHold) {
      heldRef.current = canHold
      setHeld(canHold)
    }

    if (!canHold) {
      track.style.setProperty("--scene-progress", "1")
      return
    }

    const viewport = sceneViewport(track)
    const travel = Math.max(track.offsetHeight - viewport, 1)
    const scrolled = Math.min(Math.max(-track.getBoundingClientRect().top, 0), travel)
    const next = scrolled / travel
    const slack = window.matchMedia(TOUCH_QUERY).matches ? TOUCH_SLACK : FRAME_SLACK
    const index = resolveHeldIndex(next * frames, frames, activeRef.current, slack)

    track.style.setProperty("--scene-progress", next.toFixed(4))

    if (activeRef.current !== index) {
      activeRef.current = index
      setActive(index)
    }
  }, [frames, query])

  useLayoutEffect(() => {
    measure()

    let frame = 0
    const onScroll = () => {
      if (frame) {
        return
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0
        measure()
      })
    }

    const hold = window.matchMedia(query)
    const motion = window.matchMedia(MOTION_QUERY)

    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    hold.addEventListener("change", measure)
    motion.addEventListener("change", measure)

    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      hold.removeEventListener("change", measure)
      motion.removeEventListener("change", measure)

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
