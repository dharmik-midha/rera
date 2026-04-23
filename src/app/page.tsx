"use client";

import { useEffect, useMemo, useState } from "react";

interface Option {
  ComponentId: string;
  ComponentName: string;
}

interface Project {
  ProjectId: string;
  ProjectName: string;
  PromoterName: string;
  RegistrationNo: string;
  DistrictName: string;
  OriginalUrl: string;
}

interface Professional {
  Name: string;
  Email?: string;
  ContactNumber?: string;
  Address?: string;
  RegistrationNo?: string;
  COARegistrationNo?: string;
}

interface ProjectSummary {
  Name?: string;
  ProjectCategory?: string;
  ProjectLocation?: string;
  DateofRegistration?: string;
  StatusOfProject?: string;
  DistrictName?: string;
  TahsilName?: string;
}

interface ProjectDetails {
  ArchitectList: Professional[];
  EngineerList: Professional[];
  CAList: Professional[];
  Summary?: ProjectSummary | null;
  detailStatus?: "complete" | "partial" | "unavailable";
  OriginalDetailUrl?: string;
  OriginalSummaryUrl?: string;
}

interface ApiError {
  error?: string;
}

function normalizeSearchText(value: string | undefined) {
  return (value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function hasActiveFilters(filters: { architect: string; engineer: string; ca: string }) {
  return Boolean(
    normalizeSearchText(filters.architect) ||
      normalizeSearchText(filters.engineer) ||
      normalizeSearchText(filters.ca)
  );
}

function ResultSkeleton() {
  return (
    <li className="overflow-hidden rounded-[28px] border border-[var(--border)] bg-white p-5 shadow-[0_18px_45px_rgba(73,45,18,0.07)]">
      <div className="h-6 w-2/3 animate-pulse rounded-full bg-[#efe6d8]" />
      <div className="mt-3 h-4 w-1/3 animate-pulse rounded-full bg-[#f5ecdf]" />
      <div className="mt-4 space-y-2">
        <div className="h-4 w-1/2 animate-pulse rounded-full bg-[#f5ecdf]" />
        <div className="h-4 w-2/5 animate-pulse rounded-full bg-[#f5ecdf]" />
        <div className="h-4 w-1/4 animate-pulse rounded-full bg-[#f5ecdf]" />
      </div>
    </li>
  );
}

export default function Home() {
  const [districts, setDistricts] = useState<Option[]>([]);
  const [tehsils, setTehsils] = useState<Option[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedTehsil, setSelectedTehsil] = useState("");
  const [loadingDistricts, setLoadingDistricts] = useState(true);
  const [loadingTehsils, setLoadingTehsils] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [architectName, setArchitectName] = useState("");
  const [engineerName, setEngineerName] = useState("");
  const [caName, setCaName] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [searched, setSearched] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [projectDetails, setProjectDetails] = useState<Record<string, ProjectDetails | null>>({});

  useEffect(() => {
    fetch("/api/districts")
      .then(async (res) => {
        const data = (await res.json()) as Option[] & ApiError;
        if (!res.ok) {
          throw new Error(data.error || "Failed to load districts");
        }
        setDistricts(Array.isArray(data) ? data : []);
      })
      .catch(() => setError("Failed to load districts"))
      .finally(() => setLoadingDistricts(false));
  }, []);

  useEffect(() => {
    if (!selectedDistrict) {
      return;
    }

    fetch(`/api/tehsils?districtId=${selectedDistrict}`)
      .then(async (res) => {
        const data = (await res.json()) as Option[] & ApiError;
        if (!res.ok) {
          throw new Error(data.error || "Failed to load tehsils");
        }
        setTehsils(Array.isArray(data) ? data : []);
      })
      .catch(() => setError("Failed to load tehsils"))
      .finally(() => setLoadingTehsils(false));
  }, [selectedDistrict]);

  const handleSearch = async () => {
    setLoadingProjects(true);
    setDetailsLoading(false);
    setError(null);
    setSearched(true);
    setProjects([]);
    setProjectDetails({});

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          DistrictId: selectedDistrict,
          TeshilId: selectedTehsil,
          ProjectName: null,
          PromoterName: null,
          RegistrationNo: null,
          ProjectType: 0,
          ApplicationStatus: "0",
          Year: 0,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch projects");
      }

      setProjects(Array.isArray(data?.data) ? data.data : []);
    } catch {
      setError("Failed to fetch projects");
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    if (!projects.length) {
      return;
    }

    let isCancelled = false;

    const fetchDetails = async () => {
      setDetailsLoading(true);
      const concurrency = 5;
      let idx = 0;
      const results: Record<string, ProjectDetails | null> = {};

      async function fetchBatch() {
        const batch = projects.slice(idx, idx + concurrency);
        await Promise.all(
          batch.map(async (project) => {
            try {
              const res = await fetch("/api/project-details", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ProjectId: project.ProjectId }),
              });
              const data = await res.json();
              results[project.ProjectId] = res.ok ? data : null;
            } catch {
              results[project.ProjectId] = null;
            }
          })
        );

        idx += concurrency;
        if (idx < projects.length) {
          await fetchBatch();
        }
      }

      await fetchBatch();

      if (!isCancelled) {
        setProjectDetails(results);
        setDetailsLoading(false);
      }
    };

    fetchDetails();

    return () => {
      isCancelled = true;
    };
  }, [projects]);

  const textFilters = useMemo(
    () => ({
      architect: architectName,
      engineer: engineerName,
      ca: caName,
    }),
    [architectName, caName, engineerName]
  );

  const filtersAreActive = hasActiveFilters(textFilters);

  const matchesProfessional = (detail: ProjectDetails | null | undefined) => {
    const architectQuery = normalizeSearchText(architectName);
    const engineerQuery = normalizeSearchText(engineerName);
    const caQuery = normalizeSearchText(caName);

    if (!architectQuery && !engineerQuery && !caQuery) {
      return true;
    }

    if (!detail) {
      return false;
    }

    const containsName = (people: Professional[], query: string) =>
      people.some((person) => normalizeSearchText(person.Name).includes(query));

    const architectMatches = !architectQuery || containsName(detail.ArchitectList, architectQuery);
    const engineerMatches = !engineerQuery || containsName(detail.EngineerList, engineerQuery);
    const caMatches = !caQuery || containsName(detail.CAList, caQuery);

    return architectMatches && engineerMatches && caMatches;
  };

  const visibleProjects = projects.filter((project) => {
    if (filtersAreActive && detailsLoading && !projectDetails[project.ProjectId]) {
      return true;
    }

    return matchesProfessional(projectDetails[project.ProjectId]);
  });

  const readyProjectCount = useMemo(
    () =>
      visibleProjects.filter((project) => {
        const detail = projectDetails[project.ProjectId];
        return detail?.detailStatus === "complete";
      }).length,
    [projectDetails, visibleProjects]
  );

  const districtLabel =
    districts.find((district) => district.ComponentId === selectedDistrict)?.ComponentName || "All districts";
  const tehsilLabel =
    tehsils.find((tehsil) => tehsil.ComponentId === selectedTehsil)?.ComponentName || "All tehsils";

  return (
    <div className="min-h-screen bg-[#f8f4ea] px-4 py-8 text-slate-800">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="overflow-hidden rounded-[30px] border border-[var(--border)] bg-white shadow-[0_24px_60px_rgba(73,45,18,0.08)]">
            <div className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#fff4dc_0%,#f8e6d3_100%)] px-6 py-6">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                Filter Menu
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                Explore Rajasthan RERA Projects
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Pick a district, refine by tehsil, and optionally search by architect, engineer,
                or CA.
              </p>
            </div>

            <div className="space-y-5 px-6 py-6">
              {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">District</label>
                <select
                  className="w-full rounded-2xl border border-[var(--border)] bg-[#fffdfa] px-4 py-3 text-slate-900 shadow-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  value={selectedDistrict}
                  onChange={(e) => {
                    const nextDistrict = e.target.value;
                    setLoadingTehsils(Boolean(nextDistrict));
                    setSelectedDistrict(nextDistrict);
                    setSelectedTehsil("");
                    setTehsils([]);
                  }}
                  disabled={loadingDistricts}
                >
                  <option value="">Select District</option>
                  {districts.map((district) => (
                    <option key={district.ComponentId} value={district.ComponentId}>
                      {district.ComponentName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Tehsil</label>
                <select
                  className="w-full rounded-2xl border border-[var(--border)] bg-[#fffdfa] px-4 py-3 text-slate-900 shadow-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  value={selectedTehsil}
                  onChange={(e) => setSelectedTehsil(e.target.value)}
                  disabled={!selectedDistrict || loadingTehsils}
                >
                  <option value="">Select Tehsil</option>
                  {tehsils.map((tehsil) => (
                    <option key={tehsil.ComponentId} value={tehsil.ComponentId}>
                      {tehsil.ComponentName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Architect</label>
                <input
                  className="w-full rounded-2xl border border-[var(--border)] bg-[#fffdfa] px-4 py-3 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  type="text"
                  placeholder="Optional"
                  value={architectName}
                  onChange={(e) => setArchitectName(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Engineer</label>
                <input
                  className="w-full rounded-2xl border border-[var(--border)] bg-[#fffdfa] px-4 py-3 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  type="text"
                  placeholder="Optional"
                  value={engineerName}
                  onChange={(e) => setEngineerName(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Chartered Accountant
                </label>
                <input
                  className="w-full rounded-2xl border border-[var(--border)] bg-[#fffdfa] px-4 py-3 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  type="text"
                  placeholder="Optional"
                  value={caName}
                  onChange={(e) => setCaName(e.target.value)}
                />
              </div>

              <button
                className="w-full rounded-2xl bg-[#8f4a1f] px-5 py-3 text-base font-bold text-white shadow-[0_12px_30px_rgba(159,92,44,0.25)] transition hover:bg-[#7a3f19] disabled:cursor-not-allowed disabled:bg-[#c8b7aa]"
                onClick={handleSearch}
                disabled={!selectedDistrict || loadingProjects}
              >
                {loadingProjects ? "Searching projects..." : "Search Projects"}
              </button>

              <div className="rounded-2xl bg-[#fcf6ec] p-4 text-sm text-slate-600">
                <p className="font-semibold text-slate-800">Speed boost</p>
                <p className="mt-1 leading-6">
                  Repeating the same district and tehsil search now uses cached results to return
                  much faster.
                </p>
              </div>
            </div>
          </div>
        </aside>

        <main className="space-y-6">
          <section className="rounded-[30px] border border-[var(--border)] bg-white p-6 shadow-[0_24px_60px_rgba(73,45,18,0.08)]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-semibold text-[var(--accent)]">
                  Today’s View
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  Modern project discovery, built for quick scanning
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                  Browse high-contrast cards with architect, engineer, and CA details directly on
                  each card, then open the official Rajasthan RERA pages in a new tab.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#fff7ea] px-4 py-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                    District
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">{districtLabel}</div>
                </div>
                <div className="rounded-2xl bg-[#fff7ea] px-4 py-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                    Tehsil
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">{tehsilLabel}</div>
                </div>
                <div className="rounded-2xl bg-[#fff7ea] px-4 py-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                    Loaded
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">
                    {readyProjectCount} detailed project{readyProjectCount === 1 ? "" : "s"}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[30px] border border-[var(--border)] bg-white p-6 shadow-[0_24px_60px_rgba(73,45,18,0.08)]">
            <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Project Results</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Search state:{" "}
                  {loadingProjects
                    ? "Fetching projects"
                    : detailsLoading
                      ? "Loading project details"
                      : searched
                        ? "Ready"
                        : "Waiting for filters"}
                </p>
              </div>

              <div className="rounded-2xl bg-[#f7efe4] px-4 py-2 text-sm font-semibold text-slate-700">
                Card view
              </div>
            </div>

            <div className="mt-6">
              {loadingProjects && (
                <ul className="grid gap-4 xl:grid-cols-2">
                  <ResultSkeleton />
                  <ResultSkeleton />
                  <ResultSkeleton />
                  <ResultSkeleton />
                </ul>
              )}

              {!loadingProjects && searched && visibleProjects.length === 0 && !detailsLoading && (
                <div className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-6 py-10 text-center text-slate-500">
                  No projects found for the current filters.
                </div>
              )}

              {detailsLoading && filtersAreActive && visibleProjects.length === 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[#fffaf4] px-6 py-10 text-center text-slate-500">
                  Matching professionals are being checked across project details...
                </div>
              )}

              {!loadingProjects && visibleProjects.length > 0 && (
                <ul className="grid gap-4 xl:grid-cols-2">
                  {visibleProjects.map((project) => {
                    const detail = projectDetails[project.ProjectId];
                    const summary = detail?.Summary;
                    const detailUrl = detail?.OriginalDetailUrl;
                    const summaryUrl = detail?.OriginalSummaryUrl;

                    return (
                      <li
                        key={project.ProjectId}
                        className="overflow-hidden rounded-[28px] border border-[var(--border)] bg-white shadow-[0_18px_45px_rgba(73,45,18,0.07)]"
                      >
                        <div className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#fff5df_0%,#fffdf7_100%)] px-5 py-5">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="text-lg font-bold text-slate-900">{project.ProjectName}</div>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                                  {project.DistrictName || "District unavailable"}
                                </span>
                                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                                  {summary?.ProjectCategory || "Category pending"}
                                </span>
                              </div>
                            </div>
                            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                              {detail?.detailStatus === "complete"
                                ? "ready"
                                : detailsLoading
                                  ? "loading"
                                  : "summary"}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-4 px-5 py-5">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl bg-[#faf5ec] p-3">
                              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                                Registration
                              </div>
                              <div className="mt-2 text-sm font-semibold text-slate-900">
                                {project.RegistrationNo || "Not available"}
                              </div>
                            </div>
                            <div className="rounded-2xl bg-[#faf5ec] p-3">
                              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                                Promoter
                              </div>
                              <div className="mt-2 text-sm font-semibold text-slate-900">
                                {project.PromoterName || "Not available"}
                              </div>
                            </div>
                          </div>

                          {summary?.ProjectLocation && (
                            <div className="rounded-2xl border border-[var(--border)] bg-[#fffdfa] p-4 text-sm leading-6 text-slate-700">
                              <span className="font-semibold text-slate-900">Location:</span>{" "}
                              {summary.ProjectLocation}
                            </div>
                          )}

                          {detail ? (
                            <div className="grid gap-3 md:grid-cols-3">
                              <div className="rounded-2xl bg-[#fff4ea] p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                                  Architect
                                </div>
                                <div className="mt-2 text-sm leading-6 text-slate-800">
                                  {detail.ArchitectList.length
                                    ? detail.ArchitectList.map((person) => person.Name).join(", ")
                                    : "Not available"}
                                </div>
                              </div>
                              <div className="rounded-2xl bg-[#fff4ea] p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                                  Engineer
                                </div>
                                <div className="mt-2 text-sm leading-6 text-slate-800">
                                  {detail.EngineerList.length
                                    ? detail.EngineerList.map((person) => person.Name).join(", ")
                                    : "Not available"}
                                </div>
                              </div>
                              <div className="rounded-2xl bg-[#fff4ea] p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                                  CA
                                </div>
                                <div className="mt-2 text-sm leading-6 text-slate-800">
                                  {detail.CAList.length
                                    ? detail.CAList.map((person) => person.Name).join(", ")
                                    : "Not available"}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-2xl bg-[#fffaf4] px-4 py-3 text-sm text-slate-600">
                              {detailsLoading
                                ? "Fetching professional details and public links for this project..."
                                : "Professional details are not available yet."}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-3">
                            {detailUrl ? (
                              <a
                                href={detailUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-2xl bg-[#8f4a1f] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#7a3f19]"
                              >
                                More info
                              </a>
                            ) : (
                              <span className="rounded-2xl bg-[#d8c7b8] px-4 py-3 text-sm font-semibold text-white">
                                Preparing more info...
                              </span>
                            )}
                            {summaryUrl ? (
                              <a
                                href={summaryUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-[#f9f3ea]"
                              >
                                Open summary
                              </a>
                            ) : (
                              <span className="rounded-2xl border border-[var(--border)] bg-[#f7f0e7] px-4 py-3 text-sm font-semibold text-slate-500">
                                Preparing summary...
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
