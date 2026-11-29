"use client"

import { backend, errorCopy, readError, type SessionUser } from "@/components/admin/backend"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { FormEvent, useEffect, useState } from "react"

const AdminLogin = () => {
  const router = useRouter()
  const params = useSearchParams()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [google, setGoogle] = useState(false)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (params.get("error") === "google") {
      setError(errorCopy("google", 403))
    }
  }, [params])

  useEffect(() => {
    const controller = new AbortController()
    void backend<{ google?: boolean }>("/auth/providers", { signal: controller.signal })
      .then((result) => {
        if (result.ok) setGoogle(Boolean(result.data.google))
      })
      .catch(() => undefined)
    void backend<{ user?: SessionUser }>("/auth/me", { signal: controller.signal })
      .then((result) => {
        if (result.ok && result.data.user) router.replace("/admin")
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [router])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      const result = await backend<{ user?: SessionUser; error?: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      })
      if (!result.ok) {
        setError(errorCopy(readError(result.data), result.status))
        return
      }
      router.push("/admin")
      router.refresh()
    } catch {
      setError(errorCopy("api_unavailable", 502))
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="admin-auth">
      <form className="admin-panel" onSubmit={onSubmit} noValidate>
        <p className="admin-kicker">Mulberry</p>
        <h1>Admin</h1>
        <p className="admin-lead">Visits and messages sent from the site.</p>
        {error ? (
          <p className="admin-alert" role="alert">
            {error}
          </p>
        ) : null}
        <label className="admin-field">
          <span>Email</span>
          <input
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            required
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <div className="admin-field">
          <label htmlFor="admin-password">Password</label>
          <span className="admin-password">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              value={password}
              required
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </span>
        </div>
        <button className="admin-button" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
        {google ? (
          <a className="admin-button admin-button--ghost" href="/backend/auth/google">
            Continue with Google
          </a>
        ) : null}
        <Link className="admin-quiet" href="/">
          Back to the site
        </Link>
      </form>
    </main>
  )
}

export default AdminLogin
