import { NextRequest, NextResponse } from "next/server";
import { fetchAndTransformOpenAlexWorks } from "@/lib/openalex-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const apiKey = body.apiKey || process.env.OPENALEX_API_KEY;
    const authorId = body.authorId || process.env.OPENALEX_AUTHOR_ID;

    // Server-side fetch from OpenAlex (hides API key, avoids browser CORS/User-Agent restrictions)
    const publications = await fetchAndTransformOpenAlexWorks({ apiKey, authorId });

    return NextResponse.json({
      success: true,
      count: publications.length,
      publications,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("OpenAlex Server Fetch Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to fetch publications from OpenAlex.",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
