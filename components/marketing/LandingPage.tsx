import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CloudRain,
  CalendarDays,
  ShieldCheck,
  Sparkles,
  Wind,
  Droplets,
} from "lucide-react";

const FEATURES = [
  {
    icon: CloudRain,
    title: "Weather-aware planning",
    body: "Every activity is checked against the hourly forecast for its exact time window — not the whole day.",
  },
  {
    icon: BellRing,
    title: "Alerts before it rains",
    body: "Get a warning and a concrete suggestion while you can still move the laundry inside.",
  },
  {
    icon: CalendarDays,
    title: "Your schedule, your rules",
    body: "Rain, heat, wind and humidity rules are applied per activity type, with location per task.",
  },
  {
    icon: ShieldCheck,
    title: "Private by default",
    body: "Each account has its own activities, alerts, settings and push devices. Nothing is shared.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="absolute -bottom-48 -left-24 h-[28rem] w-[28rem] rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -right-24 top-1/3 h-[24rem] w-[24rem] rounded-full bg-emerald-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white shadow-lg shadow-brand-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">Awarely</p>
              <p className="text-[11px] text-slate-400">Life Context Assistant</p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </header>

        <main className="flex flex-1 flex-col justify-center py-16">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live forecasts · hourly windows · push alerts
            </span>

            <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
              Don&apos;t find out it&apos;s raining
              <span className="block bg-gradient-to-r from-brand-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                after you started.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Awarely watches the weather during each activity&apos;s exact time
              window and tells you — with a reason and a suggestion — before the
              conditions ruin the plan.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 transition-transform hover:-translate-y-0.5"
              >
                Create your account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"
              >
                I already have one
              </Link>
            </div>
          </div>

          {/* Example alert */}
          <div className="mt-14 max-w-3xl rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                <CloudRain className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Drying Clothes · 2:00 PM – 4:00 PM
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  Rain probability reaches 74% between 2:00 PM and 4:00 PM.
                </p>
                <p className="mt-2 rounded-lg bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  Suggestion: use an indoor drying rack or start before 1:30 PM.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <feature.icon className="h-5 w-5 text-brand-300" />
                <p className="mt-3 text-sm font-semibold">{feature.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">
                  {feature.body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CloudRain className="h-4 w-4" /> Rain
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wind className="h-4 w-4" /> Wind
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="h-4 w-4" /> Humidity
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Heat
            </span>
          </div>
        </main>

        <footer className="border-t border-white/10 py-5 text-xs text-slate-500">
          Awarely · self-hosted, privacy-first context alerts.
        </footer>
      </div>
    </div>
  );
}
