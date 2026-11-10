export function renderWindow(current: number, total: number, radius = 1): { from: number; to: number } {
  return { from: Math.max(0, current - radius), to: Math.min(total - 1, current + radius) };
}

export function pageIndexFrom(page: string | undefined, total: number): number {
  const wanted = Math.floor(Number(page));
  if (!Number.isFinite(wanted) || wanted < 1) {
    return 0;
  }
  return Math.min(wanted, Math.max(total, 1)) - 1;
}
