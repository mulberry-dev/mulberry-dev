"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

const AdminFrame = ({ children }: { children: ReactNode }) => {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    document.documentElement.classList.add("is-admin")
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.documentElement.classList.remove("is-admin")
      document.body.style.overflow = previous
    }
  }, [])

  const frame = <div className="admin-root">{children}</div>
  if (!mounted) return frame
  return createPortal(frame, document.body)
}

export default AdminFrame
