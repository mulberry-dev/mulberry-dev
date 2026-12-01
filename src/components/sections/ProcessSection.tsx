"use client"

import "@/styles/scss/sections/process.scss"
import FitLine from "@/components/ui/FitLine"
import TypeCopy from "@/components/terminal/TypeCopy"
import WorkspaceHeader from "@/components/terminal/WorkspaceHeader"
import Button from "@/components/ui/Button"
import Container from "@/components/ui/Container"
import ScrollScene from "@/components/ui/ScrollScene"
import SiteIcon from "@/components/ui/SiteIcon"
import { PROCESS_STEPS } from "@/data/process"
import { WORKSPACE } from "@/data/workspace"
import { useI18n } from "@/i18n/useI18n"
import { useEffect, useRef, useState } from "react"

const Process = () => {
  const { t, href } = useI18n()
  const introRef = useRef<HTMLDivElement>(null)
  const [introIn, setIntroIn] = useState(false)

  useEffect(() => {
    const node = introRef.current

    if (!node) {
      return
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")

    if (motion.matches) {
      setIntroIn(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
          setIntroIn(true)
          return
        }

        if (entry.intersectionRatio === 0) {
          setIntroIn(false)
        }
      },
      { threshold: [0, 0.45] }
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  return (
    <section
      id="process"
      data-section-path="/process"
      aria-label={t.process.ariaLabel}
      tabIndex={-1}
    >
      <ScrollScene frames={PROCESS_STEPS.length} className="process-scene">
        {(active, _progress, held) => (
          <Container className="process-page">
            <WorkspaceHeader
              index={WORKSPACE.process.index}
              path={WORKSPACE.process.path}
              title={t.workspace.process}
            />
            <div
              className="process-terminal"
              data-accent={held ? PROCESS_STEPS[active]?.accent : undefined}
            >
              <div className="process-stage">
                <div
                  ref={introRef}
                  className={introIn ? "process-intro is-in" : "process-intro"}
                >
                  <h2 className="process-headline">
                    <FitLine text={t.process.headline} max="2.7rem" />
                  </h2>
                  <p className="process-lead">
                    <FitLine text={t.process.lead} max="1.55rem" />
                  </p>
                </div>

                <ol className="process-steps">
                {PROCESS_STEPS.map((step, index) => {
                  const copy = t.process.steps[index]

                  return (
                    <li
                      key={step.id}
                      className={[
                        "process-step",
                        `process-step--${step.accent}`,
                        held && index === active ? "is-active" : "",
                        held && index < active ? "is-past" : ""
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-current={held && index === active ? "step" : undefined}
                    >
                      <span className="process-step__mark" aria-hidden="true">
                        {step.index}
                      </span>
                      <div className="process-step__top">
                        <span className="process-step__index">{step.index}</span>
                        <span className="process-step__icon" aria-hidden="true">
                          <SiteIcon name={step.icon} />
                        </span>
                      </div>
                      <div className="process-step__copy">
                        <h3>
                          <TypeCopy text={copy?.title ?? step.id} />
                        </h3>
                        <p>
                          <TypeCopy text={copy?.text ?? ""} />
                        </p>
                      </div>
                    </li>
                  )
                })}
                </ol>
              </div>

              <footer className="process-foot">
                <p>
                  <TypeCopy text={t.process.ctaQuestion} />
                </p>
                <Button href={href("/contact")} variant="terminal">
                  <TypeCopy text={t.process.ctaAction} />
                </Button>
              </footer>
            </div>
          </Container>
        )}
      </ScrollScene>
    </section>
  )
}

export default Process
