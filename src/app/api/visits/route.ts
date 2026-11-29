import { getClientKey } from "@/lib/contact/processContact"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "Cache-Control": "no-store" }

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: noStore })
  }

  const base = process.env.MULBERRY_API_URL?.replace(/\/$/, "")
  const key = process.env.INTERNAL_API_KEY
  if (!base || !key) {
    return NextResponse.json({ ok: true, stored: false }, { headers: noStore })
  }

  const clientKey = getClientKey(request)
  try {
    const response = await fetch(`${base}/visits`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-internal-key": key,
        "x-visitor-ip": clientKey === "anonymous" ? "" : clientKey,
        "x-visitor-user-agent": request.headers.get("user-agent") ?? ""
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(2500)
    })
    const payload = await response.json().catch(() => ({ ok: false, error: "invalid_json" }))
    return NextResponse.json(payload, { status: response.status, headers: noStore })
  } catch (error) {
    console.error("[visits] forward failed", error)
    return NextResponse.json({ ok: true, stored: false }, { headers: noStore })
  }
}
