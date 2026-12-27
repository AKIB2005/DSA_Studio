/**
 * Share links are secrets, so keep them out of URLs sent to analytics, such as `/login?next=`.
 * A return destination is kept only when it is a plain path, so no encoding can hide a token.
 */
export function redactShareToken<T extends { url: string }>(event: T): T | null {
  try {
    const url = new URL(event.url);
    if (/\/s\//i.test(decodeURIComponent(url.pathname))) url.pathname = "/s/redacted";
    const plainPath = /^(?!.*\/s\/)\/[\w/-]*$/i;
    if (url.searchParams.getAll("next").some((next) => !plainPath.test(next)))
      url.searchParams.set("next", "/redacted");
    return { ...event, url: url.href };
  } catch {
    // A URL that cannot be parsed cannot be checked, so drop the event.
    return null;
  }
}
