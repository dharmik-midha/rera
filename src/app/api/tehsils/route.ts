import { NextRequest, NextResponse } from "next/server";

import { RERA_HEADERS, normalizeOptions } from "@/lib/rera";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const districtId = searchParams.get("districtId");
  if (!districtId) {
    return NextResponse.json({ error: "Missing districtId" }, { status: 400 });
  }
  try {
    const res = await fetch(
      `https://reraapi.rajasthan.gov.in/api/web/Common/GetComponents?parentId=${districtId}&typeId=3`,
      {
        headers: RERA_HEADERS,
        cache: "no-store",
      }
    );
    if (!res.ok) throw new Error("Failed to fetch tehsils");
    const data = await res.json();
    return NextResponse.json(normalizeOptions(data));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
