"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCollectionItems, upsertItem, removeItem } from "@/lib/firestore-service";
import { TeamMember } from "@/types";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Users,
  X,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function TeamAdminPage() {
  const [items, setItems] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TeamMember | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form
  const [formData, setFormData] = useState<Partial<TeamMember>>({
    id: "",
    name: "",
    role: "",
    summary: "",
    initials: "",
    order: 1,
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getCollectionItems<TeamMember>("team");
      setItems(res);
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load team members from Firestore." });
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
      id: "team-" + Date.now(),
      name: "",
      role: "",
      summary: "",
      initials: "",
      order: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: TeamMember) => {
    setEditingItem(item);
    setFormData({ ...item });
    setModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    const initials = val
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 3);

    if (!editingItem) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setFormData((prev) => ({
        ...prev,
        name: val,
        initials: initials || prev.initials || "TM",
        id: `team-${generatedSlug || Date.now()}`,
      }));
    } else {
      setFormData((prev) => ({ ...prev, name: val, initials: initials || prev.initials }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.role) {
      setNotice({ type: "error", text: "Please enter member name and role." });
      return;
    }

    try {
      setSaving(true);
      const payload: TeamMember = {
        id: formData.id || `team-${Date.now()}`,
        name: formData.name || "",
        role: formData.role || "",
        summary: formData.summary || "",
        initials: (formData.initials || "TM").toUpperCase(),
        order: Number(formData.order) || 1,
      };

      await upsertItem("team", payload);
      setModalOpen(false);
      setNotice({
        type: "success",
        text: editingItem ? "Team member updated." : "Team member added.",
      });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to save team member." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeItem("team", id);
      setDeleteConfirmId(null);
      setNotice({ type: "success", text: "Team member removed." });
      await loadData();
    } catch (err: unknown) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to delete team member." });
    }
  };

  const filteredItems = items.filter((item) =>
    item.name?.toLowerCase().includes(search.toLowerCase()) ||
    item.role?.toLowerCase().includes(search.toLowerCase()) ||
    item.summary?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminShell
      title="Team & Personnel"
      description="Manage laboratory researchers, scientists, and leadership."
      actions={
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-xs font-bold shadow-lg shadow-sm transition-all cursor-pointer"
        >
          <Plus size={16} />
          <span>New Team Member</span>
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
            placeholder="Search personnel by name or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
          />
        </div>
        <span className="text-xs text-slate-500 font-mono">
          {filteredItems.length} of {items.length} personnel
        </span>
      </div>

      {/* Items List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
          <Loader2 className="animate-spin text-slate-900" size={24} />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <Users size={36} className="text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No personnel registered</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search ? "No matches." : "Add a team member or seed data from the dashboard."}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus size={14} /> Add First Member
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item, index) => (
            <div
              key={item.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-slate-300 hover:bg-white"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 font-bold text-sm tracking-wider shadow-sm border border-slate-200">
                    {item.initials || "TM"}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-slate-900 transition-colors">
                      {item.name}
                    </h3>
                    <p className="text-xs font-medium text-blue-600">
                      {item.role}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-500 leading-relaxed">
                  {item.summary}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
                <span className="text-[10px] text-slate-500 font-mono">
                  Order #{item.order || index + 1}
                </span>
                <div className="flex items-center gap-2">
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
                    Remove &quot;{item.name}&quot;?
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
                {editingItem ? "Edit Team Member" : "New Team Member"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Alex Morgan"
                    value={formData.name || ""}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Initials
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    placeholder="AM"
                    value={formData.initials || ""}
                    onChange={(e) => setFormData({ ...formData, initials: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 font-mono uppercase focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                    Role / Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Principal investigator"
                    value={formData.role || ""}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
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
                  Bio / Responsibilities Summary
                </label>
                <textarea
                  rows={3}
                  placeholder="Summary of research focus and laboratory responsibilities..."
                  value={formData.summary || ""}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-900 placeholder-slate-500 focus:border-slate-400 focus:ring-4 focus:ring-slate-100 focus:outline-none"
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
                  <span>{editingItem ? "Save Changes" : "Save Team Member"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
