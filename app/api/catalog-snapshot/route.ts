import { NextResponse } from "next/server";
import { getServerTransferDatabase, getTransferDatabaseKey } from "@/lib/server/transfer-database";
import { getWeeklyCatalogSnapshot, DAILY_INTERVAL_MS } from "@/lib/server/weekly-sync";

const MAX_CDN_CACHE_SECONDS = 24 * 60 * 60; // 24 hours
const DAILY_STALE_SECONDS = Math.floor(DAILY_INTERVAL_MS / 1000); // 86400 seconds

function buildSnapshotCacheControl(nextSyncAt?: string | null): string {
  if (!nextSyncAt) return "no-store";
  const nextMs = Date.parse(nextSyncAt);
  if (Number.isNaN(nextMs)) {
    return `public, max-age=60, s-maxage=${MAX_CDN_CACHE_SECONDS}, stale-while-revalidate=${DAILY_STALE_SECONDS}`;
  }
  const remainingSeconds = Math.floor((nextMs - Date.now()) / 1000);
  const sMaxAge = Math.max(60, Math.min(MAX_CDN_CACHE_SECONDS, remainingSeconds));
  return `public, max-age=60, s-maxage=${sMaxAge}, stale-while-revalidate=${DAILY_STALE_SECONDS}`;
}

export async function GET() {
  const snapshot = await getWeeklyCatalogSnapshot();
  if (!snapshot) {
    await getServerTransferDatabase();
    return NextResponse.json(
      {
        fetchedAt: null,
        nextSyncAt: null,
        cards: [],
        bonuses: [],
        transferDbUpdatedAt: getTransferDatabaseKey(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const hasData = snapshot.cards.length > 0 || snapshot.bonuses.length > 0;
  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": hasData
        ? buildSnapshotCacheControl(snapshot.nextSyncAt)
        : "no-store",
    },
  });
}

