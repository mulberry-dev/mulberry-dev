"use client"

import Image from "next/image"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

export type LightboxOrigin = {
  top: number
  left: number
  width: number
  height: number
}

type LightboxProps = {
  src: string
  alt: string
  origin: LightboxOrigin
  getOrigin?: () => LightboxOrigin | null
  onClose: () => void
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  counter?: string
  closeLabel?: string
  previousLabel?: string
  nextLabel?: string
  previousTooltip?: string
  nextTooltip?: string
}

type SlideDirection = -1 | 0 | 1

type Slide = {
  src: string
  alt: string
  dir: SlideDirection
}

const OPEN_MS = 540
const CLOSE_MS = 620
const SLIDE_MS = 480
const OPEN_EASE = "cubic-bezier(0.4, 0, 0.2, 1)"
const CLOSE_EASE = "cubic-bezier(0.45, 0.02, 0.1, 1)"
// Most certificates share this canvas. One frame keeps navigation from resizing.
const CERT_ASPECT = 1620 / 1260

const invertFromOrigin = (origin: LightboxOrigin, dest: DOMRect) => {
  const originX = origin.left + origin.width / 2
  const originY = origin.top + origin.height / 2
  const destX = dest.left + dest.width / 2
  const destY = dest.top + dest.height / 2
  const scaleX = origin.width / Math.max(dest.width, 1)
  const scaleY = origin.height / Math.max(dest.height, 1)

  return `translate(${originX - destX}px, ${originY - destY}px) scale(${scaleX}, ${scaleY})`
}

const fitFrame = (withNav: boolean) => {
  const narrow = window.innerWidth < 768
  const sideGutter = withNav ? (narrow ? 52 : 112) : 24
  const maxW = Math.min(window.innerWidth - sideGutter * 2, 1120)
  const maxH = Math.min(window.innerHeight * (narrow ? 0.68 : 0.74), 820)
  let width = Math.max(maxW, 160)
  let height = width / CERT_ASPECT

  if (height > maxH) {
    height = maxH
    width = height * CERT_ASPECT
  }

  return { width, height }
}

const NavChevron = ({ direction }: { direction: "prev" | "next" }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {direction === "prev" ? (
      <path d="M15 6 9 12l6 6" />
    ) : (
      <path d="M9 6l6 6-6 6" />
    )}
  </svg>
)

const Lightbox = ({
  src,
  alt,
  origin,
  getOrigin,
  onClose,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  counter,
  closeLabel = "Close fullscreen certificate",
  previousLabel = "Previous certificate",
  nextLabel = "Next certificate",
  previousTooltip = "Previous",
  nextTooltip = "Next"
}: LightboxProps) => {
  const closeRef = useRef<HTMLButtonElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)
  const openedRef = useRef(false)
  const swipeRef = useRef<{ x: number; y: number } | null>(null)
  const directionRef = useRef<1 | -1>(1)
  const [ready, setReady] = useState(false)
  const [closing, setClosing] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [current, setCurrent] = useState<Slide>({ src, alt, dir: 0 })
  const [outgoing, setOutgoing] = useState<Slide | null>(null)
  const canNavigate = Boolean((hasPrevious && onPrevious) || (hasNext && onNext))

  if (src !== current.src) {
    setOutgoing({
      src: current.src,
      alt: current.alt,
      dir: directionRef.current
    })
    setCurrent({ src, alt, dir: directionRef.current })
  } else if (alt !== current.alt) {
    setCurrent(slide => ({ ...slide, alt }))
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!outgoing) {
      return
    }

    const timeout = window.setTimeout(() => setOutgoing(null), SLIDE_MS)
    return () => window.clearTimeout(timeout)
  }, [outgoing])

  const reduceMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const playClose = useCallback(() => {
    if (closingRef.current) {
      return
    }

    closingRef.current = true
    setClosing(true)

    const frame = frameRef.current
    const reduced = reduceMotion()
    const target = getOrigin?.() ?? origin

    if (frame && !reduced && target) {
      const dest = frame.getBoundingClientRect()
      frame.style.transition = `transform ${CLOSE_MS}ms ${CLOSE_EASE}, opacity 140ms linear ${CLOSE_MS - 140}ms`
      frame.style.transform = invertFromOrigin(target, dest)
    }

    window.setTimeout(onClose, reduced ? 160 : CLOSE_MS)
  }, [getOrigin, onClose, origin])

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame || !mounted) {
      return
    }

    const size = fitFrame(canNavigate)
    frame.style.width = `${size.width}px`
    frame.style.height = `${size.height}px`

    const dest = frame.getBoundingClientRect()
    const reduced = reduceMotion()

    if (openedRef.current) {
      return
    }

    if (!reduced) {
      frame.style.transition = "none"
      frame.style.opacity = "1"
      frame.style.transform = invertFromOrigin(origin, dest)
    }

    const openId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!reduced) {
          frame.style.transition = `transform ${OPEN_MS}ms ${OPEN_EASE}`
          frame.style.transform = "translate(0, 0) scale(1)"
        }
        openedRef.current = true
        setReady(true)
        closeRef.current?.focus()
      })
    })

    return () => window.cancelAnimationFrame(openId)
  }, [canNavigate, mounted, origin])

  useEffect(() => {
    if (!mounted) {
      return
    }

    const onResize = () => {
      const frame = frameRef.current
      if (!frame || !openedRef.current || closingRef.current) {
        return
      }

      const size = fitFrame(canNavigate)
      frame.style.width = `${size.width}px`
      frame.style.height = `${size.height}px`
    }

    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [canNavigate, mounted])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        playClose()
        return
      }

      if (closingRef.current || !ready) {
        return
      }

      if (event.key === "ArrowLeft" && hasPrevious) {
        event.preventDefault()
        directionRef.current = -1
        onPrevious?.()
      }

      if (event.key === "ArrowRight" && hasNext) {
        event.preventDefault()
        directionRef.current = 1
        onNext?.()
      }
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [hasNext, hasPrevious, onNext, onPrevious, playClose, ready])

  if (!mounted) {
    return null
  }

  const stateClass = [
    ready ? "is-ready" : "",
    closing ? "is-closing" : "",
    current.dir !== 0 ? "is-sliding" : ""
  ]
    .filter(Boolean)
    .join(" ")

  const slideClass = (dir: SlideDirection, role: "entering" | "leaving") => {
    if (dir === 0) {
      return "certs-lightbox__slide"
    }

    const motion = dir > 0 ? "is-forward" : "is-back"
    return `certs-lightbox__slide is-${role} ${motion}`
  }

  const go = (dir: 1 | -1) => {
    if (closingRef.current || !ready) {
      return
    }

    directionRef.current = dir
    if (dir < 0) {
      onPrevious?.()
    } else {
      onNext?.()
    }
  }

  return createPortal(
    <div
      className={`certs-lightbox ${stateClass}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <button
        type="button"
        className="certs-lightbox__backdrop"
        onClick={playClose}
        aria-label={closeLabel}
      />
      <button
        ref={closeRef}
        type="button"
        className="certs-lightbox__close"
        onClick={playClose}
        aria-label={closeLabel}
      >
        ×
      </button>
      {hasPrevious && onPrevious ? (
        <button
          type="button"
          className="certs-lightbox__nav certs-lightbox__nav--prev"
          onClick={() => go(-1)}
          disabled={!ready}
          aria-label={previousLabel}
        >
          <NavChevron direction="prev" />
          <span className="certs-lightbox__tooltip" aria-hidden="true">
            {previousTooltip}
          </span>
        </button>
      ) : null}
      {hasNext && onNext ? (
        <button
          type="button"
          className="certs-lightbox__nav certs-lightbox__nav--next"
          onClick={() => go(1)}
          disabled={!ready}
          aria-label={nextLabel}
        >
          <NavChevron direction="next" />
          <span className="certs-lightbox__tooltip" aria-hidden="true">
            {nextTooltip}
          </span>
        </button>
      ) : null}
      <div className="certs-lightbox__stage">
        <div
          ref={frameRef}
          className="certs-lightbox__frame"
          onPointerDown={event => {
            if (!canNavigate) {
              return
            }

            swipeRef.current = { x: event.clientX, y: event.clientY }
          }}
          onPointerUp={event => {
            if (!swipeRef.current || closingRef.current) {
              swipeRef.current = null
              return
            }

            const dx = event.clientX - swipeRef.current.x
            const dy = event.clientY - swipeRef.current.y
            swipeRef.current = null

            if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) {
              return
            }

            if (dx > 0 && hasPrevious) {
              go(-1)
              return
            }

            if (dx < 0 && hasNext) {
              go(1)
            }
          }}
          onPointerCancel={() => {
            swipeRef.current = null
          }}
        >
          {outgoing ? (
            <div
              className={slideClass(outgoing.dir, "leaving")}
              aria-hidden="true"
            >
              <Image
                src={outgoing.src}
                alt=""
                fill
                sizes="96vw"
                draggable={false}
                className="certs-lightbox__image"
              />
            </div>
          ) : null}
          <div key={current.src} className={slideClass(current.dir, "entering")}>
            <Image
              src={current.src}
              alt={current.alt}
              fill
              sizes="96vw"
              priority
              draggable={false}
              className="certs-lightbox__image"
            />
          </div>
        </div>
      </div>
      <div className="certs-lightbox__meta">
        <p key={current.alt} className="certs-lightbox__title">
          {current.alt}
        </p>
        {counter ? (
          <p key={counter} className="certs-lightbox__counter">
            {counter}
          </p>
        ) : null}
      </div>
    </div>,
    document.body
  )
}

export default Lightbox
