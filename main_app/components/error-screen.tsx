"use client"

import Link from "next/link"
import { AlertTriangle, RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

type Props = {
  title?: string
  description?: string
  digest?: string
  onRetry?: () => void
  homeHref?: string
}

/** Friendly, segment-level error screen — used inside route error boundaries. */
export function ErrorScreen({
  title = "Something went wrong.",
  description = "We hit an unexpected error rendering this page. Try again, or head back home.",
  digest,
  onRetry,
  homeHref = "/",
}: Props) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-12">
      <Card className="w-full max-w-md p-2">
        <CardContent className="space-y-4 py-6 text-center">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
            <AlertTriangle className="size-5" />
          </div>
          <div>
            <h1 className="font-heading text-2xl tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          {digest ? (
            <p className="font-mono text-xs text-muted-foreground">
              Error ID: {digest}
            </p>
          ) : null}
          <div className="flex items-center justify-center gap-2 pt-2">
            {onRetry ? (
              <Button onClick={onRetry} variant="default">
                <RefreshCw /> Try again
              </Button>
            ) : null}
            <Link href={homeHref}>
              <Button variant="outline">Go home</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
