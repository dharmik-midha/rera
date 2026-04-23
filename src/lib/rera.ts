export const RERA_API_KEY = process.env.RERA_API_KEY || "MySuperSecretApiKey_123";

export const RERA_HEADERS: HeadersInit = {
  "X-API-KEY": RERA_API_KEY,
  "User-Agent": "Mozilla/5.0",
  Referer: "https://rera.rajasthan.gov.in/",
  Accept: "application/json, text/plain, */*",
};

export interface ReraOption {
  ComponentId: string;
  ComponentName: string;
}

interface RawOption {
  ComponentId?: number | string;
  ComponentName?: string;
  Text?: string;
  Value?: string | number;
}

export function normalizeOptions(payload: unknown): ReraOption[] {
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { Data?: unknown[] })?.Data)
      ? (payload as { Data: unknown[] }).Data
      : [];

  return items
    .map((item) => {
      const option = item as RawOption;
      const id = option.ComponentId ?? option.Value;
      const name = option.ComponentName ?? option.Text;

      if (id === undefined || !name) {
        return null;
      }

      return {
        ComponentId: String(id),
        ComponentName: name,
      };
    })
    .filter((item): item is ReraOption => item !== null);
}
