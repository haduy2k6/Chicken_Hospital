
export function warmUpBackend(): void {
  if (typeof window === "undefined") return;
  void fetch("/api/health", { method: "GET", keepalive: true }).catch(() => {});
}
