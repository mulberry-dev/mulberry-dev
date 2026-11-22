"use client"

import { useMotion } from "@/components/particles"
import { useLayoutEffect, useRef, useState } from "react"

export const useHotScene = (threshold = 0.18) => {
  const ref = useRef<HTMLDivElement>(null)
  const motion = useMotion()
  const reducedMotion = motion?.reducedMotion ?? false
  const contentReady = motion?.contentReady ?? true
  const [inView, setInView] = useState(false)
  const lockedRef = useRef(false)

  useLayoutEffect(() => {
    const node = ref.current

    if (reducedMotion) {
      lockedRef.current = true
      setInView(true)
      return
    }

    if (!node || lockedRef.current) {
      return
    }

    // One-shot: once a scene lights up, keep it hot. Toggling is-hot at the
    // intersection boundary makes Safari iOS flicker (opacity/transform snap).
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || lockedRef.current) {
          return
        }

        lockedRef.current = true
        setInView(true)
        observer.disconnect()
      },
      { threshold, rootMargin: "12% 0px -6% 0px" }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [reducedMotion, threshold])

  return {
    ref,
    hot: reducedMotion || (inView && contentReady)
  }
}
