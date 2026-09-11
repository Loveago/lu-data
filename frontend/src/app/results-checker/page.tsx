"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

const EXAM_TYPES = ["WAEC", "BECE"] as const;
type ExamType = (typeof EXAM_TYPES)[number];

function normalizeMsisdn(input: string) {
  const raw = input.trim().replace(/\s+/g, "");
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) return `0${digits.slice(3)}`;
  return digits;
}

export default function ResultsCheckerPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const [examType, setExamType] = useState<ExamType>("WAEC");
  const [phone, setPhone] = useState("");
  const [price, setPrice] = useState<string>("20.00");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadPrice() {
      try {
        const res = await api.get<{ price: string }>("/results-checkers/price");
        if (!cancelled) setPrice(res.data.price);
      } catch {
        // keep default price
      }
    }
    loadPrice();
    return () => {
      cancelled = true;
    };
  }, []);

  const normalizedPhone = normalizeMsisdn(phone);
  const phoneValid = normalizedPhone.startsWith("0") && normalizedPhone.length === 10;

  async function pay() {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    if (!phoneValid) {
      setError("Enter a valid Ghana phone number, e.g. 0551234567");
      return;
    }
    setPaying(true);
    setError(null);
    try {
      const callbackUrl = `${window.location.origin}/results-checker/paystack`;
      const res = await api.post<{ authorizationUrl: string }>("/results-checkers/initialize", {
        examType,
        phone: normalizedPhone,
        callbackUrl,
      });
      window.location.href = res.data.authorizationUrl;
    } catch (e: unknown) {
      const maybeError = e as { response?: { data?: { error?: string } } };
      setError(maybeError?.response?.data?.error || "Could not start payment. Please try again.");
      setPaying(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-dot-grid opacity-[0.35] dark:opacity-[0.18]" />
      <div className="pointer-events-none absolute inset-0 hero-wash" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-indigo-600/30 via-purple-500/25 to-fuchsia-400/20 blur-3xl animate-floaty" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-gradient-to-br from-purple-500/25 via-indigo-500/20 to-fuchsia-400/15 blur-3xl animate-floaty2" />

      <div className="relative w-full max-w-5xl">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="hidden lg:block">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-950/30 dark:text-indigo-200 dark:ring-indigo-900/40">
              WAEC &amp; BECE Results Checkers
            </div>

            <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] tracking-tight text-slate-900 dark:text-white">
              Results
              <br />
              <span className="text-gradient-blue">Checker PIN</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-zinc-300">
              Buy your WAEC or BECE results checker PIN. Enter the phone number you want the PIN sent to, pay securely, and you are done.
            </p>

            <div className="mt-8 grid gap-3 text-sm text-slate-700 dark:text-zinc-200">
              <div className="flex items-center gap-3">Secure payment via Paystack</div>
              <div className="flex items-center gap-3">PIN sent straight to your phone</div>
              <div className="flex items-center gap-3">Works for both WAEC and BECE</div>
            </div>
          </div>

          <div className="animate-fade-up">
            <div className="mx-auto w-full max-w-md">
              <div className="rounded-3xl border border-zinc-200/70 bg-white/80 p-7 shadow-soft backdrop-blur dark:border-zinc-800/70 dark:bg-zinc-950/70">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">Results Checker</h1>
                    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                      Price: <span className="font-semibold text-indigo-700 dark:text-indigo-300">GHS {price}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-7 space-y-4">
                  {!isAuthenticated && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                      Please{" "}
                      <Link href="/login" className="font-semibold underline">login</Link>{" "}or{" "}
                      <Link href="/register" className="font-semibold underline">register</Link>{" "}first.
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Choose Exam Type</label>
                    <div className="grid grid-cols-2 gap-3">
                      {EXAM_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setExamType(t)}
                          className={`h-12 rounded-2xl border text-sm font-semibold transition-all ${
                            examType === t
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-4 ring-indigo-100 dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-500/20"
                              : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Phone Number (PIN will be sent here)</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0551234567"
                      inputMode="tel"
                      className="h-11 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/20"
                    />
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Make sure the number is correct — the checker PIN will be sent to it.
                    </p>
                  </div>

                  {error && (
                    <div className="animate-fade-up rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200">
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={paying || !isAuthenticated}
                    onClick={() => pay()}
                    className="group inline-flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-500 text-sm font-semibold text-white shadow-soft transition-all hover:-translate-y-0.5 hover:opacity-95 hover:shadow-[0_18px_40px_rgba(99,102,241,0.28)] disabled:opacity-60 disabled:hover:translate-y-0"
                  >
                    <span className="inline-flex items-center gap-2">
                      {paying ? "Redirecting to payment..." : `Pay GHS ${price} — Buy ${examType} Checker`}
                      {paying ? <span className="h-2 w-2 rounded-full bg-white/90 animate-pulse" /> : null}
                    </span>
                  </button>

                  <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                    <Link href="/store" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">
                      Back to Store
                    </Link>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
