import Link from "next/link"
import {
  ArrowRight,
  Mic,
  Phone,
  Sparkles,
  Globe,
  Calendar,
  Headphones,
  Check,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteNav />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <UseCases />
        <Pricing />
        <FAQ />
      </main>
      <SiteFooter />
    </div>
  )
}

function SiteNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
            <Mic className="size-3.5" />
          </div>
          <span className="font-heading text-xl tracking-tight">VoiceFlow</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground sm:flex">
          <a href="#how" className="hover:text-foreground transition-colors">
            How it works
          </a>
          <a href="#use-cases" className="hover:text-foreground transition-colors">
            Use cases
          </a>
          <a href="#pricing" className="hover:text-foreground transition-colors">
            Pricing
          </a>
          <a href="#faq" className="hover:text-foreground transition-colors">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="ghost" size="sm">
              Sign in
            </Button>
          </Link>
          <Link href="/sign-in">
            <Button size="sm">
              Get started
              <ArrowRight />
            </Button>
          </Link>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,oklch(0.3_0_0/_0.6),transparent_70%)]"
      />
      <div className="mx-auto w-full max-w-5xl px-6 pt-20 pb-24 text-center sm:pt-28 sm:pb-32">
        <Badge variant="secondary" className="mb-6 gap-1.5">
          <Sparkles className="size-3" /> Browser voice live · phone via Twilio next
        </Badge>
        <h1 className="font-heading text-balance text-5xl leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
          Add an{" "}
          <span className="italic text-muted-foreground">AI voice agent</span>
          <br />
          to your site in 60 seconds.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground sm:text-xl">
          Receptionist, host, lead qualifier — a real-time AI that picks up calls
          on your website today, and on your phone line tomorrow.
        </p>
        <div className="mt-10 flex items-center justify-center gap-3">
          <Link href="/sign-in">
            <Button size="lg">
              Build my agent
              <ArrowRight />
            </Button>
          </Link>
          <a href="#how">
            <Button size="lg" variant="outline">
              See how it works
            </Button>
          </a>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Free tier · 1 agent · 50 voice minutes / month
        </p>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    {
      icon: Sparkles,
      title: "Configure",
      body: "Pick a template, set your business name, hours, FAQ, and voice in a 60-second wizard.",
    },
    {
      icon: Globe,
      title: "Share a link",
      body: "Every agent gets a public URL like voiceflow.app/talk/your-clinic. Drop it on your site.",
    },
    {
      icon: Headphones,
      title: "Visitors talk",
      body: "They tap Talk, speak into their mic, and your agent answers in real time — and captures leads.",
    },
  ]
  return (
    <section id="how" className="border-t border-border/40 bg-card/30">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm text-muted-foreground">How it works</p>
          <h2 className="mt-2 font-heading text-4xl tracking-tight sm:text-5xl">
            Three steps to a live receptionist.
          </h2>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-3">
          {steps.map((s, i) => (
            <Card key={s.title} className="p-2">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                    <s.icon className="size-4" />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Step {i + 1}
                  </span>
                </div>
                <CardTitle className="mt-3 font-heading text-xl">
                  {s.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">{s.body}</CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-border/60 bg-card p-6 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Phone className="size-5 text-muted-foreground" />
              <p className="text-sm">
                <span className="font-medium">Phone integration via Twilio coming soon.</span>{" "}
                <span className="text-muted-foreground">
                  Same agent, same captures — just a different channel.
                </span>
              </p>
            </div>
            <Badge variant="outline" className="self-start sm:self-auto">
              Roadmap
            </Badge>
          </div>
        </div>
      </div>
    </section>
  )
}

function UseCases() {
  const cases = [
    {
      icon: Calendar,
      title: "Dental & medical front desk",
      body: "Answers after-hours, books appointments, collects insurance info, never sleeps.",
    },
    {
      icon: Headphones,
      title: "Restaurant host",
      body: "Takes reservations, answers menu and hours questions, handles overflow at peak times.",
    },
    {
      icon: Sparkles,
      title: "Lead qualifier",
      body: "Greets website visitors, asks the right questions, hands hot leads to your team with notes.",
    },
  ]
  return (
    <section id="use-cases" className="border-t border-border/40">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm text-muted-foreground">Use cases</p>
          <h2 className="mt-2 font-heading text-4xl tracking-tight sm:text-5xl">
            A receptionist for any business.
          </h2>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-3">
          {cases.map((c) => (
            <Card key={c.title}>
              <CardHeader>
                <div className="flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                  <c.icon className="size-4" />
                </div>
                <CardTitle className="mt-3 font-heading text-xl">
                  {c.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">{c.body}</CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="border-t border-border/40 bg-card/30">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm text-muted-foreground">Pricing</p>
          <h2 className="mt-2 font-heading text-4xl tracking-tight sm:text-5xl">
            Simple. Pay for minutes, not seats.
          </h2>
        </div>

        <div className="mx-auto mt-14 grid max-w-3xl gap-5 sm:grid-cols-2">
          <Card className="p-2">
            <CardHeader>
              <CardTitle className="font-heading text-2xl">Free</CardTitle>
              <p className="mt-2 text-3xl font-heading">$0</p>
              <p className="text-sm text-muted-foreground">forever</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <PricingItem>1 agent</PricingItem>
                <PricingItem>50 voice minutes / month</PricingItem>
                <PricingItem>Browser channel</PricingItem>
                <PricingItem>Lead & appointment capture</PricingItem>
              </ul>
              <Link href="/sign-in" className="mt-6 block">
                <Button variant="outline" className="w-full">
                  Start free
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="p-2 ring-2 ring-foreground/20">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle className="font-heading text-2xl">Pro</CardTitle>
                <Badge>Popular</Badge>
              </div>
              <p className="mt-2 text-3xl font-heading">
                $49<span className="text-base text-muted-foreground"> / mo</span>
              </p>
              <p className="text-sm text-muted-foreground">billed monthly</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <PricingItem>3 agents</PricingItem>
                <PricingItem>500 voice minutes / month</PricingItem>
                <PricingItem>Browser channel · phone coming soon</PricingItem>
                <PricingItem>Analytics & live call monitor</PricingItem>
              </ul>
              <Link href="/sign-in" className="mt-6 block">
                <Button className="w-full">
                  Upgrade to Pro
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}

function PricingItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Check className="mt-0.5 size-4 shrink-0 text-foreground" />
      <span>{children}</span>
    </li>
  )
}

function FAQ() {
  const items = [
    {
      q: "How does the browser voice work?",
      a: "Visitors tap Talk on your public agent page. Their mic streams to our voice service, Deepgram transcribes in real time, Claude generates the response, and ElevenLabs streams the spoken reply back. End-to-end latency is typically under a second.",
    },
    {
      q: "When is phone available?",
      a: "Phone is on the roadmap. The architecture is channel-agnostic — a Twilio adapter will plug into the same agent without any changes to the AI pipeline.",
    },
    {
      q: "What languages are supported?",
      a: "Deepgram supports 30+ languages and ElevenLabs voices cover most major locales. Each agent picks its voice during setup.",
    },
    {
      q: "Can I bring my own voice?",
      a: "On Pro, yes — clone a voice in ElevenLabs and paste the voice ID into your agent.",
    },
  ]
  return (
    <section id="faq" className="border-t border-border/40">
      <div className="mx-auto w-full max-w-3xl px-6 py-24">
        <div className="text-center">
          <p className="text-sm text-muted-foreground">FAQ</p>
          <h2 className="mt-2 font-heading text-4xl tracking-tight sm:text-5xl">
            Questions, answered.
          </h2>
        </div>
        <div className="mt-12 divide-y divide-border/60">
          {items.map((item) => (
            <div key={item.q} className="py-6">
              <h3 className="font-heading text-xl">{item.q}</h3>
              <p className="mt-2 text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="border-t border-border/40">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-6 py-10 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
            <Mic className="size-3" />
          </div>
          <span className="font-heading text-base">VoiceFlow</span>
        </div>
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} VoiceFlow. Real-time voice for the web.
        </p>
      </div>
    </footer>
  )
}
