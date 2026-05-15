import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export default function AgentNotFound() {
  return (
    <div className="mx-auto max-w-md py-12">
      <Card>
        <CardContent className="space-y-3 py-8 text-center">
          <h1 className="font-heading text-2xl tracking-tight">
            Agent not found.
          </h1>
          <p className="text-sm text-muted-foreground">
            This agent doesn't exist, or you don't have access to it.
          </p>
          <Link href="/dashboard">
            <Button>Back to dashboard</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
