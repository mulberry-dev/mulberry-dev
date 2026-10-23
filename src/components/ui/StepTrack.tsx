import type { CSSProperties } from "react"

const stepClass = (index: number, active: number) =>
  index === active
    ? "step-track__step is-active"
    : index < active
      ? "step-track__step is-done"
      : "step-track__step"

/** Segmented progress bar; inside a held ScrollScene the active segment fills with scroll. */
const StepTrack = ({
  labels,
  active,
  className = "",
  ariaLabel,
  onSelect
}: {
  labels: readonly string[]
  active: number
  className?: string
  ariaLabel?: string
  onSelect?: (index: number) => void
}) => {
  const Root = onSelect ? "nav" : "div"

  return (
    <Root
      className={["step-track", onSelect ? "step-track--interactive" : "", className]
        .filter(Boolean)
        .join(" ")}
      aria-label={ariaLabel}
    >
      {labels.map((label, index) => {
        const style = { "--step-index": index } as CSSProperties
        const current = index === active ? ("step" as const) : undefined
        const bar = (
          <span className="step-track__bar">
            <span className="step-track__fill" />
          </span>
        )

        return onSelect ? (
          <button
            key={index}
            type="button"
            className={stepClass(index, active)}
            style={style}
            aria-label={label}
            aria-current={current}
            onClick={() => onSelect(index)}
          >
            {bar}
          </button>
        ) : (
          <span
            key={index}
            className={stepClass(index, active)}
            style={style}
            aria-current={current}
            title={label}
          >
            {bar}
          </span>
        )
      })}
    </Root>
  )
}

export default StepTrack
