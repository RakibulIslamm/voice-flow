import { NextResponse } from "next/server"
import { auth } from "@/auth"

export default auth((req) => {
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

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp)$).*)"],
}
