"use client"

import {
  backend,
  errorCopy,
  readError,
  type ContactMessage,
  type MessageStatus,
  type PageResult,
  type SessionUser,
  type Summary,
  type Visit
} from "@/components/admin/backend"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { FormEvent, useEffect, useState } from "react"

const PAGE_SIZE = 8
const INTERESTS: Record<string, string> = {
  "web-app": "Web app",
  website: "Website",
  mvp: "MVP",
  integrations: "Integrations",
  fullstack: "Full stack",
  modernization: "Modernization",
  other: "Other"
}

const formatWhen = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))

const dayLabel = (value: string) =>
  new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`)
  )

const place = (visit: Visit) =>
  [visit.country || "Unknown", visit.region, visit.city].filter(Boolean).join(" · ")

const device = (visit: Visit) =>
  [visit.browser, visit.os, visit.deviceType].filter(Boolean).join(" · ") || visit.userAgent

const AdminDashboard = () => {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [messages, setMessages] = useState<PageResult<ContactMessage> | null>(null)
  const [visits, setVisits] = useState<PageResult<Visit> | null>(null)
  const [tab, setTab] = useState<"messages" | "visits">("messages")
  const [messagePage, setMessagePage] = useState(1)
  const [visitPage, setVisitPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formError, setFormError] = useState("")
  const [savingId, setSavingId] = useState("")
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      setLoading(true)
      try {
        const session = await backend<{ user?: SessionUser; error?: string }>("/auth/me", {
          signal: controller.signal
        })
        if (session.status === 401) {
          router.replace("/admin/login")
          return
        }
        if (!session.ok || !session.data.user) throw new Error("session")

        const [summaryResult, messageResult, visitResult] = await Promise.all([
          backend<Summary & { error?: string }>("/admin/summary", { signal: controller.signal }),
          backend<PageResult<ContactMessage> & { error?: string }>(
            `/admin/messages?page=${messagePage}&pageSize=${PAGE_SIZE}`,
            { signal: controller.signal }
          ),
          backend<PageResult<Visit> & { error?: string }>(
            `/admin/visits?page=${visitPage}&pageSize=${PAGE_SIZE}`,
            { signal: controller.signal }
          )
        ])
        if ([summaryResult, messageResult, visitResult].some((result) => result.status === 401)) {
          router.replace("/admin/login")
          return
        }
        if (!summaryResult.ok || !messageResult.ok || !visitResult.ok) throw new Error("load")
        setUser(session.data.user)
        setSummary(summaryResult.data)
        setMessages(messageResult.data)
        setVisits(visitResult.data)
        setError("")
      } catch (loadError) {
        if (loadError instanceof DOMException && loadError.name === "AbortError") return
        setError("The panel could not be loaded. Check that the API and database are running.")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt, messagePage, router, visitPage])

  const logout = async () => {
    await backend("/auth/logout", { method: "POST" })
    router.replace("/admin/login")
  }

  const changeStatus = async (message: ContactMessage, status: MessageStatus) => {
    if (message.status === status) return
    setSavingId(message.id)
    const result = await backend<{ message?: ContactMessage; error?: string }>(
      `/admin/messages/${message.id}`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    )
    setSavingId("")
    if (!result.ok || !result.data.message) {
      setError(errorCopy(readError(result.data), result.status))
      return
    }
    setMessages((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) => (item.id === message.id ? result.data.message! : item))
          }
        : current
    )
    setSummary((current) => {
      if (!current) return current
      const delta =
        message.status === "pending" ? -1 : status === "pending" ? 1 : 0
      return { ...current, pending: Math.max(0, current.pending + delta) }
    })
  }

  const createAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setCreating(true)
    setFormError("")
    setNotice("")
    const result = await backend<{ error?: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password")
      })
    })
    setCreating(false)
    if (!result.ok) {
      setFormError(errorCopy(readError(result.data), result.status))
      return
    }
    event.currentTarget.reset()
    setNotice("Administrator added. They can sign in with that email.")
  }

  const maxVisits = Math.max(1, ...(summary?.byDay.map((day) => day.visits) ?? [1]))
  const messagePages = Math.max(1, Math.ceil((messages?.total ?? 0) / PAGE_SIZE))
  const visitPages = Math.max(1, Math.ceil((visits?.total ?? 0) / PAGE_SIZE))

  return (
    <main className="admin-wrap">
      <header className="admin-header">
        <div>
          <p className="admin-kicker">Mulberry</p>
          <h1>Admin</h1>
          {user ? <p className="admin-lead">{user.name}</p> : null}
        </div>
        <div className="admin-header__actions">
          <Link className="admin-button admin-button--ghost" href="/">
            View site
          </Link>
          <button className="admin-button admin-button--ghost" type="button" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </header>

      {error ? (
        <p className="admin-alert" role="alert">
          {error}{" "}
          <button type="button" onClick={() => setAttempt((current) => current + 1)}>
            Retry
          </button>
        </p>
      ) : null}

      {loading && !summary ? <p className="admin-status">Loading the panel…</p> : null}

      {summary ? (
        <>
          <section className="admin-stats" aria-label="Totals">
            <article>
              <span>Total hits</span>
              <strong>{summary.hits}</strong>
            </article>
            <article>
              <span>Visit records</span>
              <strong>{summary.visits}</strong>
            </article>
            <article>
              <span>Messages</span>
              <strong>{summary.messages}</strong>
            </article>
            <article>
              <span>Pending</span>
              <strong>{summary.pending}</strong>
            </article>
          </section>

          <section className="admin-grid">
            <article className="admin-panel">
              <h2>New visits</h2>
              <div className="admin-chart-scroll">
                <ol className="admin-chart" aria-label="New visits by day">
                  {summary.byDay.map((day) => (
                    <li key={day.date}>
                      <span
                        className="admin-chart__bar"
                        style={{ height: `${Math.max(day.visits ? 8 : 0, (day.visits / maxVisits) * 100)}%` }}
                        title={`${dayLabel(day.date)}: ${day.visits}`}
                      />
                      <span>{dayLabel(day.date)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
            <article className="admin-panel">
              <h2>Countries</h2>
              {summary.byCountry.length ? (
                <ul className="admin-countries">
                  {summary.byCountry.map((country) => (
                    <li key={`${country.countryCode}-${country.country}`}>
                      <span>{country.country}</span>
                      <strong>{country.hits}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="admin-status">No visits yet.</p>
              )}
            </article>
          </section>

          <div className="admin-tabs" role="tablist" aria-label="Records">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "messages"}
              onClick={() => setTab("messages")}
            >
              Messages
            </button>
            <button type="button" role="tab" aria-selected={tab === "visits"} onClick={() => setTab("visits")}>
              Visits
            </button>
          </div>

          {tab === "messages" ? (
            <section className="admin-stack" aria-live="polite">
              {messages?.items.length ? (
                messages.items.map((message) => (
                  <article className="admin-card" key={message.id}>
                    <header>
                      <div>
                        <strong>{message.name}</strong>
                        <a href={`mailto:${message.email}`}>{message.email}</a>
                      </div>
                      <label>
                        <span className="admin-sr">Status for {message.name}</span>
                        <select
                          value={message.status}
                          disabled={savingId === message.id}
                          onChange={(event) => void changeStatus(message, event.target.value as MessageStatus)}
                        >
                          <option value="pending">Pending</option>
                          <option value="read">Read</option>
                          <option value="replied">Replied</option>
                        </select>
                      </label>
                    </header>
                    <p>{message.project}</p>
                    <p className="admin-meta">
                      {INTERESTS[message.interest] || message.interest}
                      {message.interest === "other" && message.interestOther ? ` · ${message.interestOther}` : ""}
                      {message.company ? ` · ${message.company}` : ""} · {message.ipAddress || "No IP"} ·{" "}
                      {formatWhen(message.createdAt)}
                    </p>
                  </article>
                ))
              ) : (
                <p className="admin-status">No messages yet.</p>
              )}
              <Pager
                page={messagePage}
                pages={messagePages}
                onPage={setMessagePage}
                label="Messages pages"
              />
            </section>
          ) : (
            <section className="admin-stack" aria-live="polite">
              {visits?.items.length ? (
                visits.items.map((visit) => (
                  <article className="admin-card" key={visit.id}>
                    <header>
                      <strong>{visit.path}</strong>
                      <span>
                        {visit.hitCount} {visit.hitCount === 1 ? "hit" : "hits"}
                      </span>
                    </header>
                    <p>{place(visit)}</p>
                    <p className="admin-meta">
                      {device(visit)} · {visit.ipAddress} · {formatWhen(visit.lastSeenAt)}
                      {visit.referrer ? ` · from ${visit.referrer}` : ""}
                    </p>
                  </article>
                ))
              ) : (
                <p className="admin-status">No visits yet.</p>
              )}
              <Pager page={visitPage} pages={visitPages} onPage={setVisitPage} label="Visit pages" />
            </section>
          )}

          <details className="admin-panel">
            <summary>Add an administrator</summary>
            <form className="admin-create" onSubmit={(event) => void createAdmin(event)}>
              <label className="admin-field">
                <span>Name</span>
                <input name="name" autoComplete="name" required minLength={2} maxLength={120} />
              </label>
              <label className="admin-field">
                <span>Email</span>
                <input name="email" type="email" autoComplete="off" required />
              </label>
              <label className="admin-field">
                <span>Password</span>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                />
              </label>
              <p className="admin-meta">At least 10 characters, with a letter and a number.</p>
              {formError ? (
                <p className="admin-alert" role="alert">
                  {formError}
                </p>
              ) : null}
              {notice ? (
                <p className="admin-notice" role="status">
                  {notice}
                </p>
              ) : null}
              <button className="admin-button" type="submit" disabled={creating}>
                {creating ? "Saving…" : "Add administrator"}
              </button>
            </form>
          </details>
        </>
      ) : null}
    </main>
  )
}

const Pager = ({
  page,
  pages,
  onPage,
  label
}: {
  page: number
  pages: number
  onPage: (page: number) => void
  label: string
}) => {
  if (pages < 2) return null
  return (
    <div className="admin-pager" aria-label={label}>
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>
        {page} / {pages}
      </span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  )
}

export default AdminDashboard
