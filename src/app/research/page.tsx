"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionItems, upsertItem, removeItem } from "@/lib/firestore-service";
import { ResearchArea } from "@/types";
import { initialResearch } from "@/lib/seed-data";
import { storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  FlaskConical,
  X,
  Check,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

export default function ResearchAdminPage() {
  const [items, setItems] = useState<ResearchArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ResearchArea | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingHome, setSyncingHome] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form Fields
  const [formData, setFormData] = useState<Partial<ResearchArea>>({
    id: "",
    slug: "",
    title: "",
    summary: "",
    description: "",
    order: 1,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getCollectionItems<ResearchArea>("research");
      setItems(res);
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load research areas from Firestore." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      id: "research-" + Date.now(),
      slug: "",
      title: "",
      summary: "",
      description: "",
      order: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: ResearchArea) => {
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
        id: `research-${generatedSlug || Date.now()}`,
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
      const storageRef = ref(storage, `research/${Date.now()}_${file.name}`);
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
      setNotice({ type: "error", text: "Please fill in title, slug, and summary." });
      return;
    }

    try {
      setSaving(true);
      const payload: ResearchArea = {
        id: formData.id || `research-${formData.slug}`,
        slug: formData.slug || "",
        title: formData.title || "",
        summary: formData.summary || "",
        description: formData.description || "",
        order: Number(formData.order) || 1,
        imageUrl: formData.imageUrl || "",
      };

      await upsertItem("research", payload);
      setModalOpen(false);
      setNotice({
        type: "success",
        text: editingItem ? "Research area updated successfully!" : "Research area created successfully!",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to save research area to Firestore." });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncHomeResearch = async () => {
    try {
      setSyncingHome(true);
      const legacyIds = [
        "research-clinical-information",
        "research-physiological-signals",
        "research-digital-systems",
      ];
      for (const area of initialResearch) {
        await upsertItem("research", area);
      }
      for (const legacyId of legacyIds) {
        if (items.some((i) => i.id === legacyId)) {
          await removeItem("research", legacyId);
        }
      }
      setNotice({
        type: "success",
        text: "Synced all 6 Home Research Areas and illustrations to Firebase!",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({
        type: "error",
        text: "Failed to sync Home Research Areas to Firestore. Ensure you are signed in as admin.",
      });
    } finally {
      setSyncingHome(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeItem("research", id);
      setDeleteConfirmId(null);
      setNotice({ type: "success", text: "Research area deleted successfully." });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to delete item from Firestore." });
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(search.toLowerCase()) ||
      item.summary?.toLowerCase().includes(search.toLowerCase()) ||
      item.slug?.toLowerCase().includes(search.toLowerCase());
        return matchesSearch;
  });

  return (
    <AdminShell
      title="Research Areas"
      description="Manage active research tracks displayed on the public research page."
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleSyncHomeResearch}
            disabled={syncingHome}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={15} className={syncingHome ? "animate-spin" : ""} />
            <span>{syncingHome ? "Syncing..." : "Sync Home Research Areas"}</span>
          </button>
          <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-xs font-bold shadow-lg shadow-sm transition-all cursor-pointer"
        >
          <Plus size={16} />
          <span>New Research Area</span>
          </button>
        </div>
      }
    >
      {/* Toast Notice */}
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
            placeholder="Search research areas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          
          <span className="text-xs text-slate-500 font-mono">
            {filteredItems.length} of {items.length} items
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
          <FlaskConical size={36} className="text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No research areas found</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search ? "No matches for your search query." : "Add a research area or seed the initial website data from the Dashboard."}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus size={14} /> Add First Area
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredItems.map((item, index) => (
            <div
              key={item.id}
              className="group relative flex flex-col md:flex-row md:items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-slate-300 hover:bg-white"
            >
              <div className="flex items-start gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-900 font-mono text-xs font-bold border border-slate-200">
                  0{item.order || index + 1}
                </span>
                {item.imageUrl && (
                  <img src={item.imageUrl} alt={item.title} className="hidden sm:block h-14 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1" />
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-slate-900 transition-colors">
                      {item.title}
                    </h3>
                    <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {"Active"}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      #{item.slug}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 max-w-3xl leading-relaxed">
                    {item.summary}
                  </p>
                  {item.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-1 italic">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 md:mt-0 flex items-center gap-2 shrink-0 self-end md:self-center">
                <a
                  href={`http://localhost:3000/research#${item.slug}`}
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
                  title="Edit item"
                >
                  <Edit2 size={15} />
                </button>
                <button
                  onClick={() => setDeleteConfirmId(item.id)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
                  title="Delete item"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              {/* Inline Delete Confirmation */}
              {deleteConfirmId === item.id && (
                <div className="absolute inset-0 z-10 flex items-center justify-between rounded-2xl bg-white/95 border border-rose-200 px-6 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle size={16} />
                    <span>Permanently delete &quot;{item.title}&quot; from Firestore?</span>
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
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-100 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? "Edit Research Area" : "New Research Area"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-500 hover:text-slate-900"
              >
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
                  placeholder="e.g. Clinical information"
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
                    placeholder="clinical-information"
                    value={formData.slug || ""}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 font-mono placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.order || 1}
                    onChange={(e) => setFormData({ ...formData, order: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Summary (Homepage Card) *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Short one or two sentence summary shown on home cards..."
                  value={formData.summary || ""}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Detailed Description (Research Page)
                </label>
                <textarea
                  rows={3}
                  placeholder="In-depth explanation of the investigative research track..."
                  value={formData.description || ""}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              


              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">Research Image</label>
                <div className="flex gap-2 items-center">
                  <input type="text" value={formData.imageUrl || ""} onChange={(e) => setFormData({...formData, imageUrl: e.target.value})} className="flex-1 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-100" placeholder="https://..." />
                  <div className="relative">
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                    <button type="button" disabled={uploading} className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300 disabled:opacity-50">
                      {uploading ? "Uploading..." : "Upload"}
                    </button>
                  </div>
                </div>
                {formData.imageUrl && <img src={formData.imageUrl} alt="Preview" className="mt-2 h-20 w-32 rounded-xl object-cover border border-slate-200" />}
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
                  <span>{editingItem ? "Save Changes" : "Create Area"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

