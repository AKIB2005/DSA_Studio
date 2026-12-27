/** Share links are secrets, so keep them out of URLs sent to analytics, such as `/login?next=`. */
export function redactShareToken<T extends { url: string }>(event: T): T {
  return { ...event, url: event.url.replace(/(\/|%2F)s(\/|%2F)[a-z0-9-]+/gi, "$1s$2redacted") };
}
