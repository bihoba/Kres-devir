"use client";

import { useEffect, useMemo, useState } from "react";
import { signOut, User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  CHECKLIST,
  CheckStatus,
  STATUS_LABELS,
  TRACKS,
  Track,
  migrateStatus,
} from "@/lib/checklist";

type Entry = { status: CheckStatus; deduction: number; note: string };
type TrackFilter = "all" | Track;

const STATUS_ORDER: CheckStatus[] = ["beklemede", "islemde", "tamam", "kismi", "kirmizi_bayrak"];

function emptyEntry(): Entry {
  return { status: "beklemede", deduction: 0, note: "" };
}

function normalizeItems(raw: unknown): Record<string, Entry> {
  const out: Record<string, Entry> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    const e = (val ?? {}) as Record<string, unknown>;
    out[id] = {
      status: migrateStatus(typeof e.status === "string" ? e.status : undefined),
      deduction: Number(e.deduction || 0),
      note: typeof e.note === "string" ? e.note : "",
    };
  }
  return out;
}

function statusBorder(status: CheckStatus): string {
  switch (status) {
    case "tamam":
      return "border-emerald-500";
    case "kirmizi_bayrak":
      return "border-rose-500";
    case "kismi":
      return "border-sky-500";
    default:
      return "border-amber-500";
  }
}

interface DealAnalyzerProps {
  user: User;
}

export function DealAnalyzer({ user }: DealAnalyzerProps) {
  // AuthGate yalnızca geçerli bir kullanıcıyla render eder; bu noktada Firebase kurulu.
  const firestore = db!;
  const firebaseAuth = auth!;
  const [askingPrice, setAskingPrice] = useState(6500000);
  const [offsetPrice, setOffsetPrice] = useState(1000000);
  const [escrowPct, setEscrowPct] = useState(20);
  const [poolActive, setPoolActive] = useState(true);
  const [trackFilter, setTrackFilter] = useState<TrackFilter>("all");
  const [items, setItems] = useState<Record<string, Entry>>({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(firestore, "users", user.uid, "deals", "cigli-6784"));
        if (active && snap.exists()) {
          const d = snap.data();
          setAskingPrice(d.askingPrice ?? 6500000);
          setOffsetPrice(d.offsetPrice ?? 1000000);
          setEscrowPct(d.escrowPct ?? 20);
          setPoolActive(d.poolActive ?? true);
          setItems(normalizeItems(d.items));
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [user.uid, firestore]);

  const activeItems = useMemo(
    () => CHECKLIST.filter((r) => !r.requiresPoolActive || poolActive),
    [poolActive]
  );

  const itemsByTrack = useMemo(() => {
    const map: Record<Track, typeof activeItems> = {
      "a-hisse": [],
      "b-ashb": [],
      "c-kira": [],
      "d-havuz": [],
      "e-sira": [],
      "f-risk": [],
      "g-sozlesme": [],
    };
    for (const r of activeItems) map[r.track].push(r);
    return map;
  }, [activeItems]);

  const summary = useMemo(() => {
    let blockers = 0;
    let done = 0;
    let inProgress = 0;
    let pending = 0;
    let totalDed = 0;

    for (const r of activeItems) {
      const e = items[r.id] ?? emptyEntry();
      if (r.blocker && e.status === "kirmizi_bayrak") blockers++;
      if (e.status === "tamam") done++;
      else {
        if (e.status === "islemde") inProgress++;
        else if (e.status === "beklemede") pending++;
        totalDed += Number(e.deduction || 0);
      }
    }

    const netPrice = Math.max(0, askingPrice - offsetPrice - totalDed);
    const escrowAmount = Math.round(netPrice * (escrowPct / 100));
    const decision =
      blockers > 0
        ? "DUR (KIRMIZI BAYRAK)"
        : done === activeItems.length
          ? "GEÇ (ONAY)"
          : "KOŞULLU GEÇ";

    return {
      blockers,
      done,
      inProgress,
      pending,
      total: activeItems.length,
      totalDed,
      netPrice,
      escrowAmount,
      decision,
    };
  }, [activeItems, items, askingPrice, offsetPrice, escrowPct]);

  const trackProgress = useMemo(() => {
    const map: Record<Track, { done: number; total: number }> = {
      "a-hisse": { done: 0, total: 0 },
      "b-ashb": { done: 0, total: 0 },
      "c-kira": { done: 0, total: 0 },
      "d-havuz": { done: 0, total: 0 },
      "e-sira": { done: 0, total: 0 },
      "f-risk": { done: 0, total: 0 },
      "g-sozlesme": { done: 0, total: 0 },
    };
    for (const r of activeItems) {
      const e = items[r.id] ?? emptyEntry();
      const p = map[r.track];
      p.total++;
      if (e.status === "tamam") p.done++;
    }
    return map;
  }, [activeItems, items]);

  const visibleTracks = useMemo(
    () => TRACKS.filter((t) => trackFilter === "all" || t.id === trackFilter),
    [trackFilter]
  );

  function updateItem(id: string, patch: Partial<Entry>) {
    setItems((prev) => ({ ...prev, [id]: { ...(prev[id] ?? emptyEntry()), ...patch } }));
  }

  function handlePoolToggle(nextPool: boolean) {
    setPoolActive(nextPool);
    if (!nextPool) {
      setItems((prev) => {
        const next = { ...prev };
        for (const r of CHECKLIST) {
          if (r.requiresPoolActive) delete next[r.id];
        }
        return next;
      });
    }
  }

  async function saveToFirestore() {
    setSaving(true);
    try {
      await setDoc(
        doc(firestore, "users", user.uid, "deals", "cigli-6784"),
        {
          address: "Çiğli Aydınlıkevler 6784. Sk. No:43",
          capacity: 80,
          askingPrice,
          offsetPrice,
          escrowPct,
          poolActive,
          items,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setSavedMsg("Kaydedildi");
      setTimeout(() => setSavedMsg(""), 1800);
    } finally {
      setSaving(false);
    }
  }

  function downloadFile(name: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    const payload = {
      generatedAt: new Date().toISOString(),
      userUid: user.uid,
      address: "Çiğli Aydınlıkevler 6784. Sk. No:43",
      capacity: 80,
      askingPrice,
      offsetPrice,
      escrowPct,
      poolActive,
      summary,
      items,
    };
    downloadFile("devir_raporu.json", JSON.stringify(payload, null, 2), "application/json");
  }

  function exportMarkdownRecourse() {
    const blocks = activeItems
      .filter((r) => (items[r.id]?.status ?? "beklemede") !== "tamam")
      .map((r) => {
        const entry = items[r.id] ?? emptyEntry();
        return [
          `### ${r.id} - ${r.title}`,
          `- Durum: \`${STATUS_LABELS[entry.status]}\` | Mahsup: ${Number(entry.deduction || 0).toLocaleString("tr-TR")} TL`,
          `- Dayanak: ${r.law}`,
          `- Açıklama: ${r.explanation}`,
          r.risk ? `- Risk: ${r.risk}` : "",
          r.action ? `- Aksiyon: ${r.action}` : "",
          entry.note ? `- Not: ${entry.note}` : "",
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n\n");

    const md = [
      "# Noter Hisse Devir Sözleşmesi — Rücu ve Emanet Taslağı",
      "",
      `- Karar: **${summary.decision}**`,
      `- Mahsup Toplamı: **${summary.totalDed.toLocaleString("tr-TR")} TL**`,
      `- Net Bedel: **${summary.netPrice.toLocaleString("tr-TR")} TL**`,
      `- Emanet / Bloke (%${escrowPct}): **${summary.escrowAmount.toLocaleString("tr-TR")} TL**`,
      "",
      blocks || "_Aktif rücu/şerh maddesi bulunmuyor._",
      "",
    ].join("\n");

    downloadFile("noter_rucu_taslagi.md", md, "text/markdown");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex justify-between items-start flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">Çiğli 6784. Sk. No:43 — Devir Takip Paneli</h1>
          <p className="text-xs text-slate-400">
            Kullanıcı: {user.email ?? user.uid} · Karar: <b>{summary.decision}</b> · Bloker:{" "}
            {summary.blockers} · İşlemde: {summary.inProgress} · Beklemede: {summary.pending}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            İlerleme: <b>{summary.done}/{summary.total}</b> tamamlandı · Mahsup:{" "}
            <b>{summary.totalDed.toLocaleString("tr-TR")} TL</b> · Net:{" "}
            <b>{summary.netPrice.toLocaleString("tr-TR")} TL</b> · Emanet (%{escrowPct}):{" "}
            <b>{summary.escrowAmount.toLocaleString("tr-TR")} TL</b>
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold disabled:opacity-60"
            disabled={saving || !loaded}
            onClick={saveToFirestore}
          >
            {saving ? "Kaydediliyor..." : savedMsg || "Kaydet"}
          </button>
          <button className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sm" onClick={exportJson}>
            JSON
          </button>
          <button
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sm"
            onClick={exportMarkdownRecourse}
          >
            MD Rücu
          </button>
          <button className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-sm" onClick={() => signOut(firebaseAuth)}>
            Çıkış
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-900 p-4 rounded-xl border border-slate-800">
        <label className="text-xs space-y-1">
          <span>Talep (TL)</span>
          <input
            type="number"
            className="w-full p-2 rounded bg-slate-800 border border-slate-700"
            value={askingPrice}
            onChange={(e) => setAskingPrice(+e.target.value)}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Kurum Mahsubu (TL)</span>
          <input
            type="number"
            className="w-full p-2 rounded bg-slate-800 border border-slate-700"
            value={offsetPrice}
            onChange={(e) => setOffsetPrice(+e.target.value)}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Emanet (%)</span>
          <input
            type="number"
            className="w-full p-2 rounded bg-slate-800 border border-slate-700"
            value={escrowPct}
            onChange={(e) => setEscrowPct(+e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm pt-5">
          <input type="checkbox" checked={poolActive} onChange={(e) => handlePoolToggle(e.target.checked)} />
          Havuz Aktif
        </label>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(
          [["all", "Tümü"], ...TRACKS.map((t) => [t.id, t.title] as [TrackFilter, string])] as [TrackFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTrackFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${
              trackFilter === key ? "bg-sky-600 border-sky-500" : "bg-slate-900 border-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!loaded ? (
        <div className="text-sm text-slate-400">Firestore kaydı yükleniyor...</div>
      ) : (
        <div className="space-y-6">
          {visibleTracks.map((track) => {
            const rows = itemsByTrack[track.id];
            if (rows.length === 0) return null;
            const prog = trackProgress[track.id];
            return (
              <section key={track.id} className="space-y-3">
                <div className="flex items-baseline justify-between flex-wrap gap-2 border-b border-slate-800 pb-2">
                  <div>
                    <h2 className="text-base font-bold">{track.title}</h2>
                    <p className="text-xs text-slate-400">{track.subtitle}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-300">
                    {prog.done}/{prog.total} tamamlandı
                  </span>
                </div>

                {rows.map((r) => {
                  const entry = items[r.id] ?? emptyEntry();
                  return (
                    <div key={r.id} className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <div className="font-semibold">
                          {r.id} · {r.title}{" "}
                          {r.blocker && <span className="text-xs text-rose-400">[BLOKER]</span>}
                        </div>
                        <span className="text-xs text-slate-400">{r.category}</span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <select
                          className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm"
                          value={entry.status}
                          onChange={(e) => updateItem(r.id, { status: e.target.value as CheckStatus })}
                        >
                          {STATUS_ORDER.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                        {r.hasDeduction && (
                          <input
                            type="number"
                            className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm w-36"
                            value={entry.deduction}
                            placeholder="Mahsup (TL)"
                            onChange={(e) => updateItem(r.id, { deduction: +e.target.value })}
                          />
                        )}
                        <input
                          className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm flex-1 min-w-48"
                          placeholder="Saha/kurum notu..."
                          value={entry.note}
                          onChange={(e) => updateItem(r.id, { note: e.target.value })}
                        />
                      </div>

                      <div className={`text-xs bg-slate-950 p-3 rounded border-l-4 space-y-1 ${statusBorder(entry.status)}`}>
                        <div>
                          <b>Açıklama:</b> {r.explanation}
                        </div>
                        <div>
                          <b>Dayanak:</b> {r.law}
                        </div>
                        {r.risk && (
                          <div>
                            <b>Risk:</b> {r.risk}
                          </div>
                        )}
                        {r.action && (
                          <div>
                            <b>Aksiyon:</b> {r.action}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
