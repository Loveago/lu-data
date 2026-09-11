"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import AdminShell from "../shell";

type Purchase = {
  id: string;
  examType: string;
  phone: string;
  amount: string;
  status: string;
  paymentProvider: string;
  paymentReference: string;
  createdAt: string;
  user: { id: string; email: string; name: string | null };
};

const STATUS_OPTIONS = ["PAID", "DELIVERED"] as const;

function statusColor(s: string) {
  switch (s) {
    case "DELIVERED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-800";
    default:
      return "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:ring-blue-800";
  }
}

export default function AdminResultsCheckersPage() {
  const [items, setItems] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);

  const [price, setPrice] = useState<string>("20.00");
  const [priceInput, setPriceInput] = useState<string>("20.00");
  const [savingPrice, setSavingPrice] = useState(false);
  const [priceMessage, setPriceMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadSettings() {
      try {
        const res = await api.get<{ price: string }>("/results-checkers/settings");
        if (!cancelled) {
          setPrice(res.data.price);
          setPriceInput(res.data.price);
        }
      } catch {
        // keep defaults
      }
    }
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params: Record<string, string> = {};
        if (filter) params.status = filter;
        if (search.trim()) params.q = search.trim();
        const res = await api.get<{ items: Purchase[] }>("/results-checkers/admin", { params });
        if (!cancelled) setItems(res.data.items || []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [filter, search]);

  async function savePrice() {
    setSavingPrice(true);
    setPriceMessage(null);
    try {
      const res = await api.put<{ price: string }>("/results-checkers/settings", { price: priceInput });
      setPrice(res.data.price);
      setPriceInput(res.data.price);
      setPriceMessage("Price updated.");
    } catch (e: unknown) {
      const maybeError = e as { response?: { data?: { error?: string } } };
      setPriceMessage(maybeError?.response?.data?.error || "Failed to update price.");
    } finally {
      setSavingPrice(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    setUpdating(id);
    try {
      const res = await api.patch<Purchase>(`/results-checkers/admin/${id}/status`, { status });
      setItems((prev) => prev.map((r) => (r.id === id ? res.data : r)));
    } catch {
      // silently fail
    } finally {
      setUpdating(null);
    }
  }

  return (
    <AdminShell>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Results Checkers</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          WAEC &amp; BECE results checker purchases and pricing.
        </p>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Current Price</p>
              <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">GHS {price}</p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="flex-1 sm:w-40">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">New price (GHS)</label>
                <input
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  inputMode="decimal"
                  placeholder="20.00"
                  className="mt-1 h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
                />
              </div>
              <button
                type="button"
                disabled={savingPrice || priceInput === price}
                onClick={() => savePrice()}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {savingPrice ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
          {priceMessage && (
            <p className={`mt-3 text-xs ${priceMessage === "Price updated." ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
              {priceMessage}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by phone, exam type, reference, email..."
            className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-blue-500 dark:focus:ring-blue-500/20 sm:max-w-xs"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none dark:border-zinc-800 dark:bg-zinc-950"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            Loading...
          </div>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            No results checker purchases found.
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {items.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {r.examType} Results Checker — GHS {Number(r.amount).toFixed(2)}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {r.user.email}{r.user.name ? ` (${r.user.name})` : ""}
                    </p>
                  </div>
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${statusColor(r.status)}`}>
                    {r.status}
                  </span>
                </div>

                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <span className="font-semibold text-zinc-500 dark:text-zinc-400">Phone:</span>{" "}
                    <span className="text-zinc-800 dark:text-zinc-200">{r.phone}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-500 dark:text-zinc-400">Paid:</span>{" "}
                    <span className="text-zinc-800 dark:text-zinc-200">{new Date(r.createdAt).toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-500 dark:text-zinc-400">Provider:</span>{" "}
                    <span className="capitalize text-zinc-800 dark:text-zinc-200">{r.paymentProvider}</span>
                  </div>
                  <div className="truncate">
                    <span className="font-semibold text-zinc-500 dark:text-zinc-400">Reference:</span>{" "}
                    <span className="font-mono text-zinc-800 dark:text-zinc-200">{r.paymentReference}</span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {STATUS_OPTIONS.filter((s) => s !== r.status).map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={updating === r.id}
                      onClick={() => updateStatus(r.id, s)}
                      className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Mark {s.charAt(0) + s.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

