export type AuthLinkSource = string | { nextUrl: { origin: string } };

function cleanBase(value?: string | null): string | null {
  if (!value?.trim()) return null;
  return value.trim().replace(/\/+$/, "") || null;
}

function sourceBase(source?: AuthLinkSource): string | null {
  if (typeof source === "string") return cleanBase(source);
  if (source && typeof source === "object") return cleanBase(source.nextUrl?.origin);
  return null;
}

function normalizedBase(source?: AuthLinkSource): string {
  const publicBase = cleanBase(process.env.NEXT_PUBLIC_APP_URL) ?? cleanBase(process.env.NEXTAUTH_URL);

  // Production must use a configured public origin; a proxy's internal origin is unsafe in emails.
  if (process.env.NODE_ENV === "production") {
    if (publicBase) return publicBase;
    throw new Error("Set NEXT_PUBLIC_APP_URL or NEXTAUTH_URL to the public app URL before sending auth emails.");
  }

  return sourceBase(source) ?? publicBase ?? "http://localhost:3000";
}

/** Builds absolute auth links that work with local, proxied and production deployments. */
export function buildAuthLink(
  source: AuthLinkSource | undefined,
  pathname: string,
  params: Record<string, string> = {},
): string {
  const url = new URL(normalizedBase(source));
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  url.pathname = `${url.pathname.replace(/\/+$/, "")}${path}` || "/";

  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}
