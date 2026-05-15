import Link from "next/link"
import { redirect } from "next/navigation"
import { Mic } from "lucide-react"

import { auth, signIn } from "@/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

type PageProps = {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>
}

export default async function SignInPage({ searchParams }: PageProps) {
  const session = await auth()
  const { callbackUrl, error } = await searchParams
  const redirectTo = callbackUrl ?? "/dashboard"

  if (session) {
    redirect(redirectTo)
  }

  async function signInWithGoogle() {
    "use server"
    await signIn("google", { redirectTo })
  }

  async function signInWithEmail(formData: FormData) {
    "use server"
    await signIn("resend", formData)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
          <Mic className="size-3.5" />
        </div>
        <span className="font-heading text-xl tracking-tight">VoiceFlow</span>
      </Link>

      <Card className="w-full max-w-sm p-2">
        <CardHeader className="text-center">
          <CardTitle className="font-heading text-2xl">Welcome back</CardTitle>
          <p className="text-sm text-muted-foreground">
            Sign in to manage your voice agents.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={signInWithGoogle}>
            <Button type="submit" variant="outline" className="w-full">
              <GoogleIcon /> Continue with Google
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground">or</span>
            <Separator className="flex-1" />
          </div>

          <form action={signInWithEmail} className="space-y-3">
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="you@company.com"
                required
                autoComplete="email"
              />
            </div>
            <Button type="submit" className="w-full">
              Send magic link
            </Button>
          </form>

          {error ? (
            <p className="text-center text-xs text-destructive">
              {error === "OAuthAccountNotLinked"
                ? "That email is linked to a different provider."
                : "Something went wrong. Try again."}
            </p>
          ) : null}

          <p className="pt-2 text-center text-xs text-muted-foreground">
            By signing in, you agree to our terms and privacy policy.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden
      className="size-4"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.24 1.4-1.66 4.1-5.4 4.1-3.24 0-5.88-2.7-5.88-6s2.64-6 5.88-6c1.84 0 3.08.78 3.78 1.46l2.58-2.48C16.86 3.6 14.66 2.6 12 2.6 6.94 2.6 2.86 6.7 2.86 11.8s4.08 9.2 9.14 9.2c5.28 0 8.78-3.7 8.78-8.92 0-.6-.06-1.06-.14-1.52H12z"
      />
    </svg>
  )
}
