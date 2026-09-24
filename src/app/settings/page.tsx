"use client";

import { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionCounts } from "@/lib/firestore-service";
import { CollectionName } from "@/types";
import {
  Database,
  Sparkles,
  Shield,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

export default function SettingsPage() {
  const [counts, setCounts] = useState<Record<CollectionName, number>>({
    research: 0,
    publications: 0,
    facilities: 0,
    news: 0,
    team: 0,
  });
  const [loading, setLoading] = useState(true);
  const [copiedRules, setCopiedRules] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const securityRulesSnippet = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Public read for website visitors, write only for authenticated admins
    match /research/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /publications/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /facilities/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /news/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /team/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    // Default fallback
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}`;

  const loadStats = async () => {
    try {
      setLoading(true);
      const res = await getCollectionCounts();
      setCounts(res);
    } catch (err: unknown) {
      console.error(err);
      setMessage({ type: "error", text: "Failed to query Firestore. Check security rules." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const copyRulesToClipboard = () => {
    navigator.clipboard.writeText(securityRulesSnippet);
    setCopiedRules(true);
    setTimeout(() => setCopiedRules(false), 2000);
  };

  return (
    <AdminShell
      title="Firestore & System Settings"
      description="Database provisioning, collection synchronization, and security rules."
    >
      {message && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs font-medium border ${
            message.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {message.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="hover:opacity-75">
            ✕
          </button>
        </div>
      )}

      {/* Seeding & Sync Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200 mb-2">
              <Sparkles size={12} className="text-amber-400" />
              Database Configuration
            </div>
            <h2 className="text-xl font-bold text-slate-900">Database Active</h2>
            <p className="mt-1 text-xs text-slate-500 max-w-xl">
              The dashboard is actively connected to Firestore and serves as the single source of truth for the live website. Data changes are reflected immediately.
            </p>
          </div>
        </div>

        {/* Live Counts Table */}
        <div className="mt-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Current Document Counts by Collection
          </h3>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
            {Object.entries(counts).map(([name, count]) => (
              <div
                key={name}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-center"
              >
                <span className="text-[11px] font-mono text-slate-500 uppercase block">
                  {name}
                </span>
                <span className="text-2xl font-bold text-slate-900 mt-1 block">
                  {loading ? "..." : count}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">documents</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Security Rules Helper */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Shield size={18} className="text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Recommended Firestore Security Rules
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://console.firebase.google.com/project/medinfolabdotcom/firestore/rules"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <span>Open Firebase Console</span>
              <ExternalLink size={12} />
            </a>
            <button
              onClick={copyRulesToClipboard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              {copiedRules ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              <span>{copiedRules ? "Copied!" : "Copy Rules"}</span>
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Ensure these rules are published in your Firebase Console under{" "}
          <strong className="text-slate-800">Firestore Database &gt; Rules</strong> so the public frontend can read content without login, while only authenticated administrators can modify data:
        </p>

        <pre className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-700 overflow-x-auto leading-relaxed">
          {securityRulesSnippet}
        </pre>
      </div>

      {/* Firebase Config Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
          <Database size={15} className="text-blue-600" />
          Environment & Configuration
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="text-slate-500 font-mono text-[10px]">NEXT_PUBLIC_FIREBASE_PROJECT_ID</span>
            <p className="text-slate-800 font-mono mt-0.5">medinfolabdotcom</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="text-slate-500 font-mono text-[10px]">NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</span>
            <p className="text-slate-800 font-mono mt-0.5">medinfolabdotcom.firebaseapp.com</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="text-slate-500 font-mono text-[10px]">NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET</span>
            <p className="text-slate-800 font-mono mt-0.5">medinfolabdotcom.firebasestorage.app</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="text-slate-500 font-mono text-[10px]">NEXT_PUBLIC_FIREBASE_APP_ID</span>
            <p className="text-slate-800 font-mono mt-0.5 truncate">1:550611314239:web:1b72d2270ccd9863c1ba8a</p>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
