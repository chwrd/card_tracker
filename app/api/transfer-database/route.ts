import { NextResponse } from "next/server";
import { getServerTransferDatabase } from "@/lib/server/transfer-database";

export async function GET() {
  const database = await getServerTransferDatabase();
  return NextResponse.json(database);
}
