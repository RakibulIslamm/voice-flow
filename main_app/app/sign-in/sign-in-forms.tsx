"use client"

import { useActionState } from "react"
import { CheckCircle2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

import {
  signInWithEmailAction,
  signInWithGoogleAction,
  type SignInState,
} from "./actions"

const initialSignInState: SignInState = { ok: false }

type Props = {
  redirectTo: string
  showGoogle: boolean
  showEmail: boolean
  initialError?: string | null
}

export function SignInForms({
  redirectTo,
  showGoogle,
  showEmail,
  initialError,
}: Props) {
  const [googleState, googleAction, googlePending] = useActionState(
    signInWithGoogleAction,
    initialSignInState,
  )
  const [emailState, emailAction, emailPending] = useActionState(
    signInWithEmailAction,
    initialSignInState,
  )

  const errorMessage = !emailState.ok
    ? emailState.message
    : !googleState.ok
      ? googleState.message
      : null

  return (
    <div className="space-y-4">
      {showGoogle ? (
        <form action={googleAction}>
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <Button
            type="submit"
            variant="outline"
            className="w-full"
            disabled={googlePending}
          >
            <GoogleIcon />{" "}
            {googlePending ? "Redirecting…" : "Continue with Google"}
          </Button>
        </form>
      ) : null}

      {showGoogle && showEmail ? (
        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">or</span>
          <Separator className="flex-1" />
        </div>
      ) : null}

      {showEmail ? (
        emailState.emailSent ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <p className="text-emerald-200">{emailState.message}</p>
            </div>
          </div>
        ) : (
          <form action={emailAction} className="space-y-3">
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
                disabled={emailPending}
              />
            </div>
            <Button type="submit" className="w-full" disabled={emailPending}>
              {emailPending ? "Sending…" : "Send magic link"}
            </Button>
          </form>
        )
      ) : null}

      {(initialError || errorMessage) && !emailState.emailSent ? (
        <p className="text-center text-xs text-destructive">
          {errorMessage ?? initialError}
        </p>
      ) : null}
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
