"use client"

import TypeCopy from "@/components/terminal/TypeCopy"
import type { CSSProperties } from "react"

const FitLine = ({
  text,
  max = "2.75rem",
  caret = true,
  typed = true,
  typeOnMount = false,
  initialDelay = 0
}: {
  text: string
  max?: string
  caret?: boolean
  typed?: boolean
  typeOnMount?: boolean
  initialDelay?: number
}) => (
  <span
    className="fit-line"
    style={{ "--fit-chars": Math.max(text.length, 1), "--fit-max": max } as CSSProperties}
  >
    <span className="fit-line__text">
      {typed ? (
        <TypeCopy
          text={text}
          block
          caret={caret}
          typeOnMount={typeOnMount}
          initialDelay={initialDelay}
        />
      ) : (
        text
      )}
    </span>
  </span>
)

export default FitLine
