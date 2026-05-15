"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Props = {
  value: string
  label?: string
  className?: string
  size?: "sm" | "icon-sm" | "default"
  variant?: "ghost" | "outline" | "default"
  successMessage?: string
}

export function CopyButton({
  value,
  label = "Copy",
  className,
  size = "sm",
  variant = "outline",
  successMessage,
}: Props) {
  const [copied, setCopied] = useState(false)

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      if (successMessage) toast.success(successMessage)
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      console.warn("[copy] clipboard failed:", err)
      toast.error("Couldn't copy — try selecting and copying manually.")
    }
  }

  const Icon = copied ? Check : Copy

  if (size === "icon-sm") {
    return (
      <Button
        type="button"
        variant={variant}
        size="icon-sm"
        onClick={onCopy}
        className={cn("shrink-0", className)}
        aria-label={label}
      >
        <Icon className="size-3.5" />
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={onCopy}
      className={cn("shrink-0", className)}
    >
      <Icon className="size-3.5" />
      {copied ? "Copied" : label}
    </Button>
  )
}
