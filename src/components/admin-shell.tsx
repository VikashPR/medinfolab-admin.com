"use client";

import { ProtectedRoute } from "./protected-route";
import { Sidebar } from "./sidebar";
import { Database, CheckCircle2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { getCollectionCounts } from "@/lib/firestore-service";

interface AdminShellProps {
  children: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function AdminShell({
  children,
  title,
  description,
  actions,
}: AdminShellProps) {
  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);

  useEffect(() => {
    // Quick probe to check Firestore connectivity
    getCollectionCounts()
      .then(() => setFirestoreConnected(true))
      .catch(() => setFirestoreConnected(false));
  }, []);

  return (
    <ProtectedRoute>
      <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden font-sans">
        {/* Sidebar */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Top Header Bar */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
            <div className="flex items-center gap-3 pl-12 md:pl-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Admin Console
              </span>
              <span className="text-slate-300">/</span>
              <span className="text-xs font-medium text-slate-700">{title}</span>
            </div>

            <div className="flex items-center gap-4">
              {/* Firestore Status Pill */}
              <div className="hidden sm:flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium">
                <Database size={14} className="text-slate-400" />
                <span className="text-slate-600">Firestore:</span>
                {firestoreConnected === null ? (
                  <span className="flex items-center gap-1 text-amber-600">
                    <RefreshCw size={12} className="animate-spin" /> Checking
                  </span>
                ) : firestoreConnected ? (
                  <span className="flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 size={14} /> Connected
                  </span>
                ) : (
                  <span className="text-rose-600">Offline / Check Rules</span>
                )}
              </div>
            </div>
          </header>

          {/* Page Body */}
          <main className="flex-1 overflow-y-auto bg-slate-50 p-6 md:p-8">
            <div className="mx-auto max-w-7xl space-y-6">
              {/* Page Title & Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                    {title}
                  </h1>
                  {description && (
                    <p className="mt-1.5 text-sm text-slate-500">{description}</p>
                  )}
                </div>
                {actions && <div className="flex items-center gap-3">{actions}</div>}
              </div>

              {/* Injected Content */}
              {children}
            </div>
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
