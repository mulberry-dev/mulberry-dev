import { getClientKey } from "@/lib/contact/processContact"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const DROP = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-encoding",
  "content-length",
  "host"
])

type Context = { params: Promise<{ path: string[] }> }

const targetFor = (request: NextRequest, path: string[]) => {
  const base = (process.env.MULBERRY_API_URL || "http://127.0.0.1:4000").replace(/\/$/, "")
  const url = new URL(`${base}/${path.map((segment) => encodeURIComponent(segment)).join("/")}`)
  url.search = request.nextUrl.search
  return url
}

const proxy = async (request: NextRequest, context: Context) => {
  const { path } = await context.params
  const headers = new Headers()
  request.headers.forEach((value, key) => {
    if (!DROP.has(key.toLowerCase())) headers.set(key, value)
  })
  const visitor = getClientKey(request)
  if (visitor !== "anonymous" && !headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", visitor)
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD"
  let response: Response
  try {
    response = await fetch(targetFor(request, path), {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(8000)
    })
  } catch (error) {
    console.error("[backend] proxy failed", error)
    return NextResponse.json({ ok: false, error: "api_unavailable" }, { status: 502 })
  }

  const outgoing = new Headers()
  response.headers.forEach((value, key) => {
    if (DROP.has(key.toLowerCase()) || key.toLowerCase() === "set-cookie") return
    outgoing.set(key, value)
  })
  const cookies =
    typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []
  for (const cookie of cookies) outgoing.append("set-cookie", cookie)

  const body = response.status === 204 || response.status === 304 ? null : response.body
  return new NextResponse(body, { status: response.status, headers: outgoing })
}

export const GET = proxy
export const POST = proxy
export const PATCH = proxy
export const PUT = proxy
export const DELETE = proxy
export const OPTIONS = proxy
