import { NextResponse, after } from "next/server";
import { getServerTransferDatabase, getTransferDatabaseKey } from "@/lib/server/transfer-database";
import { getDailyCatalogSnapshotWithMeta } from "@/lib/server/daily-sync";

const SUCCESS_CACHE_CONTROL = "public, s-maxage=86400, stale-while-revalidate=3600";

export async function GET() {
  try {
    const { snapshot, isStale, refreshPromise } = await getDailyCatalogSnapshotWithMeta();
    if (isStale && refreshPromise) {
      after(async () => {
        await refreshPromise.catch((err) => {
          console.warn("[catalog-snapshot] Background refresh failed:", err);
        });
      });
    }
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
        "Cache-Control": !isStale && hasData ? SUCCESS_CACHE_CONTROL : "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to load catalog snapshot:", error);
    let transferDbKey: string | null = null;
    try {
      transferDbKey = getTransferDatabaseKey();
    } catch {
      // ignore
    }
    return NextResponse.json(
      {
        error: "Failed to load catalog snapshot",
        fetchedAt: null,
        nextSyncAt: null,
        cards: [],
        bonuses: [],
        transferDbUpdatedAt: transferDbKey,
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}

