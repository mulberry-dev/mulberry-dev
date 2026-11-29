import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const barePath = (pathname: string) => {
  if (pathname === "/es" || pathname === "/es/") return "/"
  if (pathname.startsWith("/es/")) return pathname.slice(3) || "/"
  return pathname
}

const isUnlocalized = (pathname: string) =>
  pathname === "/admin" ||
  pathname.startsWith("/admin/") ||
  pathname === "/backend" ||
  pathname.startsWith("/backend/")

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const bare = barePath(pathname)

  if (isUnlocalized(bare) && pathname !== bare) {
    const url = request.nextUrl.clone()
    url.pathname = bare
    return NextResponse.redirect(url)
  }

  const locale = pathname === "/es" || pathname.startsWith("/es/") ? "es" : "en"
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-locale", locale)

  return NextResponse.next({
    request: {
      headers: requestHeaders
    }
  })
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images|icon|apple-icon|favicon.ico|.*\\..*).*)"]
}
