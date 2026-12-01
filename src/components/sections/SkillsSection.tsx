"use client"

import "@/styles/scss/sections/skills.scss"
import LazyOnView from "@/components/LazyOnView"
import TerminalPrompt from "@/components/terminal/TerminalPrompt"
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
import { WORKSPACE } from "@/data/workspace"
import { markProgrammaticSectionScroll } from "@/lib/sectionNav"
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react"

const PROOF_ICONS: SiteIconName[] = ["app", "globe", "rocket", "connect", "layers"]

// One light per capability, in the same order as skills.capabilities.
const SERVICE_TONES = [
  { glow: "#20e0d2", deep: "#3d7bff" },
  { glow: "#3d7bff", deep: "#6366f1" },
  { glow: "#ab55f7", deep: "#8b5cf6" },
  { glow: "#22d3ee", deep: "#17c3b2" },
  { glow: "#ff9900", deep: "#ff7a3d" }
] as const

const toneOf = (index: number) => SERVICE_TONES[index] ?? SERVICE_TONES[0]

const toneStyle = (index: number): CSSProperties => {
  const tone = toneOf(index)

  return {
    "--beat-glow": tone.glow,
    "--beat-deep": tone.deep,
    "--icon-stroke": `url("#services-icon-gradient-${index}")`
  } as CSSProperties
}

const SceneFallback = () => (
  <div className="services-scene-fallback" aria-hidden="true" />
)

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
  index?: string
  title?: string
  kicker?: string
  copy?: readonly string[]
  items?: readonly { icon: SiteIconName; label: string }[]
  tech?: readonly string[]
}) => (
  <div className="services-copy">
    {index && title ? (
      <Reveal type="eyebrow">
        <h3 className="services-copy__index">
          <span>{index}</span>
          <span> / {title}</span>
        </h3>
      </Reveal>
    ) : null}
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
  children,
  stage,
  accent
}: {
  children: ReactNode
  stage: ReactNode
  accent?: BuildAccent
}) => (
  <RevealGroup
    className={[
      "services-capability",
      accent ? `services-capability--${accent}` : ""
    ]
      .filter(Boolean)
      .join(" ")}
    mode="auto"
    stagger={40}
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
  <div className="held-hero services-hero" style={toneStyle(active)}>
    <svg
      className="services-hero__defs"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {SERVICE_TONES.map((tone, index) => (
          <linearGradient
            key={tone.glow}
            id={`services-icon-gradient-${index}`}
            gradientUnits="userSpaceOnUse"
            x1="1"
            y1="1"
            x2="23"
            y2="23"
          >
            <stop offset="0%" stopColor={tone.glow} />
            <stop offset="100%" stopColor={tone.deep} />
          </linearGradient>
        ))}
      </defs>
    </svg>

    <div className="held-hero__stage">
      {items.map((item, index) => (
        <div
          key={item.title}
          className={sceneBeatClass(
            "held-hero-beat services-beat",
            index,
            active,
            !held
          )}
          style={toneStyle(index)}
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

const LayerPanel = ({
  open,
  id,
  labelledBy,
  children
}: {
  open: boolean
  id: string
  labelledBy: string
  children: ReactNode
}) => {
  const ref = useRef<HTMLDivElement>(null)

  // React 18 drops a boolean `inert` prop, so set the attribute directly.
  useEffect(() => {
    ref.current?.toggleAttribute("inert", !open)
  }, [open])

  return (
    <div
      ref={ref}
      id={id}
      className="services-layer__panel"
      role="region"
      aria-labelledby={labelledBy}
      aria-hidden={!open}
    >
      <div className="services-layer__clip">
        <div className="services-layer__body">{children}</div>
      </div>
    </div>
  )
}

const Services = () => {
  const { t } = useI18n()
  const [openIds, setOpenIds] = useState<string[]>([])
  const [armed, setArmed] = useState(false)
  const [moreSeen, setMoreSeen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)
  const railLabels = [
    t.skills.rail.frontend,
    t.skills.rail.backend,
    t.skills.rail.connected,
    t.skills.rail.modernize
  ]
  const chapterIcons: SiteIconName[] = [
    "frontend",
    "systems",
    "connect",
    "modernize"
  ]
  const chapterKickers = [
    t.skills.interfaces.kicker,
    t.skills.systems.kicker,
    t.skills.connected.kicker,
    t.skills.modernization.kicker
  ]
  const allOpen = BUILD_SECTIONS.every((section) => openIds.includes(section.id))

  const toggleLayer = (id: string) => {
    setOpenIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  const toggleAll = () => {
    setOpenIds((current) =>
      BUILD_SECTIONS.every((section) => current.includes(section.id))
        ? []
        : BUILD_SECTIONS.map((section) => section.id)
    )
  }

  useEffect(() => {
    setArmed(true)
  }, [])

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
    const id = window.location.hash.replace("#", "")

    if (!BUILD_SECTIONS.some((section) => section.id === id)) {
      return
    }

    setOpenIds((current) => (current.includes(id) ? current : [...current, id]))

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    markProgrammaticSectionScroll(reduced ? 400 : 900)
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start"
      })
    }, reduced ? 0 : 80)

    return () => window.clearTimeout(timer)
  }, [])

  const layerDetail = (id: string) => {
    if (id === "build-interfaces") {
      return (
        <Capability
          accent={BUILD_INTERFACES.accent}
          stage={
            <LazyOnView minHeight="11rem">
              <ProductScene />
            </LazyOnView>
          }
        >
          <CopyBlock
            items={BUILD_INTERFACES.items.map((item, index) => ({
              ...item,
              label: t.skills.interfaces.items[index] ?? item.label
            }))}
            tech={BUILD_INTERFACES.tech}
          />
        </Capability>
      )
    }

    if (id === "build-systems") {
      return (
        <Capability
          accent={BUILD_SYSTEMS.accent}
          stage={
            <LazyOnView minHeight="11rem">
              <ArchitectureScene />
            </LazyOnView>
          }
        >
          <CopyBlock
            items={BUILD_SYSTEMS.items.map((item, index) => ({
              ...item,
              label: t.skills.systems.items[index] ?? item.label
            }))}
            tech={BUILD_SYSTEMS.tech}
          />
        </Capability>
      )
    }

    if (id === "build-connected") {
      return (
        <Capability
          accent={BUILD_CONNECTED.accent}
          stage={
            <LazyOnView minHeight="11rem">
              <ConnectedScene />
            </LazyOnView>
          }
        >
          <CopyBlock
            items={BUILD_CONNECTED.items.map((item, index) => ({
              ...item,
              label: t.skills.connected.items[index] ?? item.label
            }))}
            tech={BUILD_CONNECTED.tech}
          />
        </Capability>
      )
    }

    if (id === "build-modernize") {
      return (
        <Capability
          accent={BUILD_MODERNIZATION.accent}
          stage={
            <LazyOnView minHeight="11rem">
              <ModernizeScene />
            </LazyOnView>
          }
        >
          <CopyBlock copy={t.skills.modernization.copy} />
        </Capability>
      )
    }

    return null
  }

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
              allOpen ? "is-open" : "",
              armed ? "is-armed" : "",
              moreSeen ? "is-seen" : ""
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="services-more__intro">
              <div className="services-more__kicker">
                <span className="workspace-header__index" aria-hidden="true">
                  {WORKSPACE.skills.index}.
                </span>
                <TerminalPrompt path={WORKSPACE.skills.path} />
              </div>
              <p className="services-more__lead">
                <TypeCopy text={t.skills.deliveryLead} />
              </p>
              {/* Help text guiding user to click layers to see how they work */}
              <p className="services-more__help">
                <TypeCopy text={t.skills.deliveryHelp} />
              </p>
            </div>
            <div
              className="services-layers"
              role="list"
              aria-label={t.skills.deliveryChapters}
            >
              {BUILD_SECTIONS.map((section, sectionIndex) => {
                const open = openIds.includes(section.id)
                const toggleId = `${section.id}-toggle`
                const panelId = `${section.id}-panel`

                return (
                  <article
                    key={section.id}
                    id={section.id}
                    className={[
                      "services-layer",
                      `services-layer--${section.accent}`,
                      open ? "is-open" : ""
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{ "--chapter-i": sectionIndex } as CSSProperties}
                    role="listitem"
                  >
                    <h3 className="services-layer__heading">
                      <button
                        type="button"
                        id={toggleId}
                        className="services-layer__toggle"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => toggleLayer(section.id)}
                      >
                        <span className="services-layer__head">
                          <span className="services-layer__index" aria-hidden="true">
                            {section.index}
                            <span className="services-layer__head-icon" aria-hidden="true">
                              <SiteIcon name={chapterIcons[sectionIndex]} />
                            </span>
                          </span>
                          <span className="services-layer__go" aria-hidden="true" />
                        </span>
                        <span className="services-layer__label">
                          {railLabels[sectionIndex] ?? section.label}
                        </span>
                        <span className="services-layer__kicker">
                          {chapterKickers[sectionIndex]}
                        </span>
                      </button>
                    </h3>
                    <LayerPanel open={open} id={panelId} labelledBy={toggleId}>
                      {layerDetail(section.id)}
                    </LayerPanel>
                  </article>
                )
              })}
            </div>
            <div className="services-more__bar">
              <button
                type="button"
                id="services-more-toggle"
                className="services-more__toggle"
                aria-expanded={allOpen}
                aria-controls={BUILD_SECTIONS.map((section) => `${section.id}-panel`).join(" ")}
                onClick={toggleAll}
              >
                <span className="services-more__toggle-label">
                  {allOpen
                    ? t.skills.viewLess
                    : t.skills.viewMore.replace("{count}", String(BUILD_SECTIONS.length))}
                </span>
                <span className="services-more__caret" aria-hidden="true" />
              </button>
            </div>
            <div className="services-stack-reveal">
              <div className="services-layer__clip">
                <footer className="services-foot">
                  <LazyOnView minHeight="12rem">
                    <StackTerminal />
                  </LazyOnView>
                </footer>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default Services
