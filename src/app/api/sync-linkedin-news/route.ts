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

  // Block private IPv4 literals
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
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(html: string): string {
  const decoded = decodeEntities(html);
  return decoded
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
  const stableKey = (input.rawId || "").trim() || url || `${title}-${date}`;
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

export async function GET() {
  return NextResponse.json({
    hasEnvFeedUrl: Boolean(process.env.LINKEDIN_FEED_URL?.trim()),
  });
}

function fetchViaHttpsIpv4(
  targetUrl: string,
  redirectsLeft = 3
): Promise<{ status: number; contentType: string; text: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      targetUrl,
      {
        family: 4,
        timeout: 15000,
        headers: {
          Accept: "application/feed+json, application/json, application/rss+xml, application/xml, text/xml",
          "User-Agent": "MedInfoLab-Admin-Sync/1.0",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          res.resume();
          try {
            const nextUrl = validateFeedUrl(new URL(location, targetUrl).toString()).toString();
            resolve(fetchViaHttpsIpv4(nextUrl, redirectsLeft - 1));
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
      req.destroy(new Error("Upstream feed request timed out (15s)."));
    });
    req.on("error", reject);
  });
}

async function fetchFeedPayload(
  url: string
): Promise<{ status: number; contentType: string; text: string }> {
  try {
    const upstream = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/feed+json, application/json, application/rss+xml, application/xml, text/xml",
        "User-Agent": "MedInfoLab-Admin-Sync/1.0",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    return {
      status: upstream.status,
      contentType: upstream.headers.get("content-type") || "",
      text: await upstream.text(),
    };
  } catch {
    // Fallback to explicit IPv4 HTTPS socket when Node undici fetch hits IPv6/TLS reset
    return await fetchViaHttpsIpv4(url);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { feedUrl?: string };
    const rawFeedUrl = body.feedUrl?.trim() || process.env.LINKEDIN_FEED_URL?.trim() || "";

    if (!rawFeedUrl) {
      return NextResponse.json(
        {
          error:
            "No LinkedIn feed URL configured. Paste an RSS.app JSON or RSS feed URL first (or set LINKEDIN_FEED_URL in .env.local).",
        },
        { status: 400 }
      );
    }

    const parsedUrl = validateFeedUrl(rawFeedUrl);
    const upstream = await fetchFeedPayload(parsedUrl.toString());

    if (upstream.status < 200 || upstream.status >= 300) {
      return NextResponse.json(
        { error: `Upstream feed returned HTTP ${upstream.status}. Check that your feed URL is active and public.` },
        { status: 502 }
      );
    }

    const contentType = upstream.contentType;
    const trimmed = upstream.text.trim();

    let items: NewsItem[] = [];
    if (contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const json = JSON.parse(trimmed) as JsonFeedPayload | JsonFeedItem[];
      items = Array.isArray(json) ? parseJsonFeed({ items: json }) : parseJsonFeed(json);
    } else if (trimmed.startsWith("<")) {
      items = parseXmlFeed(trimmed);
    } else {
      return NextResponse.json(
        { error: "Feed response was neither JSON Feed nor RSS/Atom XML." },
        { status: 422 }
      );
    }

    // Sort newest first and assign display order starting from 1
    items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const ordered = items.slice(0, 25).map((item, index) => ({
      ...item,
      order: index + 1,
    }));

    return NextResponse.json({
      count: ordered.length,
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
