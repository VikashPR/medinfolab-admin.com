"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionItems, upsertItem, removeItem } from "@/lib/firestore-service";
import { storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { NewsItem } from "@/types";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Newspaper,
  X,
  Check,
  AlertCircle,
  Loader2,
  Calendar,
  ExternalLink,
  RefreshCw,
  Link2,
} from "lucide-react";

const LINKEDIN_FEED_STORAGE_KEY = "medinfolab_linkedin_feed_url";

export default function NewsAdminPage() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NewsItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedUrl, setFeedUrl] = useState("");
  const [hasEnvFeedUrl, setHasEnvFeedUrl] = useState(false);
  const [showSyncConfig, setShowSyncConfig] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form
  const [formData, setFormData] = useState<Partial<NewsItem>>({
    id: "",
    slug: "",
    title: "",
    summary: "",
    date: new Date().toISOString().split("T")[0],
    category: "Laboratory news",
    url: "#",
    order: 1,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getCollectionItems<NewsItem>("news");
      setItems(res);
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load news items." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    try {
      const saved = window.localStorage.getItem(LINKEDIN_FEED_STORAGE_KEY);
      if (saved) setFeedUrl(saved);
    } catch {
      // Ignore storage access errors
    }
    fetch("/api/sync-linkedin-news")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hasEnvFeedUrl?: boolean } | null) => {
        if (data?.hasEnvFeedUrl) setHasEnvFeedUrl(true);
      })
      .catch(() => {});
  }, []);

  const handleSyncLinkedIn = async (overrideUrl?: string) => {
    const activeUrl = (overrideUrl ?? feedUrl).trim();
    if (!activeUrl && !hasEnvFeedUrl) {
      setShowSyncConfig(true);
      setNotice({
        type: "error",
        text: "Paste your RSS.app JSON or RSS feed URL for the lab LinkedIn page below, then click Save & Sync.",
      });
      return;
    }

    try {
      setSyncing(true);
      setNotice(null);

      if (activeUrl) {
        try {
          window.localStorage.setItem(LINKEDIN_FEED_STORAGE_KEY, activeUrl);
        } catch {
          // Ignore storage access errors
        }
      }

      const res = await fetch("/api/sync-linkedin-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedUrl: activeUrl || undefined }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        count?: number;
        items?: NewsItem[];
        error?: string;
      };

      if (!res.ok) {
        setNotice({
          type: "error",
          text: data.error || `Failed to fetch LinkedIn feed (HTTP ${res.status}).`,
        });
        return;
      }

      const fetchedItems = data.items || [];
      if (fetchedItems.length === 0) {
        setNotice({
          type: "error",
          text: "Feed loaded, but 0 posts were found. Check that your RSS.app feed has posts.",
        });
        return;
      }

      await Promise.all(fetchedItems.map((item) => upsertItem("news", item)));
      setShowSyncConfig(false);
      await loadData();
      setNotice({
        type: "success",
        text: `Synced ${fetchedItems.length} LinkedIn post${fetchedItems.length === 1 ? "" : "s"} into Firestore.`,
      });
    } catch (err: unknown) {
      console.error(err);
      const message = err instanceof Error ? err.message : "Failed to sync LinkedIn posts.";
      setNotice({ type: "error", text: message });
    } finally {
      setSyncing(false);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      id: "news-" + Date.now(),
      slug: "",
      title: "",
      summary: "",
      date: new Date().toISOString().split("T")[0],
      category: "Laboratory news",
      url: "#",
      order: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: NewsItem) => {
    setEditingItem(item);
    setFormData({ ...item });
    setModalOpen(true);
  };

  const handleTitleChange = (val: string) => {
    if (!editingItem) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setFormData((prev) => ({
        ...prev,
        title: val,
        slug: generatedSlug,
        id: `news-${generatedSlug || Date.now()}`,
      }));
    } else {
      setFormData((prev) => ({ ...prev, title: val }));
    }
  };

  
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const storageRef = ref(storage, `news/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on(
        "state_changed",
        (snapshot: any) => {},
        (error: any) => {
          console.error(error);
          setNotice({ type: "error", text: "Image upload failed." });
          setUploading(false);
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          setFormData((prev) => ({ ...prev, imageUrl: downloadURL }));
          setUploading(false);
          setNotice({ type: "success", text: "Image uploaded successfully!" });
        }
      );
    } catch (err) {
      console.error(err);
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.slug || !formData.summary) {
      setNotice({ type: "error", text: "Please enter title, slug, and summary." });
      return;
    }

    try {
      setSaving(true);
      const payload: NewsItem = {
        id: formData.id || `news-${formData.slug}`,
        slug: formData.slug || "",
        title: formData.title || "",
        summary: formData.summary || "",
        date: formData.date || new Date().toISOString().split("T")[0],
        category: formData.category || "Laboratory news",
        url: formData.url || "#",
        order: Number(formData.order) || 1,
        imageUrl: formData.imageUrl || "",
      };

      await upsertItem("news", payload);
      setModalOpen(false);
      setNotice({
        type: "success",
        text: editingItem ? "News item updated." : "News item published.",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to save news item." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeItem("news", id);
      setDeleteConfirmId(null);
      setNotice({ type: "success", text: "News item deleted." });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to delete news item." });
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(search.toLowerCase()) ||
      item.summary?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      filterCategory === "all" ||
      item.category?.toLowerCase() === filterCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  return (
    <AdminShell
      title="News & Seminars"
      description="Manage updates, scientific announcements, and seminar listings."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowSyncConfig((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2.5 text-xs font-semibold shadow-sm transition-all cursor-pointer"
            title="Configure LinkedIn RSS/JSON Feed URL"
          >
            <Link2 size={15} />
            <span>Feed URL</span>
          </button>
          <button
            type="button"
            onClick={() => handleSyncLinkedIn()}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
            <span>{syncing ? "Syncing..." : "Sync LinkedIn"}</span>
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-xs font-bold shadow-lg shadow-sm transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>New Announcement</span>
          </button>
        </div>
      }
    >
      {showSyncConfig && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                LinkedIn Feed Sync (RSS.app / RSS / JSON Feed)
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Create a free feed from{" "}
                <span className="font-mono text-slate-800">
                  https://www.linkedin.com/company/medical-informatics-and-digital-health-lab
                </span>{" "}
                on RSS.app (no LinkedIn Company Admin access required) and paste the JSON or XML feed URL below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSyncConfig(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder={
                hasEnvFeedUrl
                  ? "Using LINKEDIN_FEED_URL from server env (or paste override https://rss.app/feeds/...)"
                  : "https://rss.app/feeds/v1.1/your-feed-id.json"
              }
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleSyncLinkedIn(feedUrl)}
              disabled={syncing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
            >
              {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              <span>{syncing ? "Syncing..." : "Save & Sync Now"}</span>
            </button>
          </div>
        </div>
      )}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs font-medium border ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notice.type === "success" ? <Check size={16} /> : <AlertCircle size={16} />}
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="hover:opacity-75">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search news..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="linkedin">LinkedIn</option>
            <option value="laboratory news">Laboratory news</option>
            <option value="seminar">Seminar</option>
            <option value="grant">Grant / Award</option>
          </select>
          <span className="text-xs text-slate-500 font-mono">
            {filteredItems.length} items
          </span>
        </div>
      </div>

      {/* Items List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
          <Loader2 className="animate-spin text-slate-900" size={24} />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <Newspaper size={36} className="text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No news or seminars found</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search ? "No records match search." : "Create an announcement or seed data from the dashboard."}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus size={14} /> Add First Announcement
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="group relative flex flex-col md:flex-row md:items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-slate-300 hover:bg-white"
            >
              <div className="flex items-start gap-4 max-w-3xl">
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="hidden sm:block h-16 w-24 shrink-0 rounded-xl object-cover border border-slate-200 bg-slate-100"
                  />
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="rounded-md bg-purple-950/80 border border-purple-800/60 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                      {item.category || "News"}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                      <Calendar size={12} className="text-slate-500" />
                      {item.date}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      #{item.slug}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-slate-900 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>

              <div className="mt-4 md:mt-0 flex items-center gap-2 shrink-0 self-end md:self-center">
                <a
                  href="http://localhost:3000/news"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  title="Preview on Website"
                >
                  <ExternalLink size={15} />
                </a>
                <button
                  onClick={() => openEditModal(item)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  <Edit2 size={15} />
                </button>
                <button
                  onClick={() => setDeleteConfirmId(item.id)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              {deleteConfirmId === item.id && (
                <div className="absolute inset-0 z-10 flex items-center justify-between rounded-2xl bg-white/95 border border-rose-200 px-6 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle size={16} />
                    <span>Delete &quot;{item.title}&quot;?</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDeleteConfirmId(null)}
                      className="rounded-lg px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg bg-rose-700 hover:bg-rose-600 px-3 py-1.5 text-xs font-semibold text-slate-900"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-100 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? "Edit Announcement" : "New Announcement"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Laboratory update"
                  value={formData.title || ""}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="laboratory-update"
                    value={formData.slug || ""}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 font-mono placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Publication Date
                  </label>
                  <input
                    type="date"
                    value={formData.date || ""}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    placeholder="Laboratory news, Seminar, etc."
                    value={formData.category || ""}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    URL or Resource Link
                  </label>
                  <input
                    type="text"
                    placeholder="https://... or #"
                    value={formData.url || "#"}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Summary text of the announcement..."
                  value={formData.summary || ""}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">Image URL</label>
                <div className="flex gap-2 items-center">
                  <input type="text" value={formData.imageUrl || ''} onChange={(e) => setFormData({...formData, imageUrl: e.target.value})} className="flex-1 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-100" placeholder="https://..." />
                  <div className="relative">
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                    <button type="button" disabled={uploading} className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300 disabled:opacity-50">
                      {uploading ? 'Uploading...' : 'Upload'}
                    </button>
                  </div>
                </div>
                {formData.imageUrl && <img src={formData.imageUrl} alt="Preview" referrerPolicy="no-referrer" className="mt-2 h-20 rounded object-cover border border-slate-200" />}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-5 py-2 text-xs font-bold shadow-lg shadow-sm disabled:opacity-50"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  <span>{editingItem ? "Save Changes" : "Publish Announcement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
