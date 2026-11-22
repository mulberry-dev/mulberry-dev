"use client"

import "@/styles/scss/sections/skills.scss"
import LazyOnView from "@/components/LazyOnView"
import TypeCopy from "@/components/terminal/TypeCopy"
import Container from "@/components/ui/Container"
import Reveal, { RevealGroup } from "@/components/ui/Reveal"
import HeldHeroScene from "@/components/ui/HeldHeroScene"
import SceneProgress, { sceneBeatClass } from "@/components/ui/SceneProgress"
import SiteIcon, { SiteIconName } from "@/components/ui/SiteIcon"
import dynamic from "next/dynamic"
import { useI18n } from "@/i18n/useI18n"
import {
  BUILD_CONNECTED,
  BUILD_INTERFACES,
  BUILD_MODERNIZATION,
  BUILD_SECTIONS,
  BUILD_SYSTEMS,
  type BuildAccent
} from "@/data/whatIBuild"
import { markProgrammaticSectionScroll } from "@/lib/sectionNav"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react"

const PROOF_ICONS: SiteIconName[] = ["app", "globe", "rocket", "connect", "layers"]

const SceneFallback = () => (
  <div className="services-scene-fallback" aria-hidden="true" />
)

// Desktop lays the four layers in rows. Cards in one row share a top edge,
// so a "last top past the marker" spy always skips the left card.
const activeLayerId = (nodes: HTMLElement[]) => {
  const marker = window.innerHeight * 0.34
  const rows: { top: number; bottom: number; ids: string[] }[] = []

  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    const row = rows[rows.length - 1]

    if (row && Math.abs(rect.top - row.top) < 16) {
      row.ids.push(node.id)
      row.bottom = Math.max(row.bottom, rect.bottom)
      continue
    }

    rows.push({ top: rect.top, bottom: rect.bottom, ids: [node.id] })
  }

  const first = rows[0]

  if (!first || first.top > marker) {
    return nodes[0].id
  }

  let rowIndex = 0

  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].top <= marker) {
      rowIndex = index
    }
  }

  const row = rows[rowIndex]
  const nextTop = rows[rowIndex + 1]?.top ?? row.bottom
  const span = Math.max(nextTop - row.top, 1)
  const through = Math.min(Math.max((marker - row.top) / span, 0), 0.999)
  const column = Math.min(row.ids.length - 1, Math.floor(through * row.ids.length))

  return row.ids[column]
}

const ProductScene = dynamic(() => import("@/components/build/ProductScene"), {
  loading: SceneFallback
})
const ArchitectureScene = dynamic(
  () => import("@/components/build/ArchitectureScene"),
  { loading: SceneFallback }
)
const ConnectedScene = dynamic(
  () => import("@/components/build/ConnectedScene"),
  { loading: SceneFallback }
)
const ModernizeScene = dynamic(
  () => import("@/components/build/ModernizeScene"),
  { loading: SceneFallback }
)
const StackTerminal = dynamic(() => import("@/components/build/StackTerminal"), {
  loading: SceneFallback
})

const CopyBlock = ({
  index,
  title,
  kicker,
  copy = [],
  items,
  tech
}: {
  index: string
  title: string
  kicker?: string
  copy?: readonly string[]
  items?: readonly { icon: SiteIconName; label: string }[]
  tech?: readonly string[]
}) => (
  <div className="services-copy">
    <Reveal type="eyebrow">
      <h3 className="services-copy__index">
        <span>{index}</span>
        <span> / {title}</span>
      </h3>
    </Reveal>
    {kicker ? (
      <Reveal type="text" as="p" className="services-copy__kicker">
        <TypeCopy text={kicker} />
      </Reveal>
    ) : null}
    {copy.length ? (
      <Reveal type="text" as="p" className="services-copy__body">
        {copy.map((line, lineIndex) => (
          <TypeCopy key={lineIndex} text={line} block />
        ))}
      </Reveal>
    ) : null}
    {items ? (
      <ul className="services-copy__items">
        {items.map((item) => (
          <Reveal key={item.icon} as="li" type="chip">
            <span aria-hidden="true">
              <SiteIcon name={item.icon} />
            </span>
            <TypeCopy text={item.label} />
          </Reveal>
        ))}
      </ul>
    ) : null}
    {tech ? (
      <Reveal type="text" as="p" className="services-copy__tech">
        {tech.join(" · ")}
      </Reveal>
    ) : null}
  </div>
)

const Capability = ({
  id,
  children,
  stage,
  accent,
  selected
}: {
  id: string
  children: ReactNode
  stage: ReactNode
  accent?: BuildAccent
  selected?: boolean
}) => (
  <RevealGroup
    id={id}
    className={[
      "services-capability",
      accent ? `services-capability--${accent}` : "",
      selected ? "is-active" : ""
    ]
      .filter(Boolean)
      .join(" ")}
    mode="scroll"
    stagger={56}
  >
    <div className="services-capability__copy">
      {children}
    </div>
    <Reveal type="image" className="services-capability__stage">
      {stage}
    </Reveal>
  </RevealGroup>
)

type ServiceItem = {
  title: string
  text: string
}

const ServicesBeats = ({
  active,
  held,
  items,
  sectionLabel,
  headline,
  progressLabel
}: {
  active: number
  held: boolean
  items: readonly ServiceItem[]
  sectionLabel: string
  headline: string
  progressLabel: string
}) => (
  <div className="held-hero services-hero">
    <svg
      className="services-hero__defs"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id="services-icon-gradient"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="24"
          y2="24"
        >
          <stop offset="0%" stopColor="var(--brand-cyan)" />
          <stop offset="52%" stopColor="var(--brand-blue)" />
          <stop offset="100%" stopColor="var(--brand-purple)" />
        </linearGradient>
      </defs>
    </svg>

    <div className="held-hero__stage">
      {items.map((item, index) => (
        <div
          key={item.title}
          className={sceneBeatClass("held-hero-beat", index, active, !held)}
          aria-hidden={held && index !== active ? true : undefined}
        >
          <div className="services-beat__inner">
            <p className="services-beat__eyebrow">{sectionLabel}</p>
            <p className="services-beat__context">{headline}</p>
            <h2 className="services-beat__title gradient-text">{item.title}</h2>
            <span className="services-beat__icon" aria-hidden="true">
              <SiteIcon name={PROOF_ICONS[index] ?? "puzzle"} />
            </span>
            <p className="services-beat__copy">{item.text}</p>
          </div>
        </div>
      ))}
    </div>

    <SceneProgress
      active={active}
      held={held}
      labels={items.map((item) => item.title)}
      ariaLabel={progressLabel}
      className="held-hero-progress"
    />
  </div>
)

const ServicesSceneFrame = ({
  active,
  held,
  items,
  sectionLabel,
  headline,
  progressLabel
}: {
  active: number
  held: boolean
  items: readonly ServiceItem[]
  sectionLabel: string
  headline: string
  progressLabel: string
}) => (
  <Container className="held-hero-page services-page">
    <ServicesBeats
      active={active}
      held={held}
      items={items}
      sectionLabel={sectionLabel}
      headline={headline}
      progressLabel={progressLabel}
    />
  </Container>
)

const Services = () => {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string>(BUILD_SECTIONS[0].id)
  const [armed, setArmed] = useState(false)
  const [moreSeen, setMoreSeen] = useState(false)
  const [pendingBlock, setPendingBlock] = useState<string | null>(null)
  const selectionRef = useRef<{ id: string | null; hold: boolean }>({
    id: null,
    hold: false
  })
  const wasOpenRef = useRef(false)
  const moreRef = useRef<HTMLDivElement>(null)
  const teaserRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const settleRef = useRef(0)
  const railLabels = [
    t.skills.rail.frontend,
    t.skills.rail.backend,
    t.skills.rail.connected,
    t.skills.rail.modernize
  ]
  const chapterKickers = [
    t.skills.interfaces.kicker,
    t.skills.systems.kicker,
    t.skills.connected.kicker,
    t.skills.modernization.kicker
  ]

  const goToBlock = useCallback((id: string, focus = false) => {
    const node = document.getElementById(id)
    selectionRef.current = { id, hold: true }
    setActive(id)

    if (!node) {
      selectionRef.current.hold = false
      return
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const behavior: ScrollBehavior = reduced ? "auto" : "smooth"
    markProgrammaticSectionScroll(reduced ? 400 : 1600)

    if (focus) {
      if (!node.hasAttribute("tabindex")) {
        node.setAttribute("tabindex", "-1")
      }
      node.focus({ preventScroll: true })
    }

    node.scrollIntoView({ behavior, block: "start" })
    node.classList.remove("is-targeted")
    void node.offsetWidth
    node.classList.add("is-targeted")

    // Lazy scenes above the target can grow mid-scroll and push it down.
    window.clearTimeout(settleRef.current)
    settleRef.current = window.setTimeout(() => {
      const margin = Number.parseFloat(getComputedStyle(node).scrollMarginTop) || 0

      if (Math.abs(node.getBoundingClientRect().top - margin) > 40) {
        markProgrammaticSectionScroll(reduced ? 400 : 1100)
        node.scrollIntoView({ behavior, block: "start" })
      }

      window.setTimeout(() => {
        if (selectionRef.current.id === id) {
          selectionRef.current.hold = false
        }
      }, reduced ? 80 : 480)
    }, reduced ? 160 : 1100)
  }, [])

  useEffect(() => () => window.clearTimeout(settleRef.current), [])

  const openToBlock = (id: string) => {
    selectionRef.current = { id, hold: true }
    setActive(id)

    if (open) {
      goToBlock(id, true)
      return
    }

    setPendingBlock(id)
    setOpen(true)
  }

  // React 18 drops a boolean `inert` prop, so set the attribute directly.
  useEffect(() => {
    panelRef.current?.toggleAttribute("inert", !open)
    teaserRef.current?.toggleAttribute("inert", open)
  }, [open])

  // Scroll only after the panel has expanded, otherwise the target offset is stale.
  useEffect(() => {
    if (!open || !pendingBlock) {
      return
    }

    const panel = document.getElementById("services-more-panel")
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let done = false

    const run = () => {
      if (done) {
        return
      }

      done = true
      goToBlock(pendingBlock, true)
      setPendingBlock(null)
    }

    if (reduced || !panel) {
      run()
      return
    }

    const onEnd = (event: TransitionEvent) => {
      if (event.target === panel && event.propertyName === "grid-template-rows") {
        run()
      }
    }

    panel.addEventListener("transitionend", onEnd)
    const timer = window.setTimeout(run, 900)

    return () => {
      panel.removeEventListener("transitionend", onEnd)
      window.clearTimeout(timer)
    }
  }, [open, pendingBlock, goToBlock])

  useEffect(() => {
    const node = moreRef.current

    if (!node) {
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMoreSeen(true)
          observer.disconnect()
        }
      },
      { threshold: 0.35 }
    )
    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) {
      return
    }

    const nodes = BUILD_SECTIONS.map((section) =>
      document.getElementById(section.id)
    ).filter((node): node is HTMLElement => Boolean(node))

    if (!nodes.length) {
      return
    }

    const select = (id: string) => {
      setActive((current) => (current === id ? current : id))
    }

    const update = () => {
      const pinned = selectionRef.current

      if (pinned.id && pinned.hold) {
        select(pinned.id)
        return
      }

      if (pinned.id) {
        const chosen = document.getElementById(pinned.id)

        if (chosen) {
          const rect = chosen.getBoundingClientRect()
          const stillShown =
            rect.bottom > window.innerHeight * 0.18 &&
            rect.top < window.innerHeight * 0.82

          if (stillShown) {
            select(pinned.id)
            return
          }
        }

        selectionRef.current = { id: null, hold: false }
      }

      const services = document.getElementById("services")

      if (services && services.getBoundingClientRect().top >= -24) {
        select(BUILD_SECTIONS[0].id)
        return
      }

      select(activeLayerId(nodes))
    }

    let frame = 0
    const schedule = () => {
      if (frame) {
        return
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }

    update()

    const observer = new IntersectionObserver(schedule, {
      root: null,
      rootMargin: "-22% 0px -52% 0px",
      threshold: [0, 0.25, 0.5, 0.75, 1]
    })

    nodes.forEach((node) => observer.observe(node))
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)

    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)

      if (frame) {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [open])

  useEffect(() => {
    setArmed(true)
  }, [])

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      selectionRef.current = { id: null, hold: false }
    }

    wasOpenRef.current = open
  }, [open])

  useEffect(() => {
    const id = window.location.hash.replace("#", "")

    if (id && BUILD_SECTIONS.some((section) => section.id === id)) {
      selectionRef.current = { id, hold: true }
      setActive(id)
      setPendingBlock(id)
      setOpen(true)
    }
  }, [])

  return (
    <section
      id="services"
      className="services-intro is-reveal-ready is-complete"
      data-section-path="/skills"
      aria-label={t.skills.ariaLabel}
      tabIndex={-1}
    >
      {/* Held hero is isolated like Home — no siblings inside the sticky track. */}
      <HeldHeroScene
        frames={t.skills.capabilities.length}
        className="services-held-scene"
      >
        {(activeFrame, _progress, held) => (
          <ServicesSceneFrame
            active={activeFrame}
            held={held}
            items={t.skills.capabilities}
            sectionLabel={t.workspace.skills}
            headline={t.skills.headline}
            progressLabel={t.skills.proofProgress}
          />
        )}
      </HeldHeroScene>

      <Container className="services-page services-page--delivery">
          <div className="services-terminal">
          <div
            ref={moreRef}
            className={[
              "services-more",
              open ? "is-open" : "",
              armed ? "is-armed" : "",
              moreSeen ? "is-seen" : ""
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="services-more__intro">
              <p className="services-more__kicker">
                <span aria-hidden="true">{"// "}</span>
                {t.skills.deliveryKicker}
              </p>
              <p className="services-more__lead">
                <TypeCopy text={t.skills.deliveryLead} />
              </p>
            </div>
            <div
              ref={teaserRef}
              className="services-more__teaser"
              aria-hidden={open || undefined}
            >
              <div className="services-more__teaser-clip">
                <nav
                  className="services-more__chapters"
                  aria-label={t.skills.deliveryChapters}
                >
                  {BUILD_SECTIONS.map((section, sectionIndex) => (
                    <button
                      key={`chapter-${section.id}`}
                      type="button"
                      className={[
                        "services-more__chapter",
                        `services-more__chapter--${section.accent}`,
                        (open || pendingBlock) && active === section.id ? "is-active" : ""
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{ "--chapter-i": sectionIndex } as CSSProperties}
                      aria-controls="services-more-panel"
                      aria-expanded={open}
                      aria-current={
                        (open || pendingBlock) && active === section.id ? "true" : undefined
                      }
                      onClick={() => openToBlock(section.id)}
                    >
                      <span className="services-more__chapter-head">
                        <span className="services-more__chapter-index" aria-hidden="true">
                          {section.index}
                        </span>
                        <span className="services-more__chapter-go" aria-hidden="true" />
                      </span>
                      <span className="services-more__chapter-label">
                        {railLabels[sectionIndex] ?? section.label}
                      </span>
                      <span className="services-more__chapter-kicker">
                        {chapterKickers[sectionIndex]}
                      </span>
                    </button>
                  ))}
                </nav>
              </div>
            </div>
            <div className="services-more__bar">
              <button
                type="button"
                id="services-more-toggle"
                className="services-more__toggle"
                aria-expanded={open}
                aria-controls="services-more-panel"
                onClick={() => setOpen((current) => !current)}
              >
                <span className="services-more__toggle-label">
                  {open
                    ? t.skills.viewLess
                    : t.skills.viewMore.replace("{count}", String(BUILD_SECTIONS.length))}
                </span>
                <span className="services-more__caret" aria-hidden="true" />
              </button>
            </div>
            <section
              ref={panelRef}
              className="services-more__panel"
              id="services-more-panel"
              aria-labelledby="services-more-toggle"
              aria-hidden={!open}
            >
              <div className="services-more__clip">
                <div className="services-more__body">
                  <nav className="services-rail" aria-label={t.nav.onThisPage}>
                    {BUILD_SECTIONS.map((section, sectionIndex) => (
                      <button
                        key={section.id}
                        type="button"
                        className={[
                          "services-rail__item",
                          "accent" in section
                            ? `services-rail__item--${section.accent}`
                            : "",
                          active === section.id ? "is-active" : ""
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => goToBlock(section.id)}
                        aria-current={active === section.id ? "true" : undefined}
                      >
                        <span className="services-rail__index">{section.index}</span>
                        <span className="services-rail__label">
                          <TypeCopy
                            text={railLabels[sectionIndex] ?? section.label}
                            caret={false}
                          />
                        </span>
                      </button>
                    ))}
                  </nav>

                  <nav className="services-jump" aria-label={t.nav.onThisPage}>
                    {BUILD_SECTIONS.map((section, sectionIndex) => (
                      <button
                        key={`jump-${section.id}`}
                        type="button"
                        className={[
                          "services-jump__item",
                          "accent" in section
                            ? `services-jump__item--${section.accent}`
                            : "",
                          active === section.id ? "is-active" : ""
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => goToBlock(section.id)}
                        aria-current={active === section.id ? "true" : undefined}
                      >
                        <span aria-hidden="true">{section.index}</span>
                        {railLabels[sectionIndex] ?? section.label}
                      </button>
                    ))}
                  </nav>

                  <div className="services-capability-board">
                    <Capability
                      id="build-interfaces"
                      accent={BUILD_INTERFACES.accent}
                      selected={open && active === "build-interfaces"}
                      stage={
                        <LazyOnView minHeight="18.25rem">
                          <ProductScene />
                        </LazyOnView>
                      }
                    >
                      <CopyBlock
                        index={BUILD_INTERFACES.index}
                        title={BUILD_INTERFACES.title}
                        kicker={t.skills.interfaces.kicker}
                        items={BUILD_INTERFACES.items.map((item, index) => ({
                          ...item,
                          label: t.skills.interfaces.items[index] ?? item.label
                        }))}
                        tech={BUILD_INTERFACES.tech}
                      />
                    </Capability>

                    <Capability
                      id="build-systems"
                      accent={BUILD_SYSTEMS.accent}
                      selected={open && active === "build-systems"}
                      stage={
                        <LazyOnView minHeight="18.25rem">
                          <ArchitectureScene />
                        </LazyOnView>
                      }
                    >
                      <CopyBlock
                        index={BUILD_SYSTEMS.index}
                        title={BUILD_SYSTEMS.title}
                        kicker={t.skills.systems.kicker}
                        items={BUILD_SYSTEMS.items.map((item, index) => ({
                          ...item,
                          label: t.skills.systems.items[index] ?? item.label
                        }))}
                        tech={BUILD_SYSTEMS.tech}
                      />
                    </Capability>

                    <Capability
                      id="build-connected"
                      accent={BUILD_CONNECTED.accent}
                      selected={open && active === "build-connected"}
                      stage={
                        <LazyOnView minHeight="18.25rem">
                          <ConnectedScene />
                        </LazyOnView>
                      }
                    >
                      <CopyBlock
                        index={BUILD_CONNECTED.index}
                        title={BUILD_CONNECTED.title}
                        kicker={t.skills.connected.kicker}
                        items={BUILD_CONNECTED.items.map((item, index) => ({
                          ...item,
                          label: t.skills.connected.items[index] ?? item.label
                        }))}
                      />
                    </Capability>

                    <Capability
                      id="build-modernize"
                      accent={BUILD_MODERNIZATION.accent}
                      selected={open && active === "build-modernize"}
                      stage={
                        <LazyOnView minHeight="18.25rem">
                          <ModernizeScene />
                        </LazyOnView>
                      }
                    >
                      <CopyBlock
                        index={BUILD_MODERNIZATION.index}
                        title={BUILD_MODERNIZATION.title}
                        kicker={t.skills.modernization.kicker}
                        copy={t.skills.modernization.copy}
                      />
                    </Capability>
                  </div>

                  <footer className="services-foot">
                    <p className="services-foot__evidence">
                      <TypeCopy text={t.skills.stackEvidence} />
                    </p>
                    <LazyOnView minHeight="12rem">
                      <StackTerminal />
                    </LazyOnView>
                  </footer>
                </div>
              </div>
            </section>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default Services
