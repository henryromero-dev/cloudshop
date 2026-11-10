export function readNumber(event: Event, min: number, max: number): number | null {
  const element = event.target as HTMLInputElement;
  const parsed = Number(element.value);
  if (element.value.trim() === '' || Number.isNaN(parsed)) {
    return null;
  }
  return Math.min(max, Math.max(min, parsed));
}
