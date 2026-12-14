const dateFormat = new Intl.DateTimeFormat('uk', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatAttemptDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** `mm:ss` of a duration in milliseconds, rounded up to the second (a timer never shows 0 early). */
export function formatTimer(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
