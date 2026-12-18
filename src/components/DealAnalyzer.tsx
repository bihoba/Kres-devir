"use client";

import { useEffect, useMemo, useState } from "react";
import { signOut, User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { KitchenMode, RULES, RuleStatus } from "@/lib/rules";

type Entry = { status: RuleStatus; deduction: number; note: string };
type PhaseFilter = "all" | "faz1" | "faz2";

interface DealAnalyzerProps {
  user: User;
}

export function DealAnalyzer({ user }: DealAnalyzerProps) {
  const [askingPrice, setAskingPrice] = useState(6500000);
  const [offsetPrice, setOffsetPrice] = useState(1000000);
  const [escrowPct, setEscrowPct] = useState(20);
  const [kitchenMode, setKitchenMode] = useState<KitchenMode>("icerde");
  const [poolActive, setPoolActive] = useState(true);
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [items, setItems] = useState<Record<string, Entry>>({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "users", user.uid, "deals", "cigli-6784"));
        if (active && snap.exists()) {
          const d = snap.data();
          setAskingPrice(d.askingPrice ?? 6500000);
          setOffsetPrice(d.offsetPrice ?? 1000000);
          setEscrowPct(d.escrowPct ?? 20);
          setKitchenMode(d.kitchenMode ?? "icerde");
          setPoolActive(d.poolActive ?? true);
          setItems(d.items ?? {});
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [user.uid]);

  const activeRules = useMemo(
    () => RULES.filter((r) => !r.requiresPoolActive || poolActive),
    [poolActive]
  );

  const visibleRules = useMemo(
    () => activeRules.filter((r) => phaseFilter === "all" || r.phase === phaseFilter),
    [activeRules, phaseFilter]
  );

  const summary = useMemo(() => {
    let blockers = 0;
    let gecCount = 0;
    let bekleCount = 0;
    let totalDed = 0;

    for (const r of activeRules) {
      const e = items[r.id] ?? { status: "beklemede" as RuleStatus, deduction: 0, note: "" };
      if (r.blocker && e.status === "kirmizi_bayrak") blockers++;
      if (e.status === "gec") gecCount++;
      if (e.status === "beklemede") bekleCount++;
      if (e.status !== "uygun") totalDed += Number(e.deduction || 0);
    }

    const netPrice = Math.max(0, askingPrice - offsetPrice - totalDed);
    const escrowAmount = Math.round(netPrice * (escrowPct / 100));
    const decision =
      blockers > 0 ? "DUR (KIRMIZI BAYRAK)" : gecCount > 0 || bekleCount > 0 ? "KOŞULLU GEÇ" : "GEÇ (ONAY)";

    return { blockers, gecCount, bekleCount, totalDed, netPrice, escrowAmount, decision };
  }, [activeRules, items, askingPrice, offsetPrice, escrowPct]);

  function handlePoolToggle(nextPool: boolean) {
    setPoolActive(nextPool);
    if (!nextPool && items["F2-HAVUZ"]) {
      const next = { ...items };
      delete next["F2-HAVUZ"];
      setItems(next);
    }
  }

  async function saveToFirestore() {
    setSaving(true);
    try {
      await setDoc(
        doc(db, "users", user.uid, "deals", "cigli-6784"),
        {
          address: "Çiğli Aydınlıkevler 6784. Sk. No:43",
          capacity: 80,
          askingPrice,
          offsetPrice,
          escrowPct,
          kitchenMode,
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
      kitchenMode,
      poolActive,
      summary,
      items,
    };
    downloadFile("devir_raporu.json", JSON.stringify(payload, null, 2), "application/json");
  }

  function exportMarkdownRecourse() {
    const blocks = activeRules
      .filter((r) => (items[r.id]?.status ?? "beklemede") !== "uygun")
      .map((r) => {
        const entry = items[r.id] ?? { status: "beklemede" as RuleStatus, deduction: 0, note: "" };
        const reasonText = typeof r.reason === "function" ? r.reason({ kitchenMode, poolActive }) : r.reason;
        return [
          `### ${r.id} - ${r.title}`,
          `- Durum: \`${entry.status}\` | Mahsup: ${Number(entry.deduction || 0).toLocaleString("tr-TR")} TL`,
          `- Dayanak: ${r.law}`,
          `- Sebep: ${reasonText}`,
          `- Risk: ${r.risk}`,
          `- Aksiyon: ${r.action}`,
          `- Rücu: ${r.recourse}`,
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
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex justify-between items-start flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">Çiğli 6784. Sk. No:43 — Devir Karar Paneli</h1>
          <p className="text-xs text-slate-400">
            Kullanıcı: {user.email ?? user.uid} · Karar: <b>{summary.decision}</b> · Bloker: {summary.blockers} · Geç:{" "}
            {summary.gecCount} · Beklemede: {summary.bekleCount}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Mahsup: <b>{summary.totalDed.toLocaleString("tr-TR")} TL</b> · Net:{" "}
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
          <button className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-sm" onClick={() => signOut(auth)}>
            Çıkış
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 bg-slate-900 p-4 rounded-xl border border-slate-800">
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
        <label className="text-xs space-y-1">
          <span>Mutfak Modeli</span>
          <select
            className="w-full p-2 rounded bg-slate-800 border border-slate-700"
            value={kitchenMode}
            onChange={(e) => setKitchenMode(e.target.value as KitchenMode)}
          >
            <option value="icerde">Kurum İçi Üretim</option>
            <option value="catering">Catering / Dış Hizmet</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm pt-5">
          <input type="checkbox" checked={poolActive} onChange={(e) => handlePoolToggle(e.target.checked)} />
          Havuz Aktif
        </label>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(
          [
            ["all", "Tümü"],
            ["faz1", "Faz 1: Ön Check"],
            ["faz2", "Faz 2: Kurum Kontrolleri"],
          ] as [PhaseFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setPhaseFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${
              phaseFilter === key ? "bg-sky-600 border-sky-500" : "bg-slate-900 border-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!loaded ? (
        <div className="text-sm text-slate-400">Firestore kaydı yükleniyor...</div>
      ) : (
        <div className="space-y-3">
          {visibleRules.map((r) => {
            const entry = items[r.id] ?? { status: "beklemede" as RuleStatus, deduction: 0, note: "" };
            const reasonText = typeof r.reason === "function" ? r.reason({ kitchenMode, poolActive }) : r.reason;

            return (
              <div key={r.id} className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <div className="font-semibold">
                    {r.id} · {r.title}{" "}
                    {r.blocker && <span className="text-xs text-rose-400">[BLOKER]</span>}
                  </div>
                  <span className="text-xs text-slate-400">
                    {r.phase === "faz1" ? "Faz 1: Ön Check" : "Faz 2: Kurum"} · {r.category}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm"
                    value={entry.status}
                    onChange={(e) =>
                      setItems({ ...items, [r.id]: { ...entry, status: e.target.value as RuleStatus } })
                    }
                  >
                    <option value="beklemede">Beklemede</option>
                    <option value="uygun">Uygun</option>
                    <option value="gec">Geç (Eksik/Düzeltilecek)</option>
                    <option value="kismi">Kısmi (Şartlı)</option>
                    <option value="kirmizi_bayrak">Kırmızı Bayrak</option>
                  </select>
                  <input
                    type="number"
                    className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm w-36"
                    value={entry.deduction}
                    placeholder="Mahsup (TL)"
                    onChange={(e) => setItems({ ...items, [r.id]: { ...entry, deduction: +e.target.value } })}
                  />
                  <input
                    className="p-1.5 rounded bg-slate-800 border border-slate-700 text-sm flex-1 min-w-48"
                    placeholder="Saha/kurum notu..."
                    value={entry.note}
                    onChange={(e) => setItems({ ...items, [r.id]: { ...entry, note: e.target.value } })}
                  />
                </div>

                {entry.status !== "uygun" ? (
                  <div
                    className={`text-xs bg-slate-950 p-3 rounded border-l-4 space-y-1 ${
                      entry.status === "kirmizi_bayrak" ? "border-rose-500" : "border-amber-500"
                    }`}
                  >
                    <div>
                      <b>Dayanak:</b> {r.law}
                    </div>
                    <div>
                      <b>Sebep:</b> {reasonText}
                    </div>
                    <div>
                      <b>Risk:</b> {r.risk}
                    </div>
                    <div>
                      <b>Aksiyon:</b> {r.action}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs bg-slate-950 p-2 rounded border-l-4 border-emerald-500 text-emerald-300">
                    <b>Uygun:</b> Bu kalemde aktif engel görünmüyor.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
