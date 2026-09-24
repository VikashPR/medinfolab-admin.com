"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import {
  getCollectionCounts,
} from "@/lib/firestore-service";
import { CollectionName } from "@/types";
import {
  FlaskConical,
  BookOpen,
  Building2,
  Newspaper,
  Users,
  Database,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Shield,
  Layers,
} from "lucide-react";

export default function DashboardPage() {
  const [counts, setCounts] = useState<Record<CollectionName, number>>({
    research: 0,
    publications: 0,
    facilities: 0,
    news: 0,
    team: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getCollectionCounts();
      setCounts(res);
    } catch (err: unknown) {
      console.error(err);
      setError("Failed to load collection counts. Check your Firestore Security Rules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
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
          onClick={fetchStats}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh Stats
        </button>
      }
    >
      {/* Alerts */}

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

      {/* Integration Info Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
          <Database size={14} className="text-slate-400" />
          Backend Connection Details
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <span className="text-slate-500 block font-mono text-[10px] uppercase">Firebase Project ID</span>
            <span className="text-slate-900 font-medium mt-0.5 block">medinfolabdotcom</span>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <span className="text-slate-500 block font-mono text-[10px] uppercase">Auth Domain</span>
            <span className="text-slate-900 font-medium mt-0.5 block truncate">medinfolabdotcom.firebaseapp.com</span>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <span className="text-slate-500 block font-mono text-[10px] uppercase">Live Frontend</span>
            <a
              href="http://localhost:3000"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline font-medium mt-0.5 inline-flex items-center gap-1"
            >
              http://localhost:3000 <ExternalLink size={11} />
            </a>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <span className="text-slate-500 block font-mono text-[10px] uppercase">Security Mode</span>
            <span className="text-emerald-600 font-medium mt-0.5 inline-flex items-center gap-1">
              <Shield size={12} /> Admin Auth Enforced
            </span>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
