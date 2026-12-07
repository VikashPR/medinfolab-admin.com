"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getItemById, upsertItem } from "@/lib/firestore-service";
import { storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import {
  DEFAULT_FACULTY_PROFILE,
  type FacultyEntryItem,
  type FacultyProfileRecord,
} from "@/lib/default-faculty";
import {
  Save,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  Check,
  AlertCircle,
  X,
  ExternalLink,
} from "lucide-react";

type EntrySectionKey =
  | "appointmentsEducation"
  | "research"
  | "honours"
  | "professionalActivities";

function reindex<T extends { order: number }>(items: T[]): T[] {
  return items.map((item, idx) => ({ ...item, order: idx }));
}

export default function FacultyProfileAdminPage() {
  const [profile, setProfile] = useState<FacultyProfileRecord>(DEFAULT_FACULTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existsInDb, setExistsInDb] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const docData = await getItemById<FacultyProfileRecord>("team", "faculty-profile");
      if (docData) {
        setExistsInDb(true);
        setProfile({
          ...DEFAULT_FACULTY_PROFILE,
          ...docData,
          photo: {
            ...DEFAULT_FACULTY_PROFILE.photo,
            ...(docData.photo || {}),
          },
          appointmentsEducation: Array.isArray(docData.appointmentsEducation)
            ? [...docData.appointmentsEducation].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_FACULTY_PROFILE.appointmentsEducation,
          research: Array.isArray(docData.research)
            ? [...docData.research].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_FACULTY_PROFILE.research,
          honours: Array.isArray(docData.honours)
            ? [...docData.honours].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_FACULTY_PROFILE.honours,
          professionalActivities: Array.isArray(docData.professionalActivities)
            ? [...docData.professionalActivities].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_FACULTY_PROFILE.professionalActivities,
          academicLinks: Array.isArray(docData.academicLinks)
            ? [...docData.academicLinks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_FACULTY_PROFILE.academicLinks,
        });
      } else {
        setExistsInDb(false);
        setProfile(DEFAULT_FACULTY_PROFILE);
      }
    } catch (err) {
      console.error(err);
      setNotice({ type: "error", text: "Failed to load faculty profile from Firestore." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handlePortraitUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadMsg("Uploading portrait (0%)...");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storageRef = ref(storage, `faculty/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file);

    task.on(
      "state_changed",
      (snapshot) => {
        const pct = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        setUploadMsg(`Uploading portrait (${pct}%)...`);
      },
      (err) => {
        console.error(err);
        setUploadMsg(err.message || "Portrait upload failed.");
        setUploading(false);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          setProfile((prev) => ({
            ...prev,
            photo: { ...prev.photo, url },
          }));
          setUploadMsg("Portrait uploaded! Click Save Faculty Profile to apply.");
        } catch (err: unknown) {
          setUploadMsg(err instanceof Error ? err.message : "Failed to read uploaded URL.");
        } finally {
          setUploading(false);
        }
      }
    );
  };

  const handleSave = async () => {
    if (!profile.name.trim() || !profile.role.trim()) {
      setNotice({ type: "error", text: "Name and Role are required." });
      return;
    }
    try {
      setSaving(true);
      setNotice(null);
      const payload: FacultyProfileRecord = {
        ...profile,
        id: "faculty-profile",
        recordType: "faculty-profile",
        isPublic: false,
        published: false,
        appointmentsEducation: reindex(profile.appointmentsEducation),
        research: reindex(profile.research),
        honours: reindex(profile.honours),
        professionalActivities: reindex(profile.professionalActivities),
        academicLinks: reindex(profile.academicLinks),
      };
      await upsertItem("team", payload);
      setExistsInDb(true);
      setNotice({
        type: "success",
        text: "Faculty profile saved to Firestore. Changes are live on the Home page.",
      });
    } catch (err: unknown) {
      console.error(err);
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save faculty profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  const addEntry = (section: EntrySectionKey, prefix: string) => {
    setProfile((prev) => {
      const next: FacultyEntryItem = {
        id: `${prefix}-${Date.now()}`,
        title: "",
        ...(section === "research" ? {} : { description: "" }),
        order: prev[section].length,
      };
      return {
        ...prev,
        [section]: [...prev[section], next],
      };
    });
  };

  const updateEntry = (
    section: EntrySectionKey,
    idx: number,
    field: "title" | "description",
    value: string
  ) => {
    setProfile((prev) => {
      const list = [...prev[section]];
      list[idx] = { ...list[idx], [field]: value };
      return { ...prev, [section]: list };
    });
  };

  const removeEntry = (section: EntrySectionKey, idx: number) => {
    setProfile((prev) => ({
      ...prev,
      [section]: reindex(prev[section].filter((_, i) => i !== idx)),
    }));
  };

  const moveEntry = (section: EntrySectionKey, idx: number, dir: -1 | 1) => {
    setProfile((prev) => {
      const target = idx + dir;
      const list = [...prev[section]];
      if (target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      return { ...prev, [section]: reindex(list) };
    });
  };

  const renderEntrySection = (
    section: EntrySectionKey,
    heading: string,
    prefix: string,
    titlePlaceholder: string,
    descPlaceholder?: string
  ) => {
    const entries = profile[section];
    const hasDescription = section !== "research";

    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{heading}</h2>
            <p className="text-xs text-slate-500">{entries.length} items</p>
          </div>
          <button
            type="button"
            onClick={() => addEntry(section, prefix)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Item</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {entries.map((entry, idx) => (
            <div
              key={entry.id}
              className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="flex-1 grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={entry.title}
                  onChange={(e) => updateEntry(section, idx, "title", e.target.value)}
                  placeholder={titlePlaceholder}
                  className={`rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none ${
                    hasDescription ? "" : "sm:col-span-2"
                  }`}
                />
                {hasDescription && (
                  <input
                    type="text"
                    value={entry.description || ""}
                    onChange={(e) => updateEntry(section, idx, "description", e.target.value)}
                    placeholder={descPlaceholder || "Details / Institution / Year"}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-slate-400 focus:outline-none"
                  />
                )}
              </div>
              <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => moveEntry(section, idx, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => moveEntry(section, idx, 1)}
                  disabled={idx === entries.length - 1}
                  title="Move down"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => removeEntry(section, idx)}
                  title="Remove item"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <AdminShell
      title="Faculty Profile (Home Page)"
      description="Edit the Principal Investigator bio, portrait, appointments, research interests, awards, and professional activities displayed on the Home page."
      actions={
        <div className="flex items-center gap-2.5">
          <a
            href="http://localhost:3000/#about"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2.5 text-xs font-semibold shadow-sm"
          >
            <ExternalLink size={14} />
            <span>Preview on Home</span>
          </a>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || uploading || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            <span>{saving ? "Saving..." : "Save Faculty Profile"}</span>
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

      {!loading && !existsInDb && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Pre-loaded from static defaults. Make any changes you want and click{" "}
          <strong>Save Faculty Profile</strong> to save this section to Firestore.
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
          <Loader2 className="animate-spin text-slate-900" size={24} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Basic Profile & Portrait */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Basic Profile &amp; Portrait
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Title / Role *
                </label>
                <input
                  type="text"
                  value={profile.role}
                  onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={profile.department}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                  Institution
                </label>
                <input
                  type="text"
                  value={profile.institution}
                  onChange={(e) => setProfile({ ...profile, institution: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                Biography / Summary
              </label>
              <textarea
                rows={4}
                value={profile.about}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                Portrait Image (Upload or URL)
              </label>
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <input
                  type="text"
                  value={profile.photo?.url || ""}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      photo: { ...profile.photo, url: e.target.value },
                    })
                  }
                  placeholder="/media/nagarajan-ganapathy-portrait.jpg or https://..."
                  className="flex-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
                <label
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer ${
                    uploading ? "opacity-60 pointer-events-none" : ""
                  }`}
                >
                  {uploading && <Loader2 size={12} className="animate-spin" />}
                  <span>{uploading ? "Uploading..." : "Upload Portrait"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={handlePortraitUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              {uploadMsg && <p className="mt-1.5 text-[11px] text-slate-600">{uploadMsg}</p>}
            </div>
          </section>

          {/* Academic Links */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Academic Links</h2>
                <p className="text-xs text-slate-500">Leave URL empty to hide a link icon.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {profile.academicLinks.map((link, idx) => (
                <div
                  key={link.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                >
                  <label className="block text-[11px] font-bold text-slate-700">
                    {link.label} ({link.id})
                  </label>
                  <input
                    type="text"
                    value={link.url || ""}
                    onChange={(e) => {
                      const next = [...profile.academicLinks];
                      next[idx] = { ...next[idx], url: e.target.value || null };
                      setProfile({ ...profile, academicLinks: next });
                    }}
                    placeholder="https://... or mailto:..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </section>

          {renderEntrySection(
            "appointmentsEducation",
            "Appointments & Education",
            "appointment",
            "Role / Degree (e.g. Associate Professor)",
            "Institution & dates (e.g. IIT Hyderabad · 2022–Present)"
          )}

          {renderEntrySection(
            "research",
            "Research Interests",
            "research",
            "Research topic tag (e.g. Affective Computing)"
          )}

          {renderEntrySection(
            "honours",
            "Awards & Fellowships",
            "honour",
            "Award / Fellowship title",
            "Organization & year"
          )}

          {renderEntrySection(
            "professionalActivities",
            "Professional Activities",
            "activity",
            "Role (e.g. Associate Editor / Reviewer / Member)",
            "Journal or society name"
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              <span>{saving ? "Saving..." : "Save Faculty Profile"}</span>
            </button>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
