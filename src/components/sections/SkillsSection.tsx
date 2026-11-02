"use client"

import "@/styles/scss/sections/skills.scss"
import LazyOnView from "@/components/LazyOnView"
import TypeCopy from "@/components/terminal/TypeCopy"
import WorkspaceHeader from "@/components/terminal/WorkspaceHeader"
import Container from "@/components/ui/Container"
import Reveal, { RevealGroup } from "@/components/ui/Reveal"
import ScrollScene, { sceneViewport } from "@/components/ui/ScrollScene"
import SiteIcon, { SiteIconName } from "@/components/ui/SiteIcon"
import StepTrack from "@/components/ui/StepTrack"
import dynamic from "next/dynamic"
import { WORKSPACE } from "@/data/workspace"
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
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react"

const PROOF_ICONS: SiteIconName[] = ["app", "globe", "rocket", "connect", "layers"]
// Landscape phones are too short to pin the scene without clipping it.
const HOLD_QUERY = "(min-width: 1024px), (min-height: 500px)"

const SceneFallback = () => (
  <div className="skills-scene-fallback" aria-hidden="true" />
)

const TITLE_MAX = 88
const TITLE_MIN = 16
const LABEL_MAX = 24
const LABEL_MIN = 14

const useFitLine = <T extends HTMLElement>(text: string, max: number, min: number) => {
  const ref = useRef<T>(null)
  const fittedWidth = useRef(0)

  useLayoutEffect(() => {
    const node = ref.current

    if (!node) {
      return
    }

    const fit = (force = false) => {
      const frame = node.parentElement

      if (!frame || frame.clientWidth < 8) {
        return
      }

      const available = frame.clientWidth

      if (!force && Math.abs(available - fittedWidth.current) < 2) {
        return
      }

      fittedWidth.current = available
      node.style.whiteSpace = "nowrap"
      node.style.textWrap = "nowrap"
      node.style.width = "max-content"
      node.style.fontSize = `${max}px`

      const textWidth = node.scrollWidth
      let size = max

      if (textWidth > available) {
        size = Math.max(min, Math.floor((max * available) / textWidth))
      }

      node.style.fontSize = `${size}px`

      while (size > min && node.scrollWidth > available) {
        size -= 1
        node.style.fontSize = `${size}px`
      }

      node.style.width = "100%"

      if (size <= min && node.scrollWidth > node.clientWidth + 1) {
        node.style.whiteSpace = "normal"
        node.style.textWrap = "wrap"
      }
    }

    let alive = true
    const refit = () => {
      if (alive) {
        fit()
      }
    }

    fittedWidth.current = 0
    fit(true)

    const parent = node.parentElement
    const observer = new ResizeObserver(refit)
    if (parent) {
      observer.observe(parent)
    }

    document.fonts?.ready.then(refit)

    return () => {
      alive = false
      observer.disconnect()
    }
  }, [text, max, min])

  return ref
}

const ProofTitle = ({ text }: { text: string }) => {
  const ref = useFitLine<HTMLParagraphElement>(text, TITLE_MAX, TITLE_MIN)

  return (
    <p ref={ref} className="proof-scene__value gradient-text">
      {text}
    </p>
  )
}

const ProofLabel = ({ text }: { text: string }) => {
  const ref = useFitLine<HTMLParagraphElement>(text, LABEL_MAX, LABEL_MIN)

  return (
    <p ref={ref} className="proof-scene__label">
      {text}
    </p>
  )
}

const padIndex = (value: number) => String(value).padStart(2, "0")

const useProofReveal = (count: number) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [seen, setSeen] = useState<boolean[]>(() => Array(count).fill(false))

  useEffect(() => {
    const stage = stageRef.current

    if (!stage) {
      return
    }

    let visible = false
    // Latch after the stage is actually on screen. iOS Safari reports a pinned
    // stage as briefly out of view while the toolbar moves, and clearing
    // in-view here replayed the service transition.
    const stageObserver = new IntersectionObserver(
      ([entry]) => {
        if (visible) {
          return
        }

        const ratio = entry.isIntersecting ? entry.intersectionRatio : 0

        if (ratio >= 0.32) {
          visible = true
          setInView(true)
        }
      },
      { threshold: [0, 0.32, 0.6, 1] }
    )
    stageObserver.observe(stage)

    const frames = Array.from(
      stage.querySelectorAll<HTMLElement>(".proof-scene__frame")
    )
    const frameObserver = new IntersectionObserver(
      (entries) => {
        const hits = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => frames.indexOf(entry.target as HTMLElement))
          .filter((index) => index >= 0)

        if (!hits.length) {
          return
        }

        hits.forEach((index) => frameObserver.unobserve(frames[index]))
        setSeen((previous) => {
          if (hits.every((index) => previous[index])) {
            return previous
          }

          const next = [...previous]
          hits.forEach((index) => {
            next[index] = true
          })
          return next
        })
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.2 }
    )
    frames.forEach((node) => frameObserver.observe(node))

    return () => {
      stageObserver.disconnect()
      frameObserver.disconnect()
    }
  }, [count])

  return { stageRef, inView, seen }
}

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

const scrollToProofFrame = (index: number, count: number, held: boolean) => {
  const scene = document.querySelector<HTMLElement>(".proof-scene")

  if (!scene || count < 1) {
    return
  }

  const next = Math.max(0, Math.min(count - 1, index))
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const behavior: ScrollBehavior = reduced ? "auto" : "smooth"
  markProgrammaticSectionScroll(reduced ? 240 : 1100)

  if (!held) {
    const target = scene.querySelectorAll<HTMLElement>(".proof-scene__frame")[next]

    if (!target) {
      return
    }

    const top =
      window.scrollY +
      target.getBoundingClientRect().top -
      Math.round(window.innerHeight * 0.22)
    const scroller = document.scrollingElement || document.documentElement
    scroller.scrollTo({ top: Math.max(0, top), behavior })
    return
  }

  const rect = scene.getBoundingClientRect()
  const travel = Math.max(rect.height - sceneViewport(scene), 1)
  const docTop = window.scrollY + rect.top
  const top = Math.max(0, Math.round(docTop + ((next + 0.5) / count) * travel))
  const scroller = document.scrollingElement || document.documentElement
  scroller.scrollTo({ top, behavior })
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
  <div className="skills-copy">
    <Reveal type="eyebrow">
      <h3 className="skills-copy__index">
        <span>{index}</span>
        <span> / {title}</span>
      </h3>
    </Reveal>
    {kicker ? (
      <Reveal type="text" as="p" className="skills-copy__kicker">
        <TypeCopy text={kicker} />
      </Reveal>
    ) : null}
    {copy.length ? (
      <Reveal type="text" as="p" className="skills-copy__body">
        {copy.map((line, lineIndex) => (
          <TypeCopy key={lineIndex} text={line} block />
        ))}
      </Reveal>
    ) : null}
    {items ? (
      <ul className="skills-copy__items">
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
      <Reveal type="text" as="p" className="skills-copy__tech">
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
      "skills-capability",
      accent ? `skills-capability--${accent}` : "",
      selected ? "is-active" : ""
    ]
      .filter(Boolean)
      .join(" ")}
    mode="scroll"
    stagger={56}
  >
    <div className="skills-capability__copy">
      {children}
    </div>
    <Reveal type="image" className="skills-capability__stage">
      {stage}
    </Reveal>
  </RevealGroup>
)

const ProofPager = ({
  items,
  active,
  held,
  label,
  onSelect
}: {
  items: readonly { title: string }[]
  active: number
  held: boolean
  label: string
  onSelect: (index: number) => void
}) => {
  const current = items[active] ?? items[0]

  return (
    <div className="proof-scene__pager">
      <p className="proof-scene__pager-status" aria-live="polite">
        <span className="proof-scene__pager-count">
          <span className="proof-scene__pager-index">{padIndex(active + 1)}</span>
          {" / "}
          {padIndex(items.length)}
        </span>
        <span key={held ? "current" : active} className="proof-scene__pager-current">
          {current?.title}
        </span>
      </p>
      <StepTrack
        className="proof-scene__pager-nav"
        ariaLabel={label}
        labels={items.map((item) => item.title)}
        active={active}
        onSelect={(index) => {
          onSelect(index)
          scrollToProofFrame(index, items.length, held)
        }}
      />
    </div>
  )
}

const Skills = () => {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string>(BUILD_SECTIONS[0].id)
  const [flatActive, setFlatActive] = useState(0)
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
  const { stageRef, inView, seen } = useProofReveal(t.skills.capabilities.length)

  useLayoutEffect(() => {
    const stage = stageRef.current

    if (!stage) {
      return
    }

    let alive = true
    let frame = 0

    const writeSlot = (name: "--proof-title-slot" | "--proof-label-slot", next: number) => {
      if (next <= 0) {
        return
      }

      const current = Number.parseFloat(stage.style.getPropertyValue(name)) || 0

      if (Math.abs(next - current) < 2) {
        return
      }

      stage.style.setProperty(name, `${Math.ceil(next)}px`)
    }

    const syncSlots = () => {
      if (!alive) {
        return
      }

      const titles = stage.querySelectorAll<HTMLElement>(".proof-scene__value")
      const labels = stage.querySelectorAll<HTMLElement>(".proof-scene__label")
      let titleSlot = 0
      let labelSlot = 0

      titles.forEach((node) => {
        titleSlot = Math.max(titleSlot, node.scrollHeight)
      })
      labels.forEach((node) => {
        labelSlot = Math.max(labelSlot, node.scrollHeight)
      })

      writeSlot("--proof-title-slot", titleSlot)
      writeSlot("--proof-label-slot", labelSlot)
    }

    syncSlots()
    const nodes = stage.querySelectorAll<HTMLElement>(
      ".proof-scene__value, .proof-scene__label"
    )
    const schedule = () => {
      if (frame) {
        return
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0
        syncSlots()
      })
    }
    const observer = new ResizeObserver(schedule)
    nodes.forEach((node) => observer.observe(node))
    document.fonts?.ready.then(syncSlots)

    return () => {
      alive = false
      observer.disconnect()

      if (frame) {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [stageRef, t.skills.capabilities])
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

    const panel = document.getElementById("skills-more-panel")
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

      const skills = document.getElementById("skills")

      if (skills && skills.getBoundingClientRect().top >= -24) {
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

  useEffect(() => {
    let scene: HTMLElement | null = null
    let frameObserver: IntersectionObserver | null = null
    let attrObserver: MutationObserver | null = null
    let waitObserver: MutationObserver | null = null
    let frame = 0

    const clearFrameObserver = () => {
      frameObserver?.disconnect()
      frameObserver = null
    }

    const readFlatIndex = () => {
      if (!scene || scene.classList.contains("is-held")) {
        return
      }

      const frames = scene.querySelectorAll<HTMLElement>(".proof-scene__frame")

      if (!frames.length) {
        return
      }

      const marker = Math.min(window.innerHeight * 0.4, 260)
      let next = 0

      for (let index = 0; index < frames.length; index += 1) {
        if (frames[index].getBoundingClientRect().top <= marker) {
          next = index
        }
      }

      setFlatActive((previous) => (previous === next ? previous : next))
    }

    const schedule = () => {
      if (frame) {
        return
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0
        readFlatIndex()
      })
    }

    const watchFlat = () => {
      clearFrameObserver()

      if (!scene || scene.classList.contains("is-held")) {
        return
      }

      const frames = scene.querySelectorAll<HTMLElement>(".proof-scene__frame")

      if (!frames.length) {
        return
      }

      frameObserver = new IntersectionObserver(schedule, {
        root: null,
        rootMargin: "-28% 0px -48% 0px",
        threshold: [0, 0.25, 0.5, 0.75, 1]
      })
      frames.forEach((node) => frameObserver?.observe(node))
      readFlatIndex()
    }

    const attach = () => {
      const next = document.querySelector<HTMLElement>(".proof-scene")

      if (!next) {
        return
      }

      if (next !== scene) {
        attrObserver?.disconnect()
        scene = next
        attrObserver = new MutationObserver(() => {
          watchFlat()
          schedule()
        })
        attrObserver.observe(scene, {
          attributes: true,
          attributeFilter: ["class"]
        })
      }

      watchFlat()
    }

    attach()
    const root = document.querySelector(".site-experience") ?? document.body
    waitObserver = new MutationObserver(attach)
    waitObserver.observe(root, { childList: true, subtree: true })
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)

    return () => {
      clearFrameObserver()
      attrObserver?.disconnect()
      waitObserver?.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)

      if (frame) {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [])

  return (
    <section
      id="skills"
      data-section-path="/skills"
      aria-label={t.skills.ariaLabel}
      tabIndex={-1}
    >
      <Container className="skills-page">
        <div className="skills-terminal">
          <ScrollScene
            frames={t.skills.capabilities.length}
            holdQuery={HOLD_QUERY}
            className={armed ? "proof-scene is-armed" : "proof-scene"}
          >
            {(activeFrame, _progress, held) => {
              const pagerActive = held ? activeFrame : flatActive

              return (
                <div className="proof-scene__layout">
                  <div className="proof-scene__head">
                    <WorkspaceHeader
                      index={WORKSPACE.skills.index}
                      path={WORKSPACE.skills.path}
                      title={t.workspace.skills}
                    />
                    <RevealGroup className="skills-intro" mode="auto" stagger={70}>
                      <div id="build-intro">
                        <Reveal type="heading" as="h2" className="skills-headline">
                          <TypeCopy text={t.skills.headline} block />
                        </Reveal>
                        <Reveal
                          type="decorative"
                          className="skills-intro__rule"
                          aria-hidden="true"
                        />
                      </div>
                    </RevealGroup>
                  </div>
                  <div className="proof-scene__panel">
                    <div ref={stageRef} className="proof-scene__stage">
                      <svg
                        className="proof-scene__defs"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <defs>
                          <linearGradient
                            id="proof-icon-gradient"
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
                      {t.skills.capabilities.map((item, index) => {
                        const current = index === activeFrame
                        const on = held ? current && inView : (seen[index] ?? true)

                        return (
                          <div
                            key={index}
                            className={on ? "proof-scene__frame is-on" : "proof-scene__frame"}
                            aria-hidden={held && !current ? true : undefined}
                          >
                            <span className="proof-scene__step" aria-hidden="true">
                              {padIndex(index + 1)}
                            </span>
                            <ProofTitle text={item.title} />
                            <span className="proof-scene__icon" aria-hidden="true">
                              <SiteIcon name={PROOF_ICONS[index] ?? "puzzle"} />
                            </span>
                            <ProofLabel text={item.text} />
                          </div>
                        )
                      })}
                    </div>
                    <ProofPager
                      items={t.skills.capabilities}
                      active={pagerActive}
                      held={held}
                      label={t.skills.proofProgress}
                      onSelect={setFlatActive}
                    />
                  </div>
                </div>
              )
            }}
          </ScrollScene>

          <div
            ref={moreRef}
            className={[
              "skills-more",
              open ? "is-open" : "",
              armed ? "is-armed" : "",
              moreSeen ? "is-seen" : ""
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="skills-more__intro">
              <p className="skills-more__kicker">
                <span aria-hidden="true">{"// "}</span>
                {t.skills.deliveryKicker}
              </p>
              <p className="skills-more__lead">
                <TypeCopy text={t.skills.deliveryLead} />
              </p>
            </div>
            <div
              ref={teaserRef}
              className="skills-more__teaser"
              aria-hidden={open || undefined}
            >
              <div className="skills-more__teaser-clip">
                <nav
                  className="skills-more__chapters"
                  aria-label={t.skills.deliveryChapters}
                >
                  {BUILD_SECTIONS.map((section, sectionIndex) => (
                    <button
                      key={`chapter-${section.id}`}
                      type="button"
                      className={[
                        "skills-more__chapter",
                        `skills-more__chapter--${section.accent}`,
                        (open || pendingBlock) && active === section.id ? "is-active" : ""
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{ "--chapter-i": sectionIndex } as CSSProperties}
                      aria-controls="skills-more-panel"
                      aria-expanded={open}
                      aria-current={
                        (open || pendingBlock) && active === section.id ? "true" : undefined
                      }
                      onClick={() => openToBlock(section.id)}
                    >
                      <span className="skills-more__chapter-head">
                        <span className="skills-more__chapter-index" aria-hidden="true">
                          {section.index}
                        </span>
                        <span className="skills-more__chapter-go" aria-hidden="true" />
                      </span>
                      <span className="skills-more__chapter-label">
                        {railLabels[sectionIndex] ?? section.label}
                      </span>
                      <span className="skills-more__chapter-kicker">
                        {chapterKickers[sectionIndex]}
                      </span>
                    </button>
                  ))}
                </nav>
              </div>
            </div>
            <div className="skills-more__bar">
              <button
                type="button"
                id="skills-more-toggle"
                className="skills-more__toggle"
                aria-expanded={open}
                aria-controls="skills-more-panel"
                onClick={() => setOpen((current) => !current)}
              >
                <span className="skills-more__toggle-label">
                  {open
                    ? t.skills.viewLess
                    : t.skills.viewMore.replace("{count}", String(BUILD_SECTIONS.length))}
                </span>
                <span className="skills-more__caret" aria-hidden="true" />
              </button>
            </div>
            <section
              ref={panelRef}
              className="skills-more__panel"
              id="skills-more-panel"
              aria-labelledby="skills-more-toggle"
              aria-hidden={!open}
            >
              <div className="skills-more__clip">
                <div className="skills-more__body">
                  <nav className="skills-rail" aria-label={t.nav.onThisPage}>
                    {BUILD_SECTIONS.map((section, sectionIndex) => (
                      <button
                        key={section.id}
                        type="button"
                        className={[
                          "skills-rail__item",
                          "accent" in section
                            ? `skills-rail__item--${section.accent}`
                            : "",
                          active === section.id ? "is-active" : ""
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => goToBlock(section.id)}
                        aria-current={active === section.id ? "true" : undefined}
                      >
                        <span className="skills-rail__index">{section.index}</span>
                        <span className="skills-rail__label">
                          <TypeCopy
                            text={railLabels[sectionIndex] ?? section.label}
                            caret={false}
                          />
                        </span>
                      </button>
                    ))}
                  </nav>

                  <nav className="skills-jump" aria-label={t.nav.onThisPage}>
                    {BUILD_SECTIONS.map((section, sectionIndex) => (
                      <button
                        key={`jump-${section.id}`}
                        type="button"
                        className={[
                          "skills-jump__item",
                          "accent" in section
                            ? `skills-jump__item--${section.accent}`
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

                  <div className="skills-capability-board">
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

                  <footer className="skills-foot">
                    <p className="skills-foot__evidence">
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

export default Skills
