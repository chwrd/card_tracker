import { NextResponse } from "next/server";
import { getWeeklyCatalogSnapshot } from "@/lib/server/weekly-sync";

export async function GET() {
  const snapshot = await getWeeklyCatalogSnapshot();
  if (!snapshot) {
    return NextResponse.json({
      fetchedAt: null,
      nextSyncAt: null,
      cards: [],
      bonuses: [],
    });
  }

  return NextResponse.json(snapshot);
}

