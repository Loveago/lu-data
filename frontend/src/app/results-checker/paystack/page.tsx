"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { api } from "@/lib/api";

type Purchase = {
  id: string;
  examType: string;
  phone: string;
  amount: string;
  status: string;
  paymentReference: string;
};

function ResultsCheckerCallbackInner() {
  const router = useRouter();
  const search = useSearchParams();

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState<string>("Verifying your payment...");
  const [purchase, setPurchase] = useState<Purchase | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const reference = search.get("reference") || search.get("trxref") || "";
      if (!reference) {
        setStatus("error");
        setMessage("Missing payment reference.");
        return;
      }

      try {
        setMessage("Confirming your results checker purchase...");
        const res = await api.post<Purchase>("/results-checkers/complete-public", { reference });
        if (cancelled) return;
        setPurchase(res.data);
        setStatus("success");
        setMessage("Payment confirmed! Your PIN will be sent to the phone number below.");
      } catch (e: unknown) {
        if (cancelled) return;
        const maybeError = e as { response?: { data?: { error?: string } } };
        setStatus("error");
        setMessage(maybeError?.response?.data?.error || "Payment verification failed.");
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [router, search]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-soft dark:border-zinc-800 dark:bg-zinc-950">
        <div className="text-lg font-semibold">
          {status === "loading" ? "Processing" : status === "success" ? "Purchase Successful" : "Something went wrong"}
        </div>
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{message}</div>

        {status === "success" && purchase ? (
          <div className="mx-auto mt-6 max-w-sm space-y-2 rounded-2xl bg-zinc-50 p-4 text-left text-sm dark:bg-zinc-900/40">
            <div className="flex justify-between gap-3">
              <span className="text-zinc-500 dark:text-zinc-400">Exam Type:</span>
              <span className="font-semibold">{purchase.examType}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-500 dark:text-zinc-400">PIN sent to:</span>
              <span className="font-semibold">{purchase.phone}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-500 dark:text-zinc-400">Amount:</span>
              <span className="font-semibold">GHS {Number(purchase.amount).toFixed(2)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-500 dark:text-zinc-400">Reference:</span>
              <span className="truncate font-mono text-xs">{purchase.paymentReference}</span>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => router.push(status === "success" ? "/store" : "/results-checker")}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-zinc-900 px-6 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          {status === "success" ? "Back to store" : "Try again"}
        </button>
      </div>
    </div>
  );
}

export default function ResultsCheckerCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-16">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-soft dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-lg font-semibold">Processing</div>
            <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Loading...</div>
          </div>
        </div>
      }
    >
      <ResultsCheckerCallbackInner />
    </Suspense>
  );
}
