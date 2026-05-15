import Link from "next/link"
import { Mic } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12 text-center">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
          <Mic className="size-3.5" />
        </div>
        <span className="font-heading text-xl tracking-tight">VoiceFlow</span>
      </Link>
      <p className="text-sm tracking-widest text-muted-foreground uppercase">
        404
      </p>
      <h1 className="mt-2 font-heading text-5xl tracking-tight">
        Page not found.
      </h1>
      <p className="mx-auto mt-3 max-w-md text-balance text-muted-foreground">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="mt-8 flex gap-2">
        <Link href="/">
          <Button>Back to home</Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="outline">Go to dashboard</Button>
        </Link>
      </div>
    </div>
  )
}
