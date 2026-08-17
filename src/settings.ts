export type RelatedMode = "history" | "last";
export type Language = "auto" | "en" | "ja";

export interface PracticeEntry {
	/** ISO date, e.g. "2026-08-17" */
	date: string;
	field: string;
	total: number;
	correct: number;
}

export interface StudyRoadmapSettings {
	/** Tag that marks notes belonging to the study plan. */
	tag: string;
	/** Prefix for every property this plugin reads and writes. */
	prefix: string;
	/** Folder used when generating sample notes. */
	folder: string;
	/** Path of the generated Bases file. */
	baseFile: string;

	startDate: string;
	targetDate: string;

	/** Days until the next review, per confidence level (1..3). */
	intervals: number[];
	/** How many due items to show at once. */
	reviewLimit: number;

	/** Property that records the day an item was studied. Empty disables it. */
	relatedProp: string;
	/** Pattern for the daily note link. YYYY, MM and DD are replaced. */
	dailyFormat: string;
	relatedMode: RelatedMode;

	/** Practice log, kept outside notes because it is not per-note data. */
	practice: PracticeEntry[];

	language: Language;
}

export const DEFAULT_SETTINGS: StudyRoadmapSettings = {
	tag: "#study",
	prefix: "sr_",
	folder: "Study",
	baseFile: "Study.base",

	startDate: "",
	targetDate: "",

	intervals: [1, 4, 14],
	reviewLimit: 3,

	relatedProp: "related",
	dailyFormat: "YYYY-MM-DD",
	relatedMode: "history",

	practice: [],

	language: "auto",
};

/** Property keys, derived from the configured prefix. */
export class Keys {
	constructor(private prefix: string) {}

	private k(name: string): string {
		return `${this.prefix}${name}`;
	}

	get kind(): string {
		return this.k("kind");
	}
	get stage(): string {
		return this.k("stage");
	}
	get order(): string {
		return this.k("order");
	}
	get field(): string {
		return this.k("field");
	}
	get done(): string {
		return this.k("done");
	}
	get level(): string {
		return this.k("level");
	}
	get next(): string {
		return this.k("next");
	}
	get last(): string {
		return this.k("last");
	}
	get reviews(): string {
		return this.k("reviews");
	}
	get answers(): string {
		return this.k("ans");
	}
	get tries(): string {
		return this.k("try");
	}
	get correct(): string {
		return this.k("ok");
	}
	get phase(): string {
		return this.k("phase");
	}
	get phaseName(): string {
		return this.k("phase_name");
	}
	get title(): string {
		return this.k("title");
	}
	get goal(): string {
		return this.k("goal");
	}
	get memo(): string {
		return this.k("memo");
	}

	/** Every key, used by the migration command. */
	all(): string[] {
		return [
			this.kind, this.stage, this.order, this.field, this.done,
			this.level, this.next, this.last, this.reviews, this.answers,
			this.tries, this.correct, this.phase, this.phaseName,
			this.title, this.goal, this.memo,
		];
	}
}
