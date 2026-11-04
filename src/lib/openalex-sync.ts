import { doc, writeBatch } from "firebase/firestore";
import { db } from "./firebase";

export interface TransformedPublication {
  id: string;
  slug: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  type: string;
  abstract: string;
  bibtex: string;
  url: string;
  order: number;
  citations: number;
  publicationDate: string;
  source: string;
  updatedAt: string;
}

/**
 * Generates standard, valid BibTeX citation string
 */
export function generateBibTeX(params: {
  title: string;
  authors: string[];
  venue: string;
  year: number | string;
  type: string;
  url?: string;
  doi?: string;
  volume?: string | number;
  issue?: string | number;
}): string {
  const firstAuthor = params.authors[0] || "Ganapathy";
  const authorLastName = firstAuthor.split(" ").pop()?.replace(/[^\w]/g, "") || "Author";
  const firstWordTitle = params.title.split(" ")[0]?.replace(/[^\w]/g, "") || "Paper";
  const citeKey = `${authorLastName.toLowerCase()}${params.year}${firstWordTitle.toLowerCase()}`;

  const entryType =
    params.type.toLowerCase().includes("conference") || params.type.toLowerCase().includes("proceedings")
      ? "inproceedings"
      : params.type.toLowerCase().includes("book")
      ? "incollection"
      : "article";

  const authorsFormatted = params.authors.join(" and ");

  let bib = `@${entryType}{${citeKey},\n`;
  bib += `  title = {${params.title}},\n`;
  bib += `  author = {${authorsFormatted}},\n`;

  if (entryType === "article") {
    bib += `  journal = {${params.venue}},\n`;
  } else {
    bib += `  booktitle = {${params.venue}},\n`;
  }

  bib += `  year = {${params.year}}`;

  if (params.volume) bib += `,\n  volume = {${params.volume}}`;
  if (params.issue) bib += `,\n  number = {${params.issue}}`;

  if (params.doi) {
    const cleanDoi = params.doi.replace(/^https?:\/\/doi\.org\//i, "");
    bib += `,\n  doi = {${cleanDoi}}`;
  }

  if (params.url && params.url !== "#") {
    bib += `,\n  url = {${params.url}}`;
  }

  bib += `\n}`;
  return bib;
}

function cleanAbstract(raw: string): string {
  if (!raw) return "";
  let text = raw.trim();
  text = text.replace(/^(abstract\s*[:—–-]?\s*)/i, "");
  text = text.replace(/<[^>]+>/g, "");
  return text.trim();
}

function reconstructAbstract(invertedIndex?: Record<string, number[]> | null): string {
  if (!invertedIndex) return "";
  const wordEntries: [number, string][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      wordEntries.push([pos, word]);
    }
  }
  wordEntries.sort((a, b) => a[0] - b[0]);
  const text = wordEntries.map(([, word]) => word).join(" ");
  return cleanAbstract(text);
}

async function fetchFallbackAbstract(doi?: string | null): Promise<string> {
  if (!doi) return "";
  const cleanDoi = doi.replace(/^https?:\/\/doi\.org\//i, "").trim();
  if (!cleanDoi) return "";
  try {
    const res = await fetch(
      `https://api.semanticscholar.org/graph/v1/paper/${cleanDoi}?fields=abstract`,
      {
        headers: { "User-Agent": "MINDHLab/1.0" },
        cache: "no-store",
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.abstract === "string" && data.abstract.trim()) {
        return cleanAbstract(data.abstract);
      }
    }
  } catch {
    // ignore
  }
  return "";
}

function extractVenueInfo(work: any) {
  let source = work.primary_location?.source;
  if (!source && Array.isArray(work.locations)) {
    for (const loc of work.locations) {
      if (loc && loc.source) {
        source = loc.source;
        break;
      }
    }
  }
  source = source || {};

  const venueName = source.display_name || "Venue Not Listed";
  const venueUrl = source.homepage_url || "";
  const sourceType = (source.type || "").toLowerCase();
  const workType = (work.type || "").toLowerCase();

  let category = "Journal article";
  if (sourceType.includes("conference") || workType.includes("proceedings") || workType.includes("conference")) {
    category = "Conference paper";
  } else if (sourceType.includes("journal") || workType.includes("article")) {
    category = "Journal article";
  } else if (sourceType.includes("repository") || workType.includes("preprint")) {
    category = "Preprint";
  } else if (sourceType.includes("book") || workType.includes("book")) {
    category = "Book chapter";
  } else {
    category = workType.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()) || "Other";
  }

  const biblio = work.biblio || {};
  const vol = biblio.volume;
  const iss = biblio.issue;
  const extra = vol && iss ? ` (Vol. ${vol}, Issue ${iss})` : vol ? ` (Vol. ${vol})` : "";

  return {
    category,
    venueName: `${venueName}${extra}`,
    venueUrl,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/--+/g, "-")
    .slice(0, 100);
}

async function fetchWithRetry(url: string, headers: any, retries = 2): Promise<Response> {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { headers, cache: "no-store" });
      if (res.ok) return res;
      if (i === retries) return res;
    } catch (e) {
      if (i === retries) throw e;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return fetch(url, { headers, cache: "no-store" });
}

export async function fetchAndTransformOpenAlexWorks(options?: {
  apiKey?: string;
  authorId?: string;
}): Promise<TransformedPublication[]> {
  const apiKey =
    options?.apiKey ||
    process.env.OPENALEX_API_KEY ||
    "AGKd5OtbCz0HmRY5Ko3a7h";

  let authorId =
    options?.authorId ||
    process.env.OPENALEX_AUTHOR_ID ||
    "A5058599157";

  if (authorId.includes("/")) {
    authorId = authorId.split("/").pop() || authorId;
  }

  const headers = { "User-Agent": "MINDHLab/1.0" };
  const allWorks: any[] = [];
  let page = 1;

  while (true) {
    const url = new URL("https://api.openalex.org/works");
    url.searchParams.set("filter", `author.id:${authorId}`);
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", page.toString());
    url.searchParams.set("sort", "publication_date:desc");
    if (apiKey) {
      url.searchParams.set("api_key", apiKey);
    }

    const res = await fetchWithRetry(url.toString(), headers, 2);
    if (!res.ok) {
      throw new Error(`OpenAlex API responded with status ${res.status}: ${res.statusText}`);
    }

    const json = await res.json();
    const results = json.results || [];
    if (results.length === 0) break;

    allWorks.push(...results);
    const totalCount = json.meta?.count || 0;
    if (allWorks.length >= totalCount || page >= 50) break;

    page++;
    await new Promise((r) => setTimeout(r, 300));
  }

  allWorks.sort((a, b) => {
    const dateA = a.publication_date || "1900-01-01";
    const dateB = b.publication_date || "1900-01-01";
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return (b.title || "").localeCompare(a.title || "");
  });

  const transformed: TransformedPublication[] = allWorks.map((w, idx) => {
    const rawId = (w.id || "").split("/").pop() || `work-${idx}`;
    const docId = `openalex-${rawId}`;
    const title = w.title || "Untitled Paper";
    const year =
      w.publication_year ||
      (w.publication_date ? parseInt(w.publication_date.slice(0, 4)) : new Date().getFullYear());
    const { category, venueName } = extractVenueInfo(w);
    const abstract = reconstructAbstract(w.abstract_inverted_index);
    const biblio = w.biblio || {};

    const paperLink =
      w.doi ||
      w.primary_location?.landing_page_url ||
      w.open_access?.oa_url ||
      w.id ||
      "#";

    const authors: string[] = (w.authorships || [])
      .map((x: any) => x.author?.display_name)
      .filter(Boolean);

    const safeAuthors = authors.length > 0 ? authors : ["Nagarajan Ganapathy"];

    const bibtex = generateBibTeX({
      title,
      authors: safeAuthors,
      venue: venueName,
      year,
      type: category,
      url: paperLink,
      doi: w.doi,
      volume: biblio.volume,
      issue: biblio.issue,
    });

    return {
      id: docId,
      slug: slugify(title) || docId,
      title,
      authors: safeAuthors,
      venue: venueName,
      year,
      type: category,
      abstract: abstract || "",
      bibtex,
      url: paperLink,
      order: idx + 1,
      citations: w.cited_by_count || 0,
      publicationDate: w.publication_date || "",
      source: "openalex",
      updatedAt: new Date().toISOString(),
    };
  });

  const missingAbstracts = transformed.filter((t) => !t.abstract && t.url && t.url.includes("doi.org"));
  if (missingAbstracts.length > 0) {
    const chunks = [];
    for (let i = 0; i < missingAbstracts.length; i += 5) {
      chunks.push(missingAbstracts.slice(i, i + 5));
    }
    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(async (pub) => {
          try {
            const fallback = await fetchFallbackAbstract(pub.url);
            if (fallback) {
              pub.abstract = fallback;
            }
          } catch {
            // ignore
          }
        })
      );
    }
  }

  return transformed;
}

export async function batchSavePublicationsToFirestore(publications: TransformedPublication[]): Promise<number> {
  const chunkSize = 400;
  let saved = 0;

  for (let i = 0; i < publications.length; i += chunkSize) {
    const chunk = publications.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const pub of chunk) {
      const docRef = doc(db, "publications", pub.id);
      batch.set(docRef, pub, { merge: true });
    }
    await batch.commit();
    saved += chunk.length;
  }

  return saved;
}

export async function syncOpenAlexPublications(options?: {
  apiKey?: string;
  authorId?: string;
}) {
  const publications = await fetchAndTransformOpenAlexWorks(options);
  const synced = await batchSavePublicationsToFirestore(publications);
  return {
    success: true,
    total: publications.length,
    synced,
    message: `Successfully synchronized ${synced} publications from OpenAlex into Firestore.`,
  };
}
