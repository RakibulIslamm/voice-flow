import { AlertTriangle } from "lucide-react"

type Props = {
  title: string
  body?: string
  missing?: string[]
}

export function SetupNotice({ title, body, missing }: Props) {
  return (
    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
        <div className="space-y-2">
          <p className="font-medium text-amber-200">{title}</p>
          {body ? <p className="text-amber-200/80">{body}</p> : null}
          {missing && missing.length > 0 ? (
            <div className="space-y-1">
              <p className="text-amber-200/80">Missing environment variables:</p>
              <ul className="space-y-0.5 font-mono text-xs text-amber-200/90">
                {missing.map((key) => (
                  <li key={key}>· {key}</li>
                ))}
              </ul>
              <p className="text-amber-200/60">
                Add them to <code className="font-mono">.env.local</code> — see{" "}
                <code className="font-mono">.env.example</code> for the expected shape.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
