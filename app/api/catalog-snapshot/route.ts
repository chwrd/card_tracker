import { NextResponse } from "next/server";
import { getServerTransferDatabase, getTransferDatabaseKey } from "@/lib/server/transfer-database";
import { getWeeklyCatalogSnapshot } from "@/lib/server/weekly-sync";

export async function GET() {
  const snapshot = await getWeeklyCatalogSnapshot();
  if (!snapshot) {
    await getServerTransferDatabase();
    return NextResponse.json({
      fetchedAt: null,
      nextSyncAt: null,
      cards: [],
      bonuses: [],
      transferDbUpdatedAt: getTransferDatabaseKey(),
    });
  }

  return NextResponse.json(snapshot);
}

