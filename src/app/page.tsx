"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { useAuth } from "@/lib/auth-context";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  shouldAutoSyncPublications,
  syncPublicationsAndNews,
  syncPublicationsFromOpenAlex,
} from "@/lib/sync-all";
import { CollectionName } from "@/types";
import {
  FlaskConical,
  BookOpen,
  Building2,
  Newspaper,
  Users,
  ArrowRight,
  AlertTriangle,
  Layers,
  RefreshCw,
  Check,
  X,
} from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const [counts, setCounts] = useState<Record<CollectionName, number>>({
    research: 0,
    publications: 0,
    facilities: 0,
    news: 0,
    team: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!user || !shouldAutoSyncPublications()) return;
    let active = true;
    syncPublicationsFromOpenAlex()
      .then(({ count }) => {
        if (active) {
          setSyncNotice({
            type: "success",
            text: `Auto-synced ${count} publications from OpenAlex.`,
          });
        }
      })
      .catch((err) => {
        console.warn("Background publication auto-sync skipped:", err);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSyncAll = async () => {
    try {
      setSyncingAll(true);
      setSyncNotice(null);
      const { publicationsCount, newsCount, errors } = await syncPublicationsAndNews();
      const parts: string[] = [];
      if (publicationsCount !== null) {
        parts.push(`${publicationsCount} publications`);
      }
      if (newsCount !== null) {
        parts.push(`${newsCount} LinkedIn posts`);
      }
      if (errors.length === 0) {
        setSyncNotice({
          type: "success",
          text: `Synced ${parts.join(" and ")} into Firestore.`,
        });
      } else {
        const prefix = parts.length > 0 ? `Synced ${parts.join(" and ")}. ` : "";
        setSyncNotice({
          type: "error",
          text: `${prefix}${errors.join(" | ")}`,
        });
      }
    } catch (err: unknown) {
      setSyncNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to sync publications and news.",
      });
    } finally {
      setSyncingAll(false);
    }
  };

  useEffect(() => {
    const collections: CollectionName[] = [
      "research",
      "publications",
      "facilities",
      "news",
      "team",
    ];

    setLoading(true);
    let loadedCount = 0;
    
    const unsubscribers = collections.map((colName) => {
      const colRef = collection(db, colName);
      return onSnapshot(colRef, (snapshot) => {
        setCounts((prev) => ({ ...prev, [colName]: snapshot.size }));
        loadedCount++;
        if (loadedCount >= collections.length) setLoading(false);
      }, (err) => {
        console.error(err);
        setError("Failed to load live data.");
        setLoading(false);
      });
    });

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, []);

  const totalDocuments = Object.values(counts).reduce((a, b) => a + b, 0);

  const statCards = [
    {
      name: "Research Areas",
      key: "research" as CollectionName,
      count: counts.research,
      icon: FlaskConical,
      href: "/research",
      color: "bg-blue-50 text-blue-600 border-blue-100",
      description: "Active laboratory investigative tracks",
    },
    {
      name: "Publications",
      key: "publications" as CollectionName,
      count: counts.publications,
      icon: BookOpen,
      href: "/publications",
      color: "bg-emerald-50 text-emerald-600 border-emerald-100",
      description: "Journal papers, conference proceedings",
    },
    {
      name: "Facilities",
      key: "facilities" as CollectionName,
      count: counts.facilities,
      icon: Building2,
      href: "/facilities",
      color: "bg-amber-50 text-amber-600 border-amber-100",
      description: "Physical and computing laboratories",
    },
    {
      name: "News & Seminars",
      key: "news" as CollectionName,
      count: counts.news,
      icon: Newspaper,
      href: "/news",
      color: "bg-purple-50 text-purple-600 border-purple-100",
      description: "Announcements, seminars, and laboratory updates",
    },
    {
      name: "Team Members",
      key: "team" as CollectionName,
      count: counts.team,
      icon: Users,
      href: "/team",
      color: "bg-rose-50 text-rose-600 border-rose-100",
      description: "Principal investigators, researchers, engineers",
    },
  ];

  return (
    <AdminShell
      title="System Overview"
      description="Manage and publish content directly to MedInfoLab (MINDH) via Firebase Firestore."
      actions={
        <button
          type="button"
          onClick={handleSyncAll}
          disabled={syncingAll}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={15} className={syncingAll ? "animate-spin" : ""} />
          <span>{syncingAll ? "Syncing..." : "Sync Publications & News"}</span>
        </button>
      }
    >
      {/* Alerts */}
      {syncNotice && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs font-medium border ${
            syncNotice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {syncNotice.type === "success" ? <Check size={16} /> : <AlertTriangle size={16} />}
            <span>{syncNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="hover:opacity-75"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} className="text-rose-600 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <Link href="/settings" className="text-xs text-rose-700 underline font-semibold">
            View Security Rules Guide
          </Link>
        </div>
      )}

      {/* Stat Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.name}
              className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg border ${stat.color}`}
                  >
                    <Icon size={18} />
                  </div>
                  <span className="text-2xl font-bold text-slate-900">
                    {loading ? "..." : stat.count}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">
                  {stat.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">{stat.description}</p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href={stat.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                >
                  Manage items
                  <ArrowRight
                    size={13}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>
                <span className="text-[10px] text-slate-400 font-mono">
                  col: {stat.key}
                </span>
              </div>
            </div>
          );
        })}

        {/* Total Documents Summary Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-900 p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                <Layers size={18} />
              </div>
              <span className="text-2xl font-bold text-white">
                {loading ? "..." : totalDocuments}
              </span>
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">
              Total Documents
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Active records synced with the public frontend portal
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Firestore Config & Sync
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>


    </AdminShell>
  );
}
