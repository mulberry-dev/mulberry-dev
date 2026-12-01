"use client"

import "@/styles/scss/sections/portfolio.scss"
import ProjectFlags from "@/components/terminal/ProjectFlags"
import WorkspaceHeader from "@/components/terminal/WorkspaceHeader"
import Container from "@/components/ui/Container"
import Button from "@/components/ui/Button"
import FilterPills from "@/components/ui/FilterPills"
import Reveal from "@/components/ui/Reveal"
import { WORKSPACE } from "@/data/workspace"
import { useI18n } from "@/i18n/useI18n"
import {
  archiveProjects,
  categoryCounts,
  featuredProjects,
  projectYear,
  localizeProject,
  padCount,
  techNames,
  type Project
} from "@/lib/projects"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react"

const SHOWCASE_PREVIEW_COUNT = 4

const SHOWCASE_TONES = ["cyan", "blue", "purple", "orange", "teal", "indigo"] as const

const showcaseTone = (index: number) => SHOWCASE_TONES[index % SHOWCASE_TONES.length]

const preloadedImages = new Set<string>()

const preloadProjectImage = (src: string) => {
  if (preloadedImages.has(src) || typeof window === "undefined") {
    return
  }

  preloadedImages.add(src)
  const image = new window.Image()
  image.decoding = "async"
  image.src = src
}

const useProjectLink = (project: Project) => {
  const router = useRouter()
  const pathname = usePathname()
  const { href: localize } = useI18n()
  const [loading, setLoading] = useState(false)
  const href = localize(`/portfolio/${project.id}`)

  useEffect(() => {
    setLoading(false)
  }, [pathname])

  const prefetchProject = () => {
    router.prefetch(href)
    preloadProjectImage(project.img)
  }

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey
    ) {
      return
    }

    setLoading(true)
    prefetchProject()
  }

  return { href, loading, prefetchProject, handleClick }
}

const FeaturedCard = ({
  project,
  index,
  lead
}: {
  project: Project
  index: number
  lead: boolean
}) => {
  const { t } = useI18n()
  const { href, loading, prefetchProject, handleClick } = useProjectLink(project)
  const year = projectYear(project)
  const stack = techNames(project.tech).slice(0, 3)
  const copy = t.projects[String(project.id)]
  const sector = copy?.sector
  const line = copy?.problem ?? project.teaser
  const detail = copy?.problem ? project.teaser : null
  const tone = showcaseTone(index)

  return (
    <Link
      href={href}
      prefetch={false}
      className={`work-shot-link${loading ? " is-loading" : ""}`}
      aria-busy={loading || undefined}
      onPointerEnter={prefetchProject}
      onFocus={prefetchProject}
      onClick={handleClick}
    >
      <article
        className="work-shot"
        data-tone={tone}
        data-lead={lead ? "true" : "false"}
      >
        <div className="work-shot__copy">
          <header className="work-shot__head">
            <p className="work-shot__sector">
              <span className="work-shot__num">{padCount(index + 1)}</span>
              {sector ? <span>{sector}</span> : null}
              {year ? <span className="work-shot__year">{year}</span> : null}
            </p>
            <ProjectFlags project={project} />
          </header>
          <h3>{project.name}</h3>
          <p className="work-shot__line">{line}</p>
          {detail ? <p className="work-shot__detail">{detail}</p> : null}
          <p className="work-shot__stack">{stack.join(" · ")}</p>
          <span className="work-shot__cta">
            {t.portfolio.viewCase}
            <span aria-hidden="true">→</span>
          </span>
        </div>
        <span className="work-shot__media">
          <Image
            src={project.img}
            alt={`${project.name} — ${project.teaser}`}
            fill
            sizes="(max-width: 1023px) 100vw, 34vw"
            className="work-shot__image"
            priority={index === 0}
            loading={index === 0 ? undefined : "lazy"}
            decoding="async"
          />
        </span>
        {loading ? (
          <span className="portfolio-card__loader" role="status">
            <span className="portfolio-card__spinner" aria-hidden="true" />
            {t.portfolio.loading}
          </span>
        ) : null}
      </article>
    </Link>
  )
}

const FeaturedStage = ({ projects }: { projects: Project[] }) => {
  const { t } = useI18n()
  const slotRefs = useRef<(HTMLDivElement | null)[]>([])
  const switcherRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [lead, setLead] = useState(0)
  const visibleProjects = useMemo(
    () => (expanded ? projects : projects.slice(0, SHOWCASE_PREVIEW_COUNT)),
    [expanded, projects]
  )
  const hiddenCount = Math.max(projects.length - SHOWCASE_PREVIEW_COUNT, 0)
  const safeLead = Math.min(lead, Math.max(visibleProjects.length - 1, 0))
  const leadProject = visibleProjects[safeLead]
  const tone = showcaseTone(safeLead)

  useEffect(() => {
    const nodes = slotRefs.current.filter((node): node is HTMLDivElement => Boolean(node))

    if (nodes.length === 0 || typeof IntersectionObserver === "undefined") {
      return undefined
    }

    const visible = new Set<HTMLDivElement>()
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const node = entry.target as HTMLDivElement

          if (entry.isIntersecting) {
            visible.add(node)
          } else {
            visible.delete(node)
          }
        })

        if (visible.size === 0) {
          return
        }

        const focusY = window.innerHeight * 0.46
        const ranked = [...visible]
          .map(node => {
            const rect = node.getBoundingClientRect()
            return {
              node,
              dist: Math.abs(rect.top + rect.height / 2 - focusY)
            }
          })
          .sort((left, right) => left.dist - right.dist)
        const winner = ranked[0]?.node

        if (!winner) {
          return
        }

        const index = Number(winner.dataset.index)

        if (!Number.isFinite(index)) {
          return
        }

        setLead(current => (current === index ? current : index))
      },
      {
        root: null,
        rootMargin: "-28% 0px -32% 0px",
        threshold: [0, 0.2, 0.45, 0.7, 1]
      }
    )

    nodes.forEach(node => observer.observe(node))

    return () => observer.disconnect()
  }, [visibleProjects])

  const focusProject = (index: number) => {
    const slot = slotRefs.current[index]

    if (!slot) {
      return
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    slot.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "center"
    })
  }

  const toggleExpanded = () => {
    setExpanded(current => {
      const next = !current

      if (!next) {
        setLead(0)
        const node = switcherRef.current

        if (node && node.getBoundingClientRect().top < 80) {
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
          node.scrollIntoView({
            behavior: reduced ? "auto" : "smooth",
            block: "start"
          })
        }
      }

      return next
    })
  }

  if (!leadProject) {
    return null
  }

  return (
    <div className="work-stage" data-tone={tone}>
      <div className="work-stage__layout">
        <div className={`work-stage__intro${expanded ? " is-expanded" : ""}`}>
          <p className="work-stage__label">{t.portfolio.featured}</p>
          <p className="work-stage__lead">{t.portfolio.stageLead}</p>
          <div
            className="work-stage__switcher"
            role="group"
            aria-label={t.portfolio.stageNav}
            ref={switcherRef}
          >
            {visibleProjects.map((project, index) => (
              <button
                key={String(project.id)}
                type="button"
                className="work-stage__pip"
                data-tone={showcaseTone(index)}
                aria-pressed={index === safeLead}
                onClick={() => focusProject(index)}
              >
                <span>{padCount(index + 1)}</span>
                <span className="work-stage__pip-name">{project.name}</span>
              </button>
            ))}
          </div>
          {hiddenCount > 0 ? (
            <div className="work-stage__more">
              <Button
                variant="terminal"
                aria-expanded={expanded}
                onClick={toggleExpanded}
              >
                {expanded ? t.portfolio.stageLess : t.portfolio.stageMore}
              </Button>
            </div>
          ) : null}
        </div>
        <div className="work-stage__rail">
          {visibleProjects.map((project, index) => (
            <div
              key={String(project.id)}
              className="work-stage__slot"
              data-index={index}
              ref={node => {
                slotRefs.current[index] = node
              }}
            >
              <FeaturedCard project={project} index={index} lead={index === safeLead} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const Portfolio = () => {
  const { t, locale } = useI18n()
  const [active, setActive] = useState("all")
  const filters = [
    { id: "all", label: t.portfolio.filters.all },
    { id: "web", label: t.portfolio.filters.web },
    { id: "landing", label: t.portfolio.filters.landing },
    { id: "api", label: t.portfolio.filters.api },
    { id: "ecommerce", label: t.portfolio.filters.ecommerce }
  ] as const

  const showcaseProjects = useMemo(() => {
    const matches = (project: Project) => active === "all" || project.category === active

    return [...featuredProjects, ...archiveProjects].filter(matches)
  }, [active])

  const handleFilter = (id: string) => {
    setActive(id)
  }

  const filterOptions = filters.map(filter => ({
    ...filter,
    count: categoryCounts[filter.id] || 0
  }))

  return (
    <section
      id="portfolio"
      data-section-path="/portfolio"
      aria-label={t.portfolio.ariaLabel}
      tabIndex={-1}
    >
      <Container className="portfolio-page">
        <WorkspaceHeader
          index={WORKSPACE.work.index}
          path={WORKSPACE.work.path}
          title={t.workspace.work}
          meta={t.portfolio.meta
            .replace("{all}", padCount(categoryCounts.all))
            .replace("{featured}", padCount(featuredProjects.length))
            .replace("{archive}", padCount(archiveProjects.length))}
        />

        <Reveal type="nav">
          <FilterPills
            options={filterOptions}
            active={active}
            onChange={handleFilter}
            variant="command"
          />
        </Reveal>

        {showcaseProjects.length ? (
          <FeaturedStage
            key={active}
            projects={showcaseProjects.map(project => localizeProject(project, locale))}
          />
        ) : null}
      </Container>
    </section>
  )
}

export default Portfolio
