export type SessionUser = {
  id: string
  email: string
  name: string
  role: "ADMIN"
}

export type Summary = {
  visits: number
  hits: number
  messages: number
  pending: number
  byDay: { date: string; visits: number }[]
  byCountry: { country: string; countryCode: string; hits: number }[]
}

export type MessageStatus = "pending" | "read" | "replied"

export type ContactMessage = {
  id: string
  name: string
  email: string
  company: string
  interest: string
  interestOther: string
  project: string
  locale: string
  status: MessageStatus
  ipAddress: string
  createdAt: string
}

export type Visit = {
  id: string
  lastSeenAt: string
  hitCount: number
  ipAddress: string
  country: string
  region: string
  city: string
  os: string
  browser: string
  deviceType: string
  path: string
  referrer: string
  userAgent: string
}

export type PageResult<T> = {
  page: number
  pageSize: number
  total: number
  items: T[]
}

type Failure = { error?: string }

export const backend = async <T>(path: string, init?: RequestInit) => {
  try {
    const headers = new Headers(init?.headers)
    headers.set("accept", "application/json")
    if (init?.body && !headers.has("content-type")) headers.set("content-type", "application/json")
    const response = await fetch(`/backend${path}`, { ...init, headers })
    const data = (await response.json().catch(() => ({ error: "invalid_json" }))) as T
    return { ok: response.ok, status: response.status, data }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error
    return {
      ok: false as const,
      status: 502,
      data: { error: "api_unavailable" } as T
    }
  }
}

export const errorCopy = (code: string | undefined, status: number) => {
  if (status === 503 || code === "database_unavailable") {
    return "The database is not reachable. Start Postgres and try again."
  }
  if (status === 502 || code === "api_unavailable") {
    return "The API is not running. Start api-mulberry and try again."
  }
  const copy: Record<string, string> = {
    invalid_credentials: "That email and password do not match an administrator.",
    rate_limited: "Too many attempts. Wait a moment and try again.",
    email_invalid: "Enter a valid email address.",
    email_required: "Enter an email address.",
    password_required: "Enter a password.",
    password_short: "Use at least 10 characters.",
    password_weak: "Include at least one letter and one number.",
    name_short: "Enter the full name.",
    email_taken: "That email is already an administrator.",
    forbidden: "Only an administrator can do that.",
    google: "This Google account is not linked to an administrator yet."
  }
  return copy[code || ""] || "Something went wrong. Try again."
}

export const readError = (data: Failure) => data.error
