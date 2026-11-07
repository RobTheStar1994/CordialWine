export const UA = "CordialWine/1.0 (+https://github.com/RobTheStar1994/CordialWine)";

/** fetch qui ne lance jamais : null sur timeout, erreur réseau ou statut non-2xx. */
export async function fetchTexte(
  url: string,
  ms: number,
  options: RequestInit = {},
): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const rep = await fetch(url, {
      ...options,
      signal: ctrl.signal,
      headers: { "User-Agent": UA, ...(options.headers ?? {}) },
    });
    if (!rep.ok) return null;
    return await rep.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
