import { cacheLife } from "next/cache";
import { NextResponse } from "next/server";
import { getServerTransferDatabase } from "@/lib/server/transfer-database";

async function getCachedTransferDatabase() {
  "use cache";
  cacheLife("max");
  return getServerTransferDatabase();
}

export async function GET() {
  const database = await getCachedTransferDatabase();
  return NextResponse.json(database, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
