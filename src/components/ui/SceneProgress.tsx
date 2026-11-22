import StepTrack from "@/components/ui/StepTrack"

export const sceneBeatClass = (
  className: string,
  index: number,
  active: number,
  stacked: boolean
) => {
  if (stacked) {
    return `${className} is-flat`
  }

  if (index === active) {
    return `${className} is-on`
  }

  if (index < active) {
    return `${className} is-past`
  }

  return `${className} is-next`
}

const SceneProgress = ({
  active,
  held,
  labels,
  ariaLabel,
  className
}: {
  active: number
  held: boolean
  labels: readonly string[]
  ariaLabel: string
  className: string
}) => (
  <div
    className={held ? `${className} is-held` : className}
    role="group"
    aria-label={ariaLabel}
  >
    <p className={`${className}__meta`} aria-hidden="true">
      <span className={`${className}__count`}>
        {String(active + 1).padStart(2, "0")}
        <span className={`${className}__total`}>
          /{String(labels.length).padStart(2, "0")}
        </span>
      </span>
      <span key={active} className={`${className}__label`}>
        {labels[active]}
      </span>
    </p>
    <StepTrack labels={labels} active={active} />
  </div>
)

export default SceneProgress
