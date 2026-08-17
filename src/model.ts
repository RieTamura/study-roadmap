import { App, CachedMetadata, TFile, getAllTags } from "obsidian";
import { Keys, StudyRoadmapSettings } from "./settings";
import { Question, normalizeAnswer, parseQuestions } from "./quiz";
import {
	addDays,
	asNumber,
	formatDate,
	normalizeTag,
	parseYmd,
	ymd,
} from "./utils";

export interface Stage {
	num: number;
	phase: number;
	phaseName: string;
	title: string;
	goal: string;
	memo: string;
	note: TFile | null;
	items: TFile[];
}

export interface DueItem {
	file: TFile;
	next: string;
	level: number;
}

interface QuizCacheEntry {
	mtime: number;
	questions: Question[] | null;
}

/**
 * Everything the plugin knows is derived from notes. Nothing about the
 * subject being studied is hard coded here.
 */
export class StudyModel {
	private stagesCache: Stage[] | null = null;
	private quizCache: Record<string, QuizCacheEntry> = {};

	constructor(
		private app: App,
		private settings: StudyRoadmapSettings,
		public keys: Keys,
	) {}

	updateContext(settings: StudyRoadmapSettings, keys: Keys): void {
		this.settings = settings;
		this.keys = keys;
		this.invalidate();
	}

	invalidate(): void {
		this.stagesCache = null;
	}

	// ---------------------------------------------------------------- notes

	frontmatter(file: TFile): Record<string, unknown> {
		const cache: CachedMetadata | null = this.app.metadataCache.getFileCache(file);
		return (cache?.frontmatter as Record<string, unknown>) ?? {};
	}

	/** Every note carrying the configured tag, including nested tags. */
	taggedNotes(): TFile[] {
		const tag = normalizeTag(this.settings.tag).toLowerCase();
		if (!tag) return [];

		const result: TFile[] = [];
		for (const file of this.app.vault.getMarkdownFiles()) {
			const cache = this.app.metadataCache.getFileCache(file);
			if (!cache) continue;
			const tags = getAllTags(cache);
			if (!tags) continue;
			const hit = tags.some((raw) => {
				const value = raw.toLowerCase();
				return value === tag || value.startsWith(`${tag}/`);
			});
			if (hit) result.push(file);
		}
		return result;
	}

	// --------------------------------------------------------------- stages

	stages(): Stage[] {
		if (this.stagesCache) return this.stagesCache;

		const k = this.keys;
		const byNumber = new Map<number, Stage>();

		const stageOf = (num: number): Stage => {
			let stage = byNumber.get(num);
			if (!stage) {
				stage = {
					num,
					phase: 0,
					phaseName: "",
					title: "",
					goal: "",
					memo: "",
					note: null,
					items: [],
				};
				byNumber.set(num, stage);
			}
			return stage;
		};

		for (const file of this.taggedNotes()) {
			const fm = this.frontmatter(file);
			const num = fm[k.stage];
			if (typeof num !== "number") continue;

			const stage = stageOf(num);

			if (String(fm[k.kind] ?? "").toLowerCase() === "stage") {
				stage.note = file;
				stage.phase = asNumber(fm[k.phase]);
				stage.phaseName = String(fm[k.phaseName] ?? "");
				stage.title = String(fm[k.title] ?? "");
				stage.goal = String(fm[k.goal] ?? "");
				stage.memo = String(fm[k.memo] ?? "");
			} else {
				stage.items.push(file);
			}
		}

		const stages = Array.from(byNumber.values()).sort((a, b) => a.num - b.num);
		for (const stage of stages) {
			stage.items.sort((a, b) => {
				const oa = asNumber(this.frontmatter(a)[k.order], Number.MAX_SAFE_INTEGER);
				const ob = asNumber(this.frontmatter(b)[k.order], Number.MAX_SAFE_INTEGER);
				if (oa !== ob) return oa - ob;
				return a.basename.localeCompare(b.basename);
			});
		}

		this.stagesCache = stages;
		return stages;
	}

	/** All item notes across every stage. */
	items(): TFile[] {
		const result: TFile[] = [];
		for (const stage of this.stages()) {
			for (const file of stage.items) result.push(file);
		}
		return result;
	}

	fields(): string[] {
		const k = this.keys;
		const seen: string[] = [];
		for (const file of this.items()) {
			const field = this.frontmatter(file)[k.field];
			if (typeof field === "string" && field && !seen.includes(field)) {
				seen.push(field);
			}
		}
		return seen;
	}

	// ------------------------------------------------------------- progress

	isDone(file: TFile): boolean {
		return this.frontmatter(file)[this.keys.done] === true;
	}

	stageProgress(stage: Stage): { done: number; total: number } {
		const done = stage.items.filter((file) => this.isDone(file)).length;
		return { done, total: stage.items.length };
	}

	totalProgress(): { done: number; total: number } {
		let done = 0;
		let total = 0;
		for (const stage of this.stages()) {
			const progress = this.stageProgress(stage);
			done += progress.done;
			total += progress.total;
		}
		return { done, total };
	}

	currentStage(): number {
		const stages = this.stages();
		if (!stages.length) return 0;

		const start = parseYmd(this.settings.startDate);
		if (!start) return stages[0].num;

		const elapsed = Math.floor(
			(Date.now() - start.getTime()) / (7 * 86400000),
		);
		const index = Math.min(stages.length - 1, Math.max(0, elapsed));
		return stages[index].num;
	}

	daysLeft(): number | null {
		const target = parseYmd(this.settings.targetDate);
		if (!target) return null;
		return Math.round((target.getTime() - Date.now()) / 86400000);
	}

	// --------------------------------------------------------------- review

	dueItems(): DueItem[] {
		const k = this.keys;
		const today = ymd();
		const due: DueItem[] = [];

		for (const file of this.items()) {
			const fm = this.frontmatter(file);
			if (fm[k.done] !== true) continue;
			const raw = fm[k.next];
			const next = raw ? String(raw).slice(0, 10) : null;
			if (next && next > today) continue;
			due.push({ file, next: next ?? today, level: asNumber(fm[k.level]) });
		}

		due.sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : 0));
		return due;
	}

	intervalFor(level: number): number {
		const intervals = this.settings.intervals;
		if (!intervals.length) return 1;
		const index = Math.min(Math.max(level, 1), intervals.length) - 1;
		return intervals[index];
	}

	// ---------------------------------------------------------------- write

	async toggleDone(file: TFile): Promise<void> {
		const k = this.keys;
		await this.app.fileManager.processFrontMatter(file, (fm) => {
			const next = fm[k.done] !== true;
			fm[k.done] = next;
			if (next) {
				if (!fm[k.next]) fm[k.next] = ymd();
				if (typeof fm[k.level] !== "number") fm[k.level] = 0;
				this.stampRelated(fm);
			}
		});
		this.invalidate();
	}

	/** Self assessment, used for notes without questions. */
	async rate(file: TFile, level: number): Promise<void> {
		const k = this.keys;
		await this.app.fileManager.processFrontMatter(file, (fm) => {
			fm[k.level] = level;
			fm[k.reviews] = asNumber(fm[k.reviews]) + 1;
			fm[k.last] = ymd();
			fm[k.next] = addDays(this.intervalFor(level));
			this.stampRelated(fm);
		});
	}

	/** Grading result, used for notes with questions. */
	async recordAnswer(file: TFile, correct: boolean): Promise<void> {
		const k = this.keys;
		await this.app.fileManager.processFrontMatter(file, (fm) => {
			fm[k.tries] = asNumber(fm[k.tries]) + 1;
			fm[k.correct] = asNumber(fm[k.correct]) + (correct ? 1 : 0);
			fm[k.reviews] = asNumber(fm[k.reviews]) + 1;
			fm[k.last] = ymd();

			const level = correct
				? Math.min(this.settings.intervals.length, asNumber(fm[k.level]) + 1)
				: 1;
			fm[k.level] = level;
			fm[k.next] = addDays(this.intervalFor(level));
			this.stampRelated(fm);
		});
	}

	/** Adds a link to today's daily note. */
	private stampRelated(fm: Record<string, unknown>): void {
		const prop = this.settings.relatedProp;
		if (!prop) return;

		const link = `[[${formatDate(this.settings.dailyFormat)}]]`;
		const current = fm[prop];
		let list: string[] = Array.isArray(current)
			? current.map((entry) => String(entry))
			: current
				? [String(current)]
				: [];

		if (this.settings.relatedMode === "last") list = [];
		if (!list.includes(link)) list.push(link);
		fm[prop] = list;
	}

	// ----------------------------------------------------------- questions

	/**
	 * Returns null while the note is still being read. The caller is expected
	 * to re-render once onLoaded fires.
	 */
	questions(file: TFile, onLoaded: () => void): Question[] | null {
		const entry = this.quizCache[file.path];
		if (entry && entry.mtime === file.stat.mtime) return entry.questions;

		this.quizCache[file.path] = { mtime: file.stat.mtime, questions: null };
		this.app.vault.cachedRead(file).then((text) => {
			this.quizCache[file.path] = {
				mtime: file.stat.mtime,
				questions: parseQuestions(text),
			};
			onLoaded();
		});
		return null;
	}

	answerKey(file: TFile, index: number): string | null {
		const value = this.frontmatter(file)[this.keys.answers];
		if (!Array.isArray(value)) return null;
		return normalizeAnswer(value[index]);
	}

	/** Which question to show next, so repeated reviews rotate through them. */
	questionIndex(file: TFile, count: number): number {
		if (count <= 0) return 0;
		return asNumber(this.frontmatter(file)[this.keys.tries]) % count;
	}
}
