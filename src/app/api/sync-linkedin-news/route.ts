import crypto from "node:crypto";
import https from "node:https";
import { NextRequest, NextResponse } from "next/server";
import type { NewsItem } from "@/types";

export const dynamic = "force-dynamic";

const DEFAULT_LINKEDIN_URL =
  "https://www.linkedin.com/company/medical-informatics-and-digital-health-lab";

interface JsonFeedAttachment {
  url?: string;
  mime_type?: string;
}

interface JsonFeedItem {
  id?: string | number;
  guid?: string;
  url?: string;
  external_url?: string;
  link?: string;
  title?: string;
  summary?: string;
  description?: string;
  content_text?: string;
  content_html?: string;
  date_published?: string;
  date_modified?: string;
  pubDate?: string;
  isoDate?: string;
  published?: string;
  image?: string;
  banner_image?: string;
  thumbnail?: string;
  attachments?: JsonFeedAttachment[];
}

interface JsonFeedPayload {
  items?: JsonFeedItem[];
  data?: JsonFeedItem[];
}

interface SchemaSocialPosting {
  "@type"?: string;
  datePublished?: string;
  mainEntityOfPage?: string;
  url?: string;
  text?: string;
  headline?: string;
  image?: string | { url?: string };
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

function validateFeedUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid feed URL. Please paste a full https:// URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Feed URL must start with https://.");
  }

  if (isBlockedHostname(parsed.hostname)) {
    throw new Error("Feed URL host is not allowed.");
  }

  return parsed;
}

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(html: string, preserveNewlines = false): string {
  const decoded = decodeEntities(html);
  const withBreaks = preserveNewlines
    ? decoded.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n")
    : decoded.replace(/<br\s*\/?>/gi, " ").replace(/<\/p>/gi, " ");
  const stripped = withBreaks.replace(/<[^>]+>/g, preserveNewlines ? "" : " ");
  if (preserveNewlines) {
    return stripped
      .split(/\r?\n/)
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return stripped.replace(/\s+/g, " ").trim();
}

function extractFirstImgSrc(html?: string): string {
  if (!html) return "";
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? decodeEntities(match[1]).trim() : "";
}

function truncateAtWord(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim() + "...";
}

function normalizeDate(rawDate?: string): string {
  if (!rawDate) return new Date().toISOString().split("T")[0];
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().split("T")[0];
  }
  return parsed.toISOString().split("T")[0];
}

function extractLinkedInActivityId(url?: string): string {
  if (!url) return "";
  const match = url.match(/(?:urn:li:activity:|activity-)(\d{10,})/);
  return match ? match[1] : "";
}

function decodeLinkedInActivityDate(activityId: string): string | undefined {
  if (!/^\d{15,22}$/.test(activityId)) return undefined;
  try {
    const timestampMs = Number(BigInt(activityId) >> BigInt(22));
    const parsed = new Date(timestampMs);
    if (Number.isNaN(parsed.getTime()) || timestampMs < 1_200_000_000_000) {
      return undefined;
    }
    return parsed.toISOString();
  } catch {
    return undefined;
  }
}

function buildStableNewsItem(input: {
  rawId?: string;
  url?: string;
  title?: string;
  bodyText?: string;
  date?: string;
  imageUrl?: string;
}): NewsItem | null {
  const cleanBody = (input.bodyText || "").replace(/\s+/g, " ").trim();
  const rawTitle = (input.title || "").replace(/\s+/g, " ").trim();
  const title = rawTitle
    ? truncateAtWord(rawTitle, 110)
    : cleanBody
      ? truncateAtWord(cleanBody, 88)
      : "";

  if (!title && !cleanBody) return null;

  const summarySource = cleanBody || title;
  const summary = truncateAtWord(summarySource, 420);
  const date = normalizeDate(input.date);
  const url = (input.url || "").trim() || DEFAULT_LINKEDIN_URL;
  const activityId = extractLinkedInActivityId(url) || extractLinkedInActivityId(input.rawId);
  const stableKey =
    (activityId ? `urn:li:activity:${activityId}` : "") ||
    (input.rawId || "").trim() ||
    url ||
    `${title}-${date}`;
  const hash = crypto.createHash("sha1").update(stableKey).digest("hex").slice(0, 12);

  const slugBase = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);

  return {
    id: `linkedin-${hash}`,
    slug: `linkedin-${slugBase ? `${slugBase}-` : ""}${hash.slice(0, 6)}`,
    title,
    summary,
    date,
    category: "LinkedIn",
    url,
    imageUrl: (input.imageUrl || "").trim(),
    order: 1,
  };
}

function parseJsonFeed(payload: JsonFeedPayload): NewsItem[] {
  const rawItems = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.data)
      ? payload.data
      : [];

  const parsed: NewsItem[] = [];
  for (const item of rawItems) {
    const attachmentImage =
      item.attachments?.find((a) => a.mime_type?.startsWith("image/") && a.url)?.url || "";
    const imageUrl =
      item.image ||
      item.banner_image ||
      item.thumbnail ||
      attachmentImage ||
      extractFirstImgSrc(item.content_html || item.description);

    const bodyText =
      item.content_text?.trim() ||
      stripHtml(item.content_html || item.summary || item.description || "");

    const normalized = buildStableNewsItem({
      rawId: item.id !== undefined ? String(item.id) : item.guid || item.url || item.link,
      url: item.url || item.external_url || item.link,
      title: item.title ? stripHtml(item.title) : "",
      bodyText,
      date: item.date_published || item.date_modified || item.pubDate || item.isoDate || item.published,
      imageUrl,
    });

    if (normalized) parsed.push(normalized);
  }
  return parsed;
}

function extractXmlTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i");
  const match = block.match(regex);
  return match ? match[1].trim() : "";
}

function extractXmlAttr(block: string, regex: RegExp): string {
  const match = block.match(regex);
  return match ? decodeEntities(match[1]).trim() : "";
}

function parseXmlFeed(xml: string): NewsItem[] {
  const isAtom = /<entry[\s>]/i.test(xml) && !/<item[\s>]/i.test(xml);
  const blockRegex = isAtom
    ? /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi
    : /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;

  const parsed: NewsItem[] = [];
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleRaw = extractXmlTag(block, "title");
    const descRaw =
      extractXmlTag(block, "content:encoded") ||
      extractXmlTag(block, "description") ||
      extractXmlTag(block, "content") ||
      extractXmlTag(block, "summary");

    const guidRaw = extractXmlTag(block, "guid") || extractXmlTag(block, "id");
    const linkRaw = isAtom
      ? extractXmlAttr(block, /<link[^>]+href=["']([^"']+)["']/i) || extractXmlTag(block, "link")
      : extractXmlTag(block, "link");

    const dateRaw =
      extractXmlTag(block, "pubDate") ||
      extractXmlTag(block, "published") ||
      extractXmlTag(block, "updated") ||
      extractXmlTag(block, "dc:date");

    const mediaUrl =
      extractXmlAttr(block, /<enclosure[^>]+url=["']([^"']+)["']/i) ||
      extractXmlAttr(block, /<media:content[^>]+url=["']([^"']+)["']/i) ||
      extractXmlAttr(block, /<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
      extractFirstImgSrc(descRaw);

    const normalized = buildStableNewsItem({
      rawId: decodeEntities(guidRaw),
      url: decodeEntities(linkRaw),
      title: stripHtml(titleRaw),
      bodyText: stripHtml(descRaw),
      date: decodeEntities(dateRaw),
      imageUrl: mediaUrl,
    });

    if (normalized) parsed.push(normalized);
  }

  return parsed;
}

function extractFeedCardBlocks(html: string): string[] {
  const matches = Array.from(
    html.matchAll(/<article\b[^>]*\bmain-feed-activity-card\b[^>]*>/gi)
  );
  if (matches.length === 0) return [];

  const starts = matches.map((m) => {
    const idx = m.index ?? 0;
    const liPos = html.lastIndexOf("<li", idx);
    return liPos >= 0 && idx - liPos < 1500 ? liPos : idx;
  });

  const blocks: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = starts[i];
    let end: number;
    if (i + 1 < starts.length) {
      end = starts[i + 1];
    } else {
      const idx = matches[i].index ?? start;
      const nextSection = html.indexOf("<section", idx);
      end =
        nextSection > idx
          ? nextSection
          : Math.min(html.length, idx + 30000);
    }
    blocks.push(html.slice(start, end));
  }
  return blocks;
}

function extractFeedshareImageFromBlock(block: string): string {
  const urls = Array.from(
    block.matchAll(/https:\/\/media\.licdn\.com\/dms\/image\/[^"'\s<>)]+/gi)
  )
    .map((m) => decodeEntities(m[0]).trim())
    .filter((u) => /feedshare/i.test(u));

  if (urls.length === 0) return "";
  return urls.find((u) => /feedshare-image-high-res/i.test(u)) || urls[0];
}

function findFeedshareImageNearActivity(html: string, activityId: string): string {
  if (!activityId) return "";
  for (const card of extractFeedCardBlocks(html)) {
    if (card.includes(`urn:li:activity:${activityId}`)) {
      const img = extractFeedshareImageFromBlock(card);
      if (img) return img;
    }
  }
  const fallbackCards = html.split(/<li[\s>]/i);
  for (const card of fallbackCards) {
    if (card.includes(`urn:li:activity:${activityId}`)) {
      const img = extractFeedshareImageFromBlock(card);
      if (img) return img;
    }
  }
  return "";
}

async function fetchPostOgImage(postUrl: string): Promise<string> {
  try {
    const res = await fetchTextWithFallback(
      postUrl,
      "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      7000
    );
    if (res.status < 200 || res.status >= 300) return "";
    const ogMatch =
      res.text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      res.text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const candidate = ogMatch ? decodeEntities(ogMatch[1]).trim() : "";
    return /feedshare/i.test(candidate) ? candidate : "";
  } catch {
    return "";
  }
}

async function parseLinkedInCompanyHtml(html: string): Promise<NewsItem[]> {
  const ldMatches = Array.from(
    html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
  );

  const postings: SchemaSocialPosting[] = [];
  for (const m of ldMatches) {
    try {
      const json = JSON.parse(m[1].trim()) as {
        "@type"?: string;
        "@graph"?: SchemaSocialPosting[];
      } & SchemaSocialPosting;

      if (Array.isArray(json["@graph"])) {
        for (const entry of json["@graph"]) {
          if (entry["@type"] === "SocialMediaPosting") {
            postings.push(entry);
          }
        }
      } else if (json["@type"] === "SocialMediaPosting") {
        postings.push(json);
      }
    } catch {
      // Skip malformed JSON-LD block
    }
  }

  const parsed: NewsItem[] = [];
  const seenActivityIds = new Set<string>();

  for (const post of postings.slice(0, 25)) {
    const postUrl = (post.url || post.mainEntityOfPage || "").trim() || DEFAULT_LINKEDIN_URL;
    const activityId = extractLinkedInActivityId(postUrl);
    if (activityId) seenActivityIds.add(activityId);

    const text = (post.text || "").trim();
    const firstLine = text.split(/\r?\n/).find((l) => l.trim())?.trim() || post.headline || "";

    let imageUrl =
      typeof post.image === "string"
        ? post.image
        : post.image && typeof post.image === "object"
          ? post.image.url || ""
          : "";

    if (!imageUrl && activityId) {
      imageUrl = findFeedshareImageNearActivity(html, activityId);
    }

    if (!imageUrl && postUrl.includes("linkedin.com/posts/")) {
      imageUrl = await fetchPostOgImage(postUrl);
    }

    const normalized = buildStableNewsItem({
      rawId: activityId ? `urn:li:activity:${activityId}` : postUrl,
      url: postUrl,
      title: firstLine,
      bodyText: text,
      date: post.datePublished,
      imageUrl,
    });

    if (normalized) parsed.push(normalized);
  }

  // LinkedIn JSON-LD omits reposted posts, so also inspect top-level feed cards
  for (const block of extractFeedCardBlocks(html)) {
    if (parsed.length >= 25) break;

    const articleTagMatch = block.match(/<article\b[^>]*\bmain-feed-activity-card\b[^>]*>/i);
    if (!articleTagMatch) continue;
    const articleTag = articleTagMatch[0];

    const activityId =
      articleTag.match(/data-activity-urn=["']urn:li:activity:(\d+)["']/i)?.[1] || "";
    const featuredActivityId =
      articleTag.match(/data-featured-activity-urn=["']urn:li:activity:(\d+)["']/i)?.[1] || "";

    if (!activityId && !featuredActivityId) continue;
    if (
      (activityId && seenActivityIds.has(activityId)) ||
      (featuredActivityId && seenActivityIds.has(featuredActivityId))
    ) {
      continue;
    }

    if (activityId) seenActivityIds.add(activityId);
    if (featuredActivityId) seenActivityIds.add(featuredActivityId);

    const fullLinkMatch = block.match(
      /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*\bdata-id=["']main-feed-card__full-link["']|<a\b[^>]*\bdata-id=["']main-feed-card__full-link["'][^>]*\bhref=["']([^"']+)["']/i
    );
    const rawPostUrl = fullLinkMatch ? decodeEntities(fullLinkMatch[1] || fullLinkMatch[2] || "").trim() : "";
    const canonicalUrnId = featuredActivityId || activityId;
    const postUrl =
      rawPostUrl || `https://www.linkedin.com/feed/update/urn:li:activity:${canonicalUrnId}`;

    const outerCommMatch = block.match(
      /data-test-id=["']main-feed-activity-card__commentary["'][^>]*>([\s\S]*?)<\/p>/i
    );
    const reshareCommMatch = block.match(
      /feed-reshare-content[\s\S]*?attributed-text-segment-list__content[^>]*>([\s\S]*?)<\/p>/i
    );
    const rawCommentary = outerCommMatch?.[1] || reshareCommMatch?.[1] || "";
    const text = stripHtml(rawCommentary, true);
    const firstLine = text.split(/\r?\n/).find((l) => l.trim())?.trim() || "";

    let imageUrl = extractFeedshareImageFromBlock(block);
    if (!imageUrl && postUrl.includes("linkedin.com/posts/")) {
      imageUrl = await fetchPostOgImage(postUrl);
    }

    const normalized = buildStableNewsItem({
      rawId: `urn:li:activity:${canonicalUrnId}`,
      url: postUrl,
      title: firstLine,
      bodyText: text,
      date: decodeLinkedInActivityDate(activityId || featuredActivityId),
      imageUrl,
    });

    if (normalized) parsed.push(normalized);
  }

  return parsed;
}

function fetchViaHttpsIpv4(
  targetUrl: string,
  acceptHeader: string,
  timeoutMs: number,
  redirectsLeft = 3
): Promise<{ status: number; contentType: string; text: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      targetUrl,
      {
        family: 4,
        timeout: timeoutMs,
        headers: {
          Accept: acceptHeader,
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          res.resume();
          try {
            const nextUrl = validateFeedUrl(new URL(location, targetUrl).toString()).toString();
            resolve(fetchViaHttpsIpv4(nextUrl, acceptHeader, timeoutMs, redirectsLeft - 1));
          } catch (err) {
            reject(err);
          }
          return;
        }

        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status,
            contentType: String(res.headers["content-type"] || ""),
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
        res.on("error", reject);
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Upstream feed request timed out."));
    });
    req.on("error", reject);
  });
}

async function fetchTextWithFallback(
  url: string,
  acceptHeader: string,
  timeoutMs = 15000
): Promise<{ status: number; contentType: string; text: string }> {
  try {
    const upstream = await fetch(url, {
      method: "GET",
      headers: {
        Accept: acceptHeader,
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      status: upstream.status,
      contentType: upstream.headers.get("content-type") || "",
      text: await upstream.text(),
    };
  } catch {
    return await fetchViaHttpsIpv4(url, acceptHeader, timeoutMs);
  }
}

export async function GET() {
  return NextResponse.json({
    hasEnvFeedUrl: Boolean(process.env.LINKEDIN_FEED_URL?.trim()),
    defaultLinkedInUrl: DEFAULT_LINKEDIN_URL,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { feedUrl?: string };
    const rawFeedUrl =
      body.feedUrl?.trim() || process.env.LINKEDIN_FEED_URL?.trim() || DEFAULT_LINKEDIN_URL;

    const parsedUrl = validateFeedUrl(rawFeedUrl);
    const isLinkedInDirect =
      parsedUrl.hostname === "linkedin.com" || parsedUrl.hostname.endsWith(".linkedin.com");

    const acceptHeader = isLinkedInDirect
      ? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
      : "application/feed+json, application/json, application/rss+xml, application/xml, text/xml";

    const upstream = await fetchTextWithFallback(parsedUrl.toString(), acceptHeader, 15000);

    if (upstream.status === 999 || upstream.status === 429) {
      return NextResponse.json(
        {
          error: `LinkedIn temporarily rate-limited direct fetching (HTTP ${upstream.status}). Wait a minute and try again, or paste an RSS/JSON feed URL in Feed URL.`,
        },
        { status: 502 }
      );
    }

    if (upstream.status < 200 || upstream.status >= 300) {
      return NextResponse.json(
        {
          error: `Upstream returned HTTP ${upstream.status}. Check that your feed or LinkedIn URL is public and active.`,
        },
        { status: 502 }
      );
    }

    const contentType = upstream.contentType;
    const trimmed = upstream.text.trim();

    let items: NewsItem[] = [];
    if (isLinkedInDirect) {
      items = await parseLinkedInCompanyHtml(trimmed);
      if (items.length === 0 && (trimmed.includes("/uas/login") || trimmed.includes("authwall"))) {
        return NextResponse.json(
          {
            error:
              "LinkedIn returned an authentication wall for this request. Wait a moment and retry, or paste a public RSS/JSON feed URL in Feed URL.",
          },
          { status: 502 }
        );
      }
    } else if (contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const json = JSON.parse(trimmed) as JsonFeedPayload | JsonFeedItem[];
      items = Array.isArray(json) ? parseJsonFeed({ items: json }) : parseJsonFeed(json);
    } else if (trimmed.startsWith("<")) {
      items = parseXmlFeed(trimmed);
    } else {
      return NextResponse.json(
        { error: "Feed response was neither LinkedIn HTML, JSON Feed, nor RSS/Atom XML." },
        { status: 422 }
      );
    }

    items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const ordered = items.slice(0, 25).map((item, index) => ({
      ...item,
      order: index + 1,
    }));

    return NextResponse.json({
      count: ordered.length,
      source: isLinkedInDirect ? "linkedin-direct" : "feed",
      items: ordered,
    });
  } catch (err: unknown) {
    const baseMsg = err instanceof Error ? err.message : "Failed to sync LinkedIn feed.";
    const cause =
      err instanceof Error && "cause" in err && err.cause && typeof err.cause === "object"
        ? (err.cause as { code?: string; message?: string })
        : null;
    const detail = cause?.code || cause?.message;
    const message = detail ? `${baseMsg} (${detail})` : baseMsg;
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
