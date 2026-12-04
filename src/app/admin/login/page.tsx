"use client";

import { ArrowLeft, HeartHandshake, Lock, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { loginAdminAction } from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const unauthorized = searchParams.get("error") === "unauthorized";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    unauthorized
      ? "Restricted area: please sign in with an authorized Wedding Planner account."
      : null
  );
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await loginAdminAction({ email, password });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(res.redirectTo);
      router.refresh();
    });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-maroon hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Guest Check-In
        </Link>
      </div>

      <Card className="space-y-5 p-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-maroon text-gold">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            <Lock className="h-3 w-3" /> Planner Allowlist Only
          </Badge>
          <h1 className="font-serif text-2xl font-bold text-charcoal">
            Wedding Planner Login
          </h1>
          <p className="text-xs text-stone-600">
            Sign in with your authorized planner account to create wedding
            events and download venue QR standees.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1 block text-xs font-semibold text-stone-600"
            >
              Planner Email
            </label>
            <Input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@agency.com"
              required
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1 block text-xs font-semibold text-stone-600"
            >
              Password
            </label>
            <Input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Verifying Account..." : "Sign In"}
          </Button>
        </form>
      </Card>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs">Loading...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}
