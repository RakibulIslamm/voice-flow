import { NextResponse, type NextRequest } from "next/server"

import { auth } from "@/auth"

const authProxy = auth((req) => {
  const isAuthed = !!req.auth
  const path = req.nextUrl.pathname

  if (path.startsWith("/dashboard") && !isAuthed) {
    const signInUrl = new URL("/sign-in", req.nextUrl)
    signInUrl.searchParams.set("callbackUrl", path)
    return NextResponse.redirect(signInUrl)
  }

  if (path === "/sign-in" && isAuthed) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl))
  }

  return NextResponse.next()
})

export default async function proxy(req: NextRequest, event: Parameters<typeof authProxy>[1]) {
  try {
    return await authProxy(req, event)
  } catch (err) {
    console.warn("[proxy] auth proxy failed, treating as unauthenticated:", (err as Error).message)
    if (req.nextUrl.pathname.startsWith("/dashboard")) {
      const signInUrl = new URL("/sign-in", req.nextUrl)
      signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname)
      signInUrl.searchParams.set("error", "AuthUnavailable")
      return NextResponse.redirect(signInUrl)
    }
    return NextResponse.next()
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp)$).*)"],
}
