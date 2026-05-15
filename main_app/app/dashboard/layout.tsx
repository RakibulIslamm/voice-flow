import Link from "next/link"
import { redirect } from "next/navigation"
import { LayoutDashboard, Mic, PhoneCall, Users, LogOut } from "lucide-react"

import { AuthError } from "next-auth"

import { safeAuth, signOut } from "@/auth"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await safeAuth()
  if (!session?.user) redirect("/sign-in?callbackUrl=/dashboard")

  async function handleSignOut() {
    "use server"
    try {
      await signOut({ redirectTo: "/" })
    } catch (err) {
      if (err instanceof AuthError) {
        console.warn("[signOut] AuthError:", err.type, err.message)
        redirect("/?error=signout")
      }
      // Anything else (notably Next's internal redirect signal) must rethrow.
      throw err
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex size-6 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
              <Mic className="size-3" />
            </div>
            <span className="font-heading text-lg tracking-tight">VoiceFlow</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            <NavLink href="/dashboard" icon={LayoutDashboard}>
              Overview
            </NavLink>
            <NavLink href="/dashboard/agents" icon={Mic}>
              Agents
            </NavLink>
            <NavLink href="/dashboard/calls" icon={PhoneCall}>
              Calls
            </NavLink>
            <NavLink href="/dashboard/captures" icon={Users}>
              Captures
            </NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <Avatar className="size-7">
              <AvatarImage src={session.user.image ?? undefined} alt="" />
              <AvatarFallback className="text-xs">
                {(session.user.name ?? session.user.email ?? "U")
                  .charAt(0)
                  .toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <form action={handleSignOut}>
              <Button variant="ghost" size="sm" type="submit">
                <LogOut /> Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  )
}

function NavLink({
  href,
  icon: Icon,
  children,
}: {
  href: string
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-3.5" />
      {children}
    </Link>
  )
}
