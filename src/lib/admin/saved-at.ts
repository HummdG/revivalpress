const savedAtFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  // Fixed rather than the browser's zone, so the server render and the
  // client agree, and every admin sees the same time for the same save.
  timeZone: "Europe/London",
});

/** "23 Dec 2026, 14:05", in UK time. */
export function formatSavedAt(at: Date) {
  return savedAtFormat.format(at);
}
