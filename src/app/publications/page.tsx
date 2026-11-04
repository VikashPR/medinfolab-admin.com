"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionItems, upsertItem, removeItem } from "@/lib/firestore-service";
import { batchSavePublicationsToFirestore } from "@/lib/openalex-sync";
import { Publication } from "@/types";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  BookOpen,
  X,
  Check,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
  Copy,
} from "lucide-react";

export default function PublicationsAdminPage() {
  const [items, setItems] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Publication | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Form
  const [formData, setFormData] = useState<{
    id: string;
    slug: string;
    title: string;
    authorsString: string;
    venue: string;
    year: number;
    type: string;
    abstract: string;
    bibtex: string;
    url: string;
    order: number;
  }>({
    id: "",
    slug: "",
    title: "",
    authorsString: "",
    venue: "",
    year: new Date().getFullYear(),
    type: "Journal article",
    abstract: "",
    bibtex: "",
    url: "#",
    order: 1,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getCollectionItems<Publication>("publications");
      setItems(res);
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load publications from Firestore." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);
  const handleSyncOpenAlex = async () => {
    try {
      setSyncing(true);
      setNotice({ type: "success", text: "Connecting to academic database to sync all publications..." });
      
      const res = await fetch("/api/sync-publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${res.status}`);
      }
      
      const result = await res.json();
      if (!result.success || !Array.isArray(result.publications)) {
        throw new Error(result.error || "Failed to retrieve publications from OpenAlex.");
      }

      setNotice({
        type: "success",
        text: `Retrieved all ${result.publications.length} works from OpenAlex. Writing into Firestore...`,
      });

      // Save directly to Firestore using active authenticated admin session
      const savedCount = await batchSavePublicationsToFirestore(result.publications);

      setNotice({
        type: "success",
        text: `Successfully synchronized all ${savedCount} publications into Firestore!`,
      });
      
      await loadData();
    } catch (err: any) {
      console.error("OpenAlex Sync error:", err);
      setNotice({ type: "error", text: err.message || "Error syncing with OpenAlex." });
    } finally {
      setSyncing(false);
    }
  };


  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      id: "publication-" + Date.now(),
      slug: "",
      title: "",
      authorsString: "Research Group",
      venue: "",
      year: new Date().getFullYear(),
      type: "Journal article",
      abstract: "",
      bibtex: "",
      url: "#",
      order: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: Publication) => {
    setEditingItem(item);
    setFormData({
      id: item.id,
      slug: item.slug,
      title: item.title,
      authorsString: Array.isArray(item.authors) ? item.authors.join(", ") : "",
      venue: item.venue || "",
      year: item.year || new Date().getFullYear(),
      type: item.type || "Journal article",
      abstract: item.abstract || "",
      bibtex: item.bibtex || "",
      url: item.url || "#",
      order: item.order || 1,
    });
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
        id: `publication-${generatedSlug || Date.now()}`,
      }));
    } else {
      setFormData((prev) => ({ ...prev, title: val }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.slug) {
      setNotice({ type: "error", text: "Please enter publication title and slug." });
      return;
    }

    try {
      setSaving(true);
      const authors = formData.authorsString
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean);

      const payload: Publication = {
        id: formData.id || `publication-${formData.slug}`,
        slug: formData.slug || "",
        title: formData.title || "",
        authors: authors.length > 0 ? authors : ["Research Group"],
        venue: formData.venue || "",
        year: Number(formData.year) || new Date().getFullYear(),
        type: formData.type || "Journal article",
        abstract: formData.abstract || "",
        bibtex: formData.bibtex || "",
        url: formData.url || "#",
        order: Number(formData.order) || 1,
      };

      await upsertItem("publications", payload);
      setModalOpen(false);
      setNotice({
        type: "success",
        text: editingItem ? "Publication updated successfully!" : "Publication created successfully!",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to save publication to Firestore." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeItem("publications", id);
      setDeleteConfirmId(null);
      setNotice({ type: "success", text: "Publication removed." });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to delete publication." });
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.title?.toLowerCase().includes(search.toLowerCase()) ||
      item.venue?.toLowerCase().includes(search.toLowerCase()) ||
      item.abstract?.toLowerCase().includes(search.toLowerCase());
    const matchesType =
      filterType === "all" ||
      item.type?.toLowerCase() === filterType.toLowerCase();
    return matchesSearch && matchesType;
  });

  return (
    <AdminShell
      title="Publications"
      description="Manage scientific articles, conference papers, and abstracts."
      actions={
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleSyncOpenAlex}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            title="Fetch and synchronize all publications"
          >
            <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
            <span>{syncing ? "Syncing..." : "Sync All"}</span>
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-xs font-bold shadow-lg shadow-sm transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>New Publication</span>
          </button>
        </div>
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
            placeholder="Search papers, venues, keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="journal article">Journal article</option>
            <option value="conference paper">Conference paper</option>
            <option value="preprint">Preprint</option>
            <option value="book chapter">Book chapter</option>
          </select>
          <span className="text-xs text-slate-500 font-mono">
            {filteredItems.length} papers
          </span>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
          <Loader2 className="animate-spin text-slate-900" size={24} />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <BookOpen size={36} className="text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No publications found</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search ? "No publications match your filter criteria." : "Create your first publication record or seed data from Dashboard."}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus size={14} /> Add Publication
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
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-md bg-blue-950/80 border border-blue-800/60 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                    {item.type || "Journal"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-700">
                    {item.year}
                  </span>
                  <span className="text-xs text-slate-500 font-semibold italic">
                    {item.venue}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 group-hover:text-slate-900 transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">Authors:</span>{" "}
                  {Array.isArray(item.authors) ? item.authors.join(", ") : item.authors}
                </p>
                {item.abstract && (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {item.abstract}
                  </p>
                )}
              </div>

              <div className="mt-4 md:mt-0 flex items-center gap-2 shrink-0 self-end md:self-center">
                {item.url && item.url !== "#" && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    title="External Link"
                  >
                    <ExternalLink size={15} />
                  </a>
                )}
                <button
                  onClick={() => {
                    const authorLastName = (item.authors?.[0] || 'ganapathy').split(' ').pop()?.toLowerCase() || 'ganapathy';
                    const bib = item.bibtex || `@article{${authorLastName}${item.year},\n  title = {${item.title}},\n  author = {${(item.authors || []).join(' and ')}},\n  journal = {${item.venue}},\n  year = {${item.year}}\n}`;
                    navigator.clipboard.writeText(bib);
                    setNotice({ type: 'success', text: `Copied BibTeX citation for "${item.title.slice(0, 30)}..."` });
                  }}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  title="Copy BibTeX Citation"
                >
                  <Copy size={15} />
                </button>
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
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? "Edit Publication" : "Add Publication"}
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
                  placeholder="e.g. Assessing physiological signal quality in clinical settings"
                  value={formData.title}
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
                    placeholder="signal-quality-clinical-settings"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 font-mono placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Authors (comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="Research Group, Jane Doe, John Smith"
                    value={formData.authorsString}
                    onChange={(e) => setFormData({ ...formData, authorsString: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Venue / Journal
                  </label>
                  <input
                    type="text"
                    placeholder="Journal of Medical Informatics"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    min="1990"
                    max="2035"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Publication Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  >
                    <option value="Journal article">Journal article</option>
                    <option value="Conference paper">Conference paper</option>
                    <option value="Book chapter">Book chapter</option>
                    <option value="Preprint">Preprint</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    URL or DOI link
                  </label>
                  <input
                    type="text"
                    placeholder="https://doi.org/... or #"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Abstract / Summary
                </label>
                <textarea
                  rows={3}
                  placeholder="Abstract or key findings description..."
                  value={formData.abstract}
                  onChange={(e) => setFormData({ ...formData, abstract: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  BibTeX Citation
                </label>
                <textarea
                  rows={4}
                  placeholder="@article{...}"
                  value={formData.bibtex}
                  onChange={(e) => setFormData({ ...formData, bibtex: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs font-mono text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                />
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
                  <span>{editingItem ? "Save Changes" : "Save Publication"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
