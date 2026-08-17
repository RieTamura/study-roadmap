import { ItemView, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type StudyRoadmapPlugin from "./main";
import type { DueItem, Stage } from "./model";
import type { Question } from "./quiz";
import { t, tList } from "./i18n";
import { asNumber, ymd } from "./utils";

export const VIEW_TYPE_STUDY_ROADMAP = "study-roadmap-dashboard";

interface AnswerState {
	index: number;
	chosen: string;
	correct: boolean | null;
}

export class StudyRoadmapView extends ItemView {
	private selected: number | null = null;
	private answers: Record<string, AnswerState> = {};
	private editingDates = false;

	constructor(
		leaf: WorkspaceLeaf,
		private plugin: StudyRoadmapPlugin,
	) {
		super(leaf);
	}

	getViewType(): string {
		return VIEW_TYPE_STUDY_ROADMAP;
	}

	getDisplayText(): string {
		return t("viewTitle");
	}

	getIcon(): string {
		return "compass";
	}

	async onOpen(): Promise<void> {
		this.render();
	}

	render(): void {
		const container = this.contentEl;
		container.empty();
		container.addClass("sr-root");

		const wrap = container.createDiv({ cls: "sr-wrap" });
		const model = this.plugin.model;
		const stages = model.stages();

		if (this.selected === null || !stages.some((s) => s.num === this.selected)) {
			this.selected = model.currentStage() || (stages[0]?.num ?? null);
		}

		this.renderHeader(wrap);
		this.renderSetup(wrap, stages.length);
		if (!stages.length) return;

		this.renderRail(wrap, stages);
		this.renderReview(wrap);
		this.renderStage(wrap, stages);
		this.renderPractice(wrap);
	}

	// -------------------------------------------------------------- header

	private renderHeader(parent: HTMLElement): void {
		const model = this.plugin.model;
		const settings = this.plugin.settings;
		const head = parent.createDiv({ cls: "sr-head" });
		const remaining = model.daysLeft();
		const stages = model.stages();

		if (remaining === null) {
			head.createDiv({ cls: "sr-head-empty", text: t("noTargetDate") });
			const button = head.createEl("button", {
				cls: "sr-btn sr-btn-accent",
				text: t("setTargetDate"),
			});
			button.onclick = () => {
				this.editingDates = true;
				this.render();
			};
		} else {
			const count = head.createDiv({ cls: "sr-count" });
			count.createSpan({
				cls: "sr-count-num",
				text: String(Math.abs(remaining)),
			});
			count.createSpan({
				cls: "sr-count-unit",
				text: remaining >= 0 ? t("daysLeft") : t("daysPast"),
			});

			const parts = [settings.targetDate];
			if (stages.length) {
				parts.push(t("stageOf", model.currentStage(), stages.length));
			}
			head.createDiv({ cls: "sr-count-sub", text: parts.join(" · ") });

			const edit = head.createEl("button", {
				cls: "sr-link",
				text: t("changeDate"),
			});
			edit.onclick = () => {
				this.editingDates = !this.editingDates;
				this.render();
			};
		}

		if (this.editingDates) this.renderDateEditor(head);

		const progress = model.totalProgress();
		if (!progress.total) return;

		const percent = Math.round((progress.done / progress.total) * 100);
		const bar = parent.createDiv({ cls: "sr-total" });
		bar.createDiv({
			cls: "sr-total-label",
			text: t("itemsDone", progress.done, progress.total, percent),
		});
		const track = bar.createDiv({ cls: "sr-track" });
		const fill = track.createDiv({ cls: "sr-fill" });
		fill.style.setProperty("--sr-width", `${percent}%`);
	}

	private renderDateEditor(parent: HTMLElement): void {
		const box = parent.createDiv({ cls: "sr-dates" });

		const row = (label: string, key: "startDate" | "targetDate") => {
			const field = box.createDiv({ cls: "sr-field" });
			field.createSpan({ cls: "sr-field-label", text: label });
			const input = field.createEl("input", { type: "date" });
			input.value = this.plugin.settings[key];
			input.onchange = async () => {
				this.plugin.settings[key] = input.value;
				await this.plugin.saveSettings();
				this.render();
			};
		};

		row(t("startDate"), "startDate");
		row(t("targetDate"), "targetDate");
	}

	// --------------------------------------------------------------- setup

	private renderSetup(parent: HTMLElement, stageCount: number): void {
		const plugin = this.plugin;
		const baseExists = plugin.baseFileExists();
		if (stageCount && baseExists) return;

		const card = parent.createDiv({ cls: "sr-card sr-setup" });
		card.createDiv({ cls: "sr-eyebrow", text: t("setupHeading") });
		card.createDiv({
			cls: "sr-setup-text",
			text: stageCount
				? t("setupNoBase")
				: t("setupNoNotes", plugin.settings.tag),
		});

		const row = card.createDiv({ cls: "sr-form" });
		if (!stageCount) {
			const sample = row.createEl("button", {
				cls: "sr-btn sr-btn-accent",
				text: t("generateSample"),
			});
			sample.onclick = () => plugin.generateSample();
		}
		if (!baseExists) {
			const base = row.createEl("button", {
				cls: "sr-btn",
				text: t("generateBase"),
			});
			base.onclick = async () => {
				await plugin.generateBase();
				this.render();
			};
		}
	}

	// ---------------------------------------------------------------- rail

	private renderRail(parent: HTMLElement, stages: Stage[]): void {
		const model = this.plugin.model;
		const current = model.currentStage();
		const rail = parent.createDiv({ cls: "sr-rail" });

		for (const stage of stages) {
			const progress = model.stageProgress(stage);
			const cell = rail.createDiv({ cls: "sr-cell" });
			cell.dataset.phase = String(stage.phase % 4 || 4);
			if (stage.num === this.selected) cell.addClass("is-selected");
			if (stage.num === current) cell.addClass("is-current");
			if (progress.total && progress.done === progress.total) {
				cell.addClass("is-done");
			}

			cell.createDiv({ cls: "sr-cell-num", text: String(stage.num) });
			const mini = cell.createDiv({ cls: "sr-mini" });
			const fill = mini.createDiv({ cls: "sr-mini-fill" });
			const ratio = progress.total
				? (progress.done / progress.total) * 100
				: 0;
			fill.style.setProperty("--sr-width", `${ratio}%`);

			cell.onclick = () => {
				this.selected = stage.num;
				this.render();
			};
		}
	}

	// -------------------------------------------------------------- review

	private renderReview(parent: HTMLElement): void {
		const model = this.plugin.model;
		const due = model.dueItems();
		const card = parent.createDiv({ cls: "sr-card" });
		card.createDiv({ cls: "sr-eyebrow", text: t("reviewHeading") });

		if (!due.length) {
			card.createDiv({ cls: "sr-empty", text: t("reviewNone") });
			return;
		}

		card.createDiv({ cls: "sr-review-count", text: t("reviewCount", due.length) });

		const limit = Math.max(1, this.plugin.settings.reviewLimit);
		for (const item of due.slice(0, limit)) {
			const row = card.createDiv({ cls: "sr-review-item" });
			const title = row.createDiv({
				cls: "sr-review-title",
				text: item.file.basename,
			});
			title.onclick = () => this.openFile(item.file);

			const questions = model.questions(item.file, () => this.render());
			if (questions === null) {
				row.createDiv({ cls: "sr-more", text: t("loading") });
				continue;
			}

			if (questions.length) this.renderQuestion(row, item, questions);
			else this.renderRateButtons(row, item);
		}

		if (due.length > limit) {
			card.createDiv({ cls: "sr-more", text: t("reviewMore", due.length - limit) });
		}
	}

	private renderRateButtons(parent: HTMLElement, item: DueItem): void {
		const box = parent.createDiv({ cls: "sr-rate" });
		tList("levelLabels").forEach((label, index) => {
			const level = index + 1;
			const button = box.createEl("button", { cls: "sr-rate-btn", text: label });
			if (item.level === level) button.addClass("is-last");
			button.onclick = async () => {
				await this.plugin.model.rate(item.file, level);
				this.render();
			};
		});
	}

	private renderQuestion(
		parent: HTMLElement,
		item: DueItem,
		questions: Question[],
	): void {
		const model = this.plugin.model;
		const path = item.file.path;
		const state = this.answers[path];
		const index = state ? state.index : model.questionIndex(item.file, questions.length);
		const question = questions[index];
		const key = model.answerKey(item.file, index);

		const box = parent.createDiv({ cls: "sr-q" });
		if (question.stem) box.createDiv({ cls: "sr-q-stem", text: question.stem });

		for (const choice of question.choices) {
			const button = box.createEl("button", { cls: "sr-choice" });
			button.createSpan({ cls: "sr-choice-key", text: choice.key });
			button.createSpan({ cls: "sr-choice-text", text: choice.text });

			if (state) {
				if (key && choice.key === key) button.addClass("is-correct");
				else if (choice.key === state.chosen) button.addClass("is-wrong");
				button.disabled = true;
			} else {
				button.onclick = async () => {
					const correct = key ? choice.key === key : null;
					this.answers[path] = { index, chosen: choice.key, correct };
					if (correct !== null) {
						await model.recordAnswer(item.file, correct);
					}
					this.render();
				};
			}
		}

		if (!state) return;

		if (state.correct === null) {
			box.createDiv({
				cls: "sr-verdict",
				text: t("noAnswerKey", model.keys.answers),
			});
		} else {
			const verdict = box.createDiv({
				cls: `sr-verdict ${state.correct ? "is-ok" : "is-ng"}`,
			});
			verdict.setText(state.correct ? t("correct") : t("incorrect", key ?? "?"));
		}

		if (question.explanation) {
			box.createDiv({ cls: "sr-exp", text: question.explanation });
		}

		const close = box.createEl("button", { cls: "sr-btn", text: t("close") });
		close.onclick = () => {
			delete this.answers[path];
			this.render();
		};
	}

	// --------------------------------------------------------------- stage

	private renderStage(parent: HTMLElement, stages: Stage[]): void {
		const model = this.plugin.model;
		const stage = stages.find((s) => s.num === this.selected);
		if (!stage) return;

		const card = parent.createDiv({ cls: "sr-card sr-stage" });
		card.dataset.phase = String(stage.phase % 4 || 4);

		if (stage.phaseName) {
			card.createDiv({ cls: "sr-eyebrow", text: stage.phaseName });
		}
		const heading = stage.title
			? `${stage.num}. ${stage.title}`
			: t("stageFallback", stage.num);
		const title = card.createDiv({ cls: "sr-title", text: heading });
		if (stage.note) {
			title.addClass("is-link");
			title.onclick = () => this.openFile(stage.note as TFile);
		}
		if (stage.goal) {
			card.createDiv({ cls: "sr-goal", text: t("goalLabel", stage.goal) });
		}

		if (!stage.items.length) {
			card.createDiv({ cls: "sr-empty", text: t("noItems") });
			return;
		}

		const list = card.createDiv({ cls: "sr-list" });
		for (const file of stage.items) {
			const done = model.isDone(file);
			const row = list.createDiv({ cls: "sr-item" });
			if (done) row.addClass("is-checked");

			const box = row.createDiv({ cls: "sr-box" });
			if (done) setIcon(box, "check");
			box.onclick = async (event: MouseEvent) => {
				event.stopPropagation();
				await model.toggleDone(file);
				this.render();
			};

			const text = row.createDiv({ cls: "sr-item-text", text: file.basename });
			text.onclick = () => this.openFile(file);
		}

		if (stage.memo) card.createDiv({ cls: "sr-memo", text: stage.memo });
	}

	// ------------------------------------------------------------ practice

	private renderPractice(parent: HTMLElement): void {
		const plugin = this.plugin;
		const entries = plugin.settings.practice;
		const card = parent.createDiv({ cls: "sr-card" });
		card.createDiv({ cls: "sr-eyebrow", text: t("practiceHeading") });

		let total = 0;
		let correct = 0;
		const byField = new Map<string, { total: number; correct: number }>();
		for (const entry of entries) {
			total += entry.total;
			correct += entry.correct;
			const bucket = byField.get(entry.field) ?? { total: 0, correct: 0 };
			bucket.total += entry.total;
			bucket.correct += entry.correct;
			byField.set(entry.field, bucket);
		}

		const head = card.createDiv({ cls: "sr-practice-head" });
		head.createDiv({
			cls: "sr-practice-rate",
			text: total ? `${Math.round((correct / total) * 100)}%` : "—",
		});
		head.createDiv({
			cls: "sr-practice-meta",
			text: total ? t("practiceMeta", correct, total) : t("practiceEmpty"),
		});

		const form = card.createDiv({ cls: "sr-form" });
		const fields = plugin.model.fields();
		for (const field of byField.keys()) {
			if (!fields.includes(field)) fields.push(field);
		}

		const select = form.createEl("select", { cls: "sr-input" });
		if (!fields.length) fields.push(t("fieldPlaceholder"));
		for (const field of fields) {
			select.createEl("option", { text: field, value: field });
		}

		const totalInput = form.createEl("input", {
			cls: "sr-input sr-input-num",
			type: "number",
			placeholder: t("totalPlaceholder"),
		});
		const correctInput = form.createEl("input", {
			cls: "sr-input sr-input-num",
			type: "number",
			placeholder: t("correctPlaceholder"),
		});
		totalInput.inputMode = "numeric";
		correctInput.inputMode = "numeric";

		const add = form.createEl("button", {
			cls: "sr-btn sr-btn-accent",
			text: t("record"),
		});
		add.onclick = async () => {
			const asked = parseInt(totalInput.value, 10);
			const right = parseInt(correctInput.value, 10);
			if (!asked || isNaN(right) || right < 0 || right > asked) {
				new Notice(t("invalidEntry"));
				return;
			}
			plugin.settings.practice.push({
				date: ymd(),
				field: select.value,
				total: asked,
				correct: right,
			});
			await plugin.saveSettings();
			this.render();
		};

		if (byField.size) {
			const bars = card.createDiv({ cls: "sr-bars" });
			byField.forEach((value, field) => {
				const ratio = Math.round((value.correct / value.total) * 100);
				const row = bars.createDiv({ cls: "sr-bar-row" });
				row.createDiv({ cls: "sr-bar-name", text: field });
				const track = row.createDiv({ cls: "sr-track sr-track-sm" });
				const fill = track.createDiv({ cls: "sr-fill" });
				fill.style.setProperty("--sr-width", `${ratio}%`);
				if (ratio < 70) fill.addClass("is-weak");
				row.createDiv({ cls: "sr-bar-val", text: `${ratio}%` });
			});
		}

		const recent = entries.slice(-4).reverse();
		if (!recent.length) return;

		const log = card.createDiv({ cls: "sr-log" });
		for (const entry of recent) {
			const index = entries.lastIndexOf(entry);
			const row = log.createDiv({ cls: "sr-log-row" });
			row.createSpan({ cls: "sr-log-date", text: entry.date.slice(5) });
			row.createSpan({
				cls: "sr-log-text",
				text: `${entry.field} ${entry.correct}/${entry.total}`,
			});
			const remove = row.createEl("button", {
				cls: "sr-icon-btn",
				attr: { "aria-label": t("deleteEntry") },
			});
			setIcon(remove, "x");
			remove.onclick = async () => {
				entries.splice(index, 1);
				await plugin.saveSettings();
				this.render();
			};
		}
	}

	// --------------------------------------------------------------- utils

	private openFile(file: TFile): void {
		this.app.workspace.getLeaf(false).openFile(file);
	}
}

/** Kept for readability at the call sites above. */
export function levelOf(value: unknown): number {
	return asNumber(value);
}
