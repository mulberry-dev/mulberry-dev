"use client"

import { stripLocale } from "@/lib/locale"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

const VisitTracker = () => {
  const pathname = usePathname()

  useEffect(() => {
    const path = stripLocale(pathname)
    if (!pathname || path.startsWith("/admin") || path.startsWith("/api")) return

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      const locale = pathname === "/es" || pathname.startsWith("/es/") ? "es" : "en"
      void fetch("/api/visits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          path: pathname,
          referrer: document.referrer || "",
          locale
        }),
        keepalive: true,
        signal: controller.signal
      }).catch(() => undefined)
    }, 400)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [pathname])

  return null
}

export default VisitTracker
