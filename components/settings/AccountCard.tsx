"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface Profile {
  id: string;
  email: string;
  name: string | null;
}

type Status = { type: "success" | "error"; text: string } | null;

export function AccountCard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => {
        if (active && json?.success) setProfile(json.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    if (newPassword.length < 8) {
      setStatus({ type: "error", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: "error", text: "The new passwords do not match." });
      return;
    }

    setIsSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.error || "Unable to change the password.");
      }
      setStatus({ type: "success", text: "Password updated." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to change the password.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-brand-600" />
          <CardTitle>Your account</CardTitle>
        </div>
        <CardDescription>
          This account only sees its own activities, alerts and devices.
        </CardDescription>
      </CardHeader>

      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="flex items-center gap-2 font-medium text-slate-800">
            <Mail className="h-3.5 w-3.5 text-slate-400" />
            {profile?.email ?? "Loading…"}
          </p>
          {profile?.name && (
            <p className="mt-1 text-slate-500">Signed in as {profile.name}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
            Change password
          </p>

          <div>
            <label
              htmlFor="current-password"
              className="block text-[11px] font-medium text-slate-600"
            >
              Current password
            </label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-password"
                className="block text-[11px] font-medium text-slate-600"
              >
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label
                htmlFor="confirm-password"
                className="block text-[11px] font-medium text-slate-600"
              >
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>

          {status && (
            <p
              className={`rounded-lg px-3 py-2 text-[11px] ${
                status.type === "success"
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-rose-50 text-rose-800"
              }`}
            >
              {status.text}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={
              isSaving || !currentPassword || !newPassword || !confirmPassword
            }
            icon={
              isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )
            }
          >
            {isSaving ? "Updating…" : "Update password"}
          </Button>
        </form>
      </div>
    </Card>
  );
}
