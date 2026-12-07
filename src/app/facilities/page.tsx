"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionItems, upsertItem, removeItem } from "@/lib/firestore-service";
import { storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Facility } from "@/types";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Building2,
  X,
  Check,
  AlertCircle,
  Loader2,
  ExternalLink,
} from "lucide-react";

const FACILITY_CATEGORIES = [
  "Sensor",
  "Edge Device",
  "Camera",
  "3D Printers",
  "Laboratory Equipment",
] as const;

export default function FacilitiesAdminPage() {
  const [items, setItems] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Facility | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form
  const [formData, setFormData] = useState<Partial<Facility>>({
    id: "",
    slug: "",
    name: "",
    summary: "",
    category: "Sensor",
    order: 1,
    imageUrl: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getCollectionItems<Facility>("facilities");
      setItems(res);
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load facilities from Firestore." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setUploadStatus(null);
    setFormData({
      id: "facility-" + Date.now(),
      slug: "",
      name: "",
      summary: "",
      category: "Sensor",
      order: items.length + 1,
      imageUrl: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (item: Facility) => {
    setEditingItem(item);
    setUploadStatus(null);
    setFormData({ ...item });
    setModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    if (!editingItem) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setFormData((prev) => ({
        ...prev,
        name: val,
        slug: generatedSlug,
        id: `facility-${generatedSlug || Date.now()}`,
      }));
    } else {
      setFormData((prev) => ({ ...prev, name: val }));
    }
  };

  
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadStatus({ type: "info", text: "Uploading image (0%)..." });
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storageRef = ref(storage, `facilities/${Date.now()}_${safeName}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const pct = snapshot.totalBytes
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            : 0;
          setUploadStatus({ type: "info", text: `Uploading image (${pct}%)...` });
        },
        (error) => {
          console.error(error);
          setUploadStatus({
            type: "error",
            text: error.message || "Image upload failed. Check Firebase Storage permissions.",
          });
          setNotice({ type: "error", text: "Image upload failed." });
          setUploading(false);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            setFormData((prev) => ({ ...prev, imageUrl: downloadURL }));
            setUploadStatus({
              type: "success",
              text: "Image uploaded! Click Save Changes to persist it.",
            });
            setNotice({ type: "success", text: "Image uploaded successfully!" });
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to read uploaded image URL.";
            setUploadStatus({ type: "error", text: msg });
          } finally {
            setUploading(false);
          }
        }
      );
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Failed to start image upload.";
      setUploadStatus({ type: "error", text: msg });
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.slug || !formData.summary) {
      setNotice({ type: "error", text: "Please fill in facility name, slug, and summary." });
      return;
    }

    try {
      setSaving(true);
      const payload: Facility = {
        id: formData.id || `facility-${formData.slug}`,
        slug: formData.slug || "",
        name: formData.name || "",
        summary: formData.summary || "",
        category: formData.category || "Laboratory Equipment",
        order: Number(formData.order) || 1,
        imageUrl: formData.imageUrl || "",
      };

      await upsertItem("facilities", payload);
      setModalOpen(false);
      setNotice({
        type: "success",
        text: editingItem ? "Facility updated." : "Facility added successfully.",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to save facility." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeItem("facilities", id);
      setDeleteConfirmId(null);
      setNotice({ type: "success", text: "Facility deleted." });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to delete facility." });
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name?.toLowerCase().includes(search.toLowerCase()) ||
      item.summary?.toLowerCase().includes(search.toLowerCase()) ||
      item.category?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      filterCategory === "all" ||
      (item.category || "").trim().toLowerCase() === filterCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  return (
    <AdminShell
      title="Facilities & Laboratories"
      description="Manage physical workspaces, instrumentation, and shared lab environments."
      actions={
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-xs font-bold shadow-lg shadow-sm transition-all cursor-pointer"
        >
          <Plus size={16} />
          <span>New Facility</span>
        </button>
      }
    >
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
            placeholder="Search facilities..."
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
            {FACILITY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat.toLowerCase()}>
                {cat}
              </option>
            ))}
          </select>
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
          <Building2 size={36} className="text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No facilities listed</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search ? "No matching records." : "Create a facility or seed data from the dashboard."}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus size={14} /> Add First Facility
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-slate-300 hover:bg-white"
            >
              <div>
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="mb-4 h-36 w-full rounded-xl object-cover border border-slate-200 bg-slate-100"
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-amber-950/80 border border-amber-800/60 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    {item.category || "Laboratory Equipment"}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-slate-900 transition-colors">
                  {item.name}
                </h3>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  {item.summary}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500">#{item.slug}</span>
                <div className="flex items-center gap-2">
                  <a
                    href="http://localhost:3000/facilities"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    title="Preview on Website"
                  >
                    <ExternalLink size={14} />
                  </a>
                  <button
                    onClick={() => openEditModal(item)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(item.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {deleteConfirmId === item.id && (
                <div className="absolute inset-0 z-10 flex flex-col justify-center items-center rounded-2xl bg-white/95 border border-rose-200 p-6 text-center backdrop-blur-sm">
                  <p className="text-xs text-rose-700 font-medium mb-3">
                    Delete &quot;{item.name}&quot;?
                  </p>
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
                {editingItem ? "Edit Facility" : "New Facility"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Signal laboratory"
                  value={formData.name || ""}
                  onChange={(e) => handleNameChange(e.target.value)}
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
                    placeholder="signal-laboratory"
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
                  Category
                </label>
                <select
                  value={formData.category || "Sensor"}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                >
                  {FACILITY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  {formData.category &&
                    !FACILITY_CATEGORIES.some(
                      (c) => c.toLowerCase() === formData.category?.trim().toLowerCase()
                    ) && (
                      <option value={formData.category}>{formData.category}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Facility description and capabilities..."
                  value={formData.summary || ""}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Facility Image (Upload or URL)
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={formData.imageUrl || ""}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-100"
                    placeholder="Paste https://... or upload from device"
                  />
                  <label
                    className={`inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer transition-colors ${
                      uploading ? "opacity-60 pointer-events-none" : ""
                    }`}
                  >
                    {uploading && <Loader2 size={12} className="animate-spin" />}
                    <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                {uploadStatus && (
                  <p
                    className={`mt-1.5 text-[11px] font-medium ${
                      uploadStatus.type === "error"
                        ? "text-rose-600"
                        : uploadStatus.type === "success"
                          ? "text-emerald-700"
                          : "text-slate-600"
                    }`}
                  >
                    {uploadStatus.text}
                  </p>
                )}
                {formData.imageUrl && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <img
                      src={formData.imageUrl}
                      alt="Preview"
                      referrerPolicy="no-referrer"
                      className="h-20 w-28 rounded-lg object-cover border border-slate-200 bg-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, imageUrl: "" }));
                        setUploadStatus(null);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Remove Image
                    </button>
                  </div>
                )}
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
                  disabled={saving || uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-50"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  <span>{editingItem ? "Save Changes" : "Save Facility"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
