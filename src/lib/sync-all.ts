import { getCollectionItems, upsertItem } from "@/lib/firestore-service";
import { batchSavePublicationsToFirestore } from "@/lib/openalex-sync";
import type { NewsItem } from "@/types";

export const DEFAULT_LINKEDIN_COMPANY_URL =
  "https://www.linkedin.com/company/medical-informatics-and-digital-health-lab";
export const LINKEDIN_FEED_STORAGE_KEY = "medinfolab_linkedin_feed_url";
export const LAST_PUBS_SYNC_STORAGE_KEY = "medinfolab_last_pubs_sync_ts";
const AUTO_SYNC_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000; // Monthly (30 days)

export function shouldAutoSyncPublications(maxAgeMs = AUTO_SYNC_INTERVAL_MS): boolean {
  try {
    const raw = window.localStorage.getItem(LAST_PUBS_SYNC_STORAGE_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs) || lastTs <= 0) return true;
    return Date.now() - lastTs >= maxAgeMs;
  } catch {
    return false;
  }
}

export function markPublicationsSyncedNow(): void {
  try {
    window.localStorage.setItem(LAST_PUBS_SYNC_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage access errors
  }
}

export async function syncPublicationsFromOpenAlex(): Promise<{ count: number }> {
  const res = await fetch("/api/sync-publications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Publications sync responded with HTTP ${res.status}.`);
  }

  const result = await res.json();
  if (!result.success || !Array.isArray(result.publications)) {
    throw new Error(result.error || "Failed to retrieve publications from OpenAlex.");
  }

  const savedCount = await batchSavePublicationsToFirestore(result.publications);
  markPublicationsSyncedNow();
  return { count: savedCount };
}

export async function syncLinkedInNews(
  overrideUrl?: string,
  existingItems?: NewsItem[]
): Promise<{ count: number; source: string }> {
  let activeUrl = overrideUrl?.trim();
  if (overrideUrl === undefined) {
    try {
      activeUrl = window.localStorage.getItem(LINKEDIN_FEED_STORAGE_KEY)?.trim() || "";
    } catch {
      activeUrl = "";
    }
  } else {
    try {
      if (activeUrl) {
        window.localStorage.setItem(LINKEDIN_FEED_STORAGE_KEY, activeUrl);
      } else {
        window.localStorage.removeItem(LINKEDIN_FEED_STORAGE_KEY);
      }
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
    source?: string;
    items?: NewsItem[];
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch LinkedIn posts (HTTP ${res.status}).`);
  }

  const fetchedItems = data.items || [];
  if (fetchedItems.length === 0) {
    return { count: 0, source: data.source || "linkedin-direct" };
  }

  const currentNews = existingItems ?? (await getCollectionItems<NewsItem>("news"));
  const existingByActivity = new Map<string, NewsItem>();
  for (const existing of currentNews) {
    const match = existing.url?.match(/(?:urn:li:activity:|activity-)(\d{10,})/);
    if (match) existingByActivity.set(match[1], existing);
  }

  const mergedItems = fetchedItems.map((incoming) => {
    const match = incoming.url?.match(/(?:urn:li:activity:|activity-)(\d{10,})/);
    const existing = match ? existingByActivity.get(match[1]) : undefined;
    if (!existing) return incoming;
    return {
      ...incoming,
      id: existing.id,
      imageUrl: incoming.imageUrl || existing.imageUrl || "",
    };
  });

  await Promise.all(mergedItems.map((item) => upsertItem("news", item)));
  return {
    count: mergedItems.length,
    source: data.source || "linkedin-direct",
  };
}

export async function syncPublicationsAndNews(): Promise<{
  publicationsCount: number | null;
  newsCount: number | null;
  errors: string[];
}> {
  const [pubsResult, newsResult] = await Promise.allSettled([
    syncPublicationsFromOpenAlex(),
    syncLinkedInNews(),
  ]);

  const errors: string[] = [];
  let publicationsCount: number | null = null;
  let newsCount: number | null = null;

  if (pubsResult.status === "fulfilled") {
    publicationsCount = pubsResult.value.count;
  } else {
    errors.push(`Publications: ${pubsResult.reason?.message || "Sync failed"}`);
  }

  if (newsResult.status === "fulfilled") {
    newsCount = newsResult.value.count;
  } else {
    errors.push(`News: ${newsResult.reason?.message || "Sync failed"}`);
  }

  return { publicationsCount, newsCount, errors };
}
