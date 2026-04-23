import { NextRequest, NextResponse } from "next/server";

import { RERA_HEADERS } from "@/lib/rera";

const PROJECT_DETAILS_URL = "https://reraapp.rajasthan.gov.in/HomeWebsite/ProjectDtlsWebsite";
const VIEW_PROJECT_URL = "https://reraapp.rajasthan.gov.in/HomeWebsite/ViewProjectWebsite";
const PUBLIC_PROJECT_PAGE_URL = "https://rera.rajasthan.gov.in/ViewProject";
const PUBLIC_PROJECT_SUMMARY_URL = "https://rera.rajasthan.gov.in/ProjectDetail";
const PROJECT_DETAIL_CACHE_TTL_MS = 30 * 60 * 1000;

type CachedDetail = {
  data: Record<string, unknown>;
  expiresAt: number;
};

const projectDetailCache = new Map<string, CachedDetail>();

interface ProfessionalRecord {
  Name?: string;
  Email?: string;
  ContactNumber?: string;
  Address?: string;
  RegistrationNo?: string;
  COARegistrationNo?: string | null;
}

function normalizeProfessionalList(items: unknown) {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.map((item) => {
    const record = item as ProfessionalRecord;

    return {
      Name: record.Name || "",
      Email: record.Email || "",
      ContactNumber: record.ContactNumber || "",
      Address: record.Address || "",
      RegistrationNo: record.RegistrationNo || "",
      COARegistrationNo: record.COARegistrationNo || "",
    };
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const encryptedProjectId = body?.ProjectId;

    if (!encryptedProjectId) {
      return NextResponse.json({ error: "Missing ProjectId" }, { status: 400 });
    }

    const now = Date.now();
    const cached = projectDetailCache.get(String(encryptedProjectId));

    if (cached && cached.expiresAt > now) {
      return NextResponse.json({ ...cached.data, cached: true });
    }

    const projectDetailsRes = await fetch(
      `${PROJECT_DETAILS_URL}/${encodeURIComponent(String(encryptedProjectId))}`,
      {
        headers: RERA_HEADERS,
        cache: "no-store",
      }
    );

    if (!projectDetailsRes.ok) {
      throw new Error("Failed to fetch project details step 1");
    }

    const projectDetailsData = await projectDetailsRes.json();
    const viewProjectId = projectDetailsData?.data?.ProjectId;

    if (!viewProjectId) {
      throw new Error("Missing ViewProjectWebsite project id");
    }

    const viewProjectRes = await fetch(
      `${VIEW_PROJECT_URL}?id=${encodeURIComponent(String(viewProjectId))}&type=U`,
      {
        headers: RERA_HEADERS,
        cache: "no-store",
      }
    );

    if (!viewProjectRes.ok) {
      throw new Error("Failed to fetch project details step 2");
    }

    const viewProjectData = await viewProjectRes.json();
    const professionalDetails = viewProjectData?.ProjectProFessionAlDetail ?? {};
    const encodedViewProjectId = encodeURIComponent(String(viewProjectId));
    const responsePayload: Record<string, unknown> = {
      ArchitectList: normalizeProfessionalList(professionalDetails.Architect),
      EngineerList: normalizeProfessionalList(
        professionalDetails.NewEngineer ?? professionalDetails.Engineer
      ),
      CAList: normalizeProfessionalList(professionalDetails.CA),
      Summary: viewProjectData?.GetProjectBasic ?? null,
      detailSource: "ViewProjectWebsite",
      detailStatus: "complete",
      ViewProjectId: viewProjectId,
      OriginalDetailUrl: `${PUBLIC_PROJECT_PAGE_URL}?id=${encodedViewProjectId}&type=U`,
      OriginalSummaryUrl: `${PUBLIC_PROJECT_SUMMARY_URL}?id=${encodedViewProjectId}&type=U`,
    };

    projectDetailCache.set(String(encryptedProjectId), {
      data: responsePayload,
      expiresAt: now + PROJECT_DETAIL_CACHE_TTL_MS,
    });

    return NextResponse.json({ ...responsePayload, cached: false });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
