import { cacheLife } from "next/cache";
import { NextResponse } from "next/server";
import {
  buildServerTransferDatabase,
  getServerTransferDatabase,
} from "@/lib/server/transfer-database";

async function getCachedTransferDatabase() {
  "use cache";
  cacheLife("max");
  return getServerTransferDatabase();
}

export async function GET() {
  try {
    const database = await getCachedTransferDatabase();
    return NextResponse.json(database, {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (error) {
    console.error("Failed to load cached transfer database:", error);
    try {
      const fallbackDatabase = buildServerTransferDatabase();
      return NextResponse.json(fallbackDatabase, {
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (fallbackError) {
      console.error("Failed to build fallback transfer database:", fallbackError);
      return NextResponse.json(
        { error: "Failed to load transfer database" },
        {
          status: 500,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }
  }
}
