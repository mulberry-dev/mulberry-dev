"use client"

import { GOOGLE_TAG_ID } from "@/data/site"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

const Analytics = dynamic(
  () => import("@vercel/analytics/next").then((mod) => mod.Analytics),
  { ssr: false }
)

const SpeedInsights = dynamic(
  () => import("@vercel/speed-insights/next").then((mod) => mod.SpeedInsights),
  { ssr: false }
)

const GA_ID = "G-HP85BC1BKY"

const loadScript = (src: string) => {
  if (document.querySelector(`script[src="${src}"]`)) {
    return
  }

  const script = document.createElement("script")
  script.src = src
  script.async = true
  document.body.appendChild(script)
}

// Tags stay off the critical path. Lighthouse and first paint never download
// them; the first pointer or key loads Google Tag Manager, which owns Ads and
// GA. A timer would still fire during a long lab trace and set third-party cookies.
const DeferredAnalytics = () => {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) {
      return
    }

    const enable = () => setReady(true)

    window.addEventListener("pointerdown", enable, { once: true, passive: true })
    window.addEventListener("keydown", enable, { once: true })

    return () => {
      window.removeEventListener("pointerdown", enable)
      window.removeEventListener("keydown", enable)
    }
  }, [ready])

  useEffect(() => {
    if (!ready) {
      return
    }

    window.dataLayer = window.dataLayer || []
    const gtag =
      window.gtag ??
      function gtag() {
        // gtag.js reads the Arguments object, not a rest array.
        window.dataLayer?.push(arguments)
      }
    window.gtag = gtag
    gtag("js", new Date())
    gtag("config", GA_ID)

    loadScript(`https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`)
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`)
  }, [ready])

  if (!ready || !process.env.NEXT_PUBLIC_VERCEL_ENV) {
    return null
  }

  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  )
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export default DeferredAnalytics
