import { NextResponse } from "next/server";

import { RERA_HEADERS, normalizeOptions } from "@/lib/rera";

export async function GET() {
  try {
    const res = await fetch(
      "https://reraapi.rajasthan.gov.in/api/web/Common/GetComponentsNew?parentId=18&typeId=2",
      {
        headers: RERA_HEADERS,
        cache: "no-store",
      }
    );
    if (!res.ok) throw new Error("Failed to fetch districts");
    const data = await res.json();
    return NextResponse.json(normalizeOptions(data));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
