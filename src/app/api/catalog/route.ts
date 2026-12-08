import { NextResponse } from "next/server";
import { getPublicCatalog } from "@/lib/catalog";

export async function GET() {
  try {
    const catalog = await getPublicCatalog();
    return NextResponse.json(catalog);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load catalog" },
      { status: 500 }
    );
  }
}
