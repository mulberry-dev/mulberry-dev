"use client"

import ScrollScene from "@/components/ui/ScrollScene"
import type { ReactNode } from "react"

/**
 * Shared held-scroll hero used by Home and Services.
 * Same ScrollScene contract as the home intro — do not fork a second sticky
 * implementation for section heroes.
 */
const HeldHeroScene = ({
  frames,
  className = "",
  holdFrom = 0,
  children
}: {
  frames: number
  className?: string
  holdFrom?: number
  children: (active: number, progress: number, held: boolean) => ReactNode
}) => (
  <ScrollScene
    frames={frames}
    holdFrom={holdFrom}
    className={["held-hero-scene", className].filter(Boolean).join(" ")}
  >
    {children}
  </ScrollScene>
)

export default HeldHeroScene
