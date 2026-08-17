/** Local-time ISO date, e.g. "2026-08-17". */
export function ymd(date: Date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

export function parseYmd(value: unknown): Date | null {
	if (!value) return null;
	const parts = String(value).slice(0, 10).split("-").map(Number);
	if (parts.length !== 3 || parts.some(isNaN)) return null;
	return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function daysBetween(from: Date, to: Date): number {
	return Math.round((to.getTime() - from.getTime()) / 86400000);
}

export function addDays(days: number, from: Date = new Date()): string {
	const d = new Date(from.getTime());
	d.setDate(d.getDate() + days);
	return ymd(d);
}

/** Replaces YYYY, MM and DD. Anything else is kept, including slashes. */
export function formatDate(pattern: string, date: Date = new Date()): string {
	return (pattern || "YYYY-MM-DD")
		.replace(/YYYY/g, String(date.getFullYear()))
		.replace(/MM/g, String(date.getMonth() + 1).padStart(2, "0"))
		.replace(/DD/g, String(date.getDate()).padStart(2, "0"));
}

/** Strips characters that cannot appear in a file name. */
export function safeFileName(name: string): string {
	return name.replace(/[\\/:*?"<>|#^[\]]/g, "-").trim();
}

export function asNumber(value: unknown, fallback = 0): number {
	return typeof value === "number" && !isNaN(value) ? value : fallback;
}

export function normalizeTag(tag: string): string {
	const t = tag.trim();
	if (!t) return "";
	return t.startsWith("#") ? t : `#${t}`;
}
