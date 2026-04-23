import { NextRequest, NextResponse } from "next/server";

import { RERA_HEADERS } from "@/lib/rera";

const API_URL = "https://reraapi.rajasthan.gov.in/api/web/Home/GetProjects";
const PROJECT_CACHE_TTL_MS = 10 * 60 * 1000;

type CachedProjects = {
  data: unknown;
  expiresAt: number;
};

const projectSearchCache = new Map<string, CachedProjects>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cacheKey = JSON.stringify({
      DistrictId: body?.DistrictId || "",
      TeshilId: body?.TeshilId || "",
      ProjectType: body?.ProjectType || 0,
      ApplicationStatus: body?.ApplicationStatus || "0",
      Year: body?.Year || 0,
    });
    const now = Date.now();
    const cached = projectSearchCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
      return NextResponse.json({ data: cached.data, cached: true });
    }

    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        ...RERA_HEADERS,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Failed to fetch projects");
    const data = await res.json();
    const items = Array.isArray(data?.Data)
      ? data.Data
      : Array.isArray(data?.data)
        ? data.data
        : [];

    const projects = items.map((project: Record<string, unknown>) => ({
      ...project,
      ProjectId: String(project.EncryptedProjectId ?? project.ProjectId ?? project.Id ?? ""),
      ProjectName: String(project.ProjectName ?? "Unnamed Project"),
      PromoterName: String(project.PromoterName ?? ""),
      RegistrationNo: String(project.REGISTRATIONNO ?? project.RegistrationNo ?? ""),
      DistrictName: String(project.DistrictName ?? ""),
      EncryptedProjectId: String(project.EncryptedProjectId ?? ""),
      OriginalUrl: `https://rera.rajasthan.gov.in/ProjectDetail?id=${encodeURIComponent(
        String(project.EncryptedProjectId ?? project.ProjectId ?? project.Id ?? "")
      )}&type=U`,
    }));

    projectSearchCache.set(cacheKey, {
      data: projects,
      expiresAt: now + PROJECT_CACHE_TTL_MS,
    });

    return NextResponse.json({ data: projects, cached: false });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
