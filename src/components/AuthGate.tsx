"use client";

import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

interface AuthGateProps {
  children: (user: User) => React.ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const currentAuth = auth;
    if (!currentAuth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(currentAuth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-2 text-sm">
          <h1 className="font-bold text-rose-400">Firebase Yapılandırması Eksik</h1>
          <p className="text-slate-300">
            <code>NEXT_PUBLIC_FIREBASE_API_KEY</code> veya <code>NEXT_PUBLIC_FIREBASE_PROJECT_ID</code> okunamadı.
            Vercel Environment Variables değerlerini kontrol edip Redeploy al.
          </p>
        </div>
      </main>
    );
  }

  const firebaseAuth = auth;

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    } catch {
      setError("Giriş başarısız. E-posta/şifreyi veya Firebase Auth ayarlarını kontrol et.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setSubmitting(true);
    try {
      await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
    } catch {
      setError("Google girişi tamamlanamadı. Firebase Authorized Domains listesini kontrol et.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        Oturum kontrol ediliyor...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-4 bg-slate-900 p-6 rounded-xl border border-slate-800">
          <div>
            <h1 className="text-lg font-bold">Çiğli Devir Analizi Giriş</h1>
            <p className="text-xs text-slate-400">6784. Sk. No:43 · Firebase Auth korumalı panel</p>
          </div>
          <form onSubmit={handleEmailLogin} className="space-y-3">
            <input type="email" required className="w-full p-2.5 rounded bg-slate-800 border border-slate-700 text-sm" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="password" required className="w-full p-2.5 rounded bg-slate-800 border border-slate-700 text-sm" placeholder="Şifre" value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button disabled={submitting} className="w-full py-2.5 rounded bg-sky-600 hover:bg-sky-500 font-semibold text-sm disabled:opacity-60">
              {submitting ? "Giriş yapılıyor..." : "E-posta ile Giriş"}
            </button>
          </form>
          <button type="button" disabled={submitting} onClick={handleGoogleLogin} className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold text-sm disabled:opacity-60">
            Google ile Devam Et
          </button>
        </div>
      </main>
    );
  }

  return <>{children(user)}</>;
}
