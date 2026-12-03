import React from "react";
import Link from "next/link";
import { CloudRain, Sparkles, Wind, Droplets, ArrowLeft } from "lucide-react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Brand panel */}
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 -left-16 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        </div>

        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 shadow-lg shadow-brand-500/30">
              <Sparkles className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">Awarely</span>
              <span className="block text-[11px] text-slate-400">
                Life Context Assistant
              </span>
            </span>
          </Link>

          <h2 className="mt-16 text-3xl font-bold leading-tight tracking-tight">
            Plan around the weather,
            <span className="block bg-gradient-to-r from-brand-300 to-emerald-300 bg-clip-text text-transparent">
              not around surprises.
            </span>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Awarely checks the forecast for the exact hours of each activity and
            tells you before the conditions change your plans.
          </p>

          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
                <CloudRain className="h-4 w-4" />
              </span>
              <div className="text-xs">
                <p className="font-semibold text-white">
                  Drying Clothes · 2:00 – 4:00 PM
                </p>
                <p className="mt-1 text-slate-400">
                  74% rain in your window. Move it indoors or start earlier.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-5 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CloudRain className="h-3.5 w-3.5" /> Rain
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wind className="h-3.5 w-3.5" /> Wind
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Droplets className="h-3.5 w-3.5" /> Humidity
          </span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 lg:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Awarely
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 text-center text-xs text-slate-500">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
