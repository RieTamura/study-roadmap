import { App, Modal, Setting, TFile, normalizePath } from "obsidian";
import { Keys, StudyRoadmapSettings } from "./settings";
import { t } from "./i18n";
import { normalizeTag, safeFileName, ymd } from "./utils";

interface SampleText {
	stages: { title: string; goal: string; phaseName: string; memo: string }[];
	items: { stage: number; name: string; field: string; summary: string }[];
	question: { stem: string; choices: string[]; answer: string; note: string };
}

const SAMPLE_EN: SampleText = {
	stages: [
		{
			title: "Foundations",
			goal: "Explain the core ideas in your own words",
			phaseName: "Groundwork",
			memo: "No practice questions this stage. Just build the notes.",
		},
		{
			title: "Applying it",
			goal: "Recognise which idea a situation calls for",
			phaseName: "Practice",
			memo: "",
		},
	],
	items: [
		{
			stage: 1,
			name: "First concept",
			field: "Basics",
			summary: "One or two lines you could say out loud from memory.",
		},
		{
			stage: 1,
			name: "Second concept",
			field: "Basics",
			summary: "Keep it short. The detail belongs under What to remember.",
		},
		{
			stage: 2,
			name: "Worked example",
			field: "Applied",
			summary: "A note without questions falls back to self assessment.",
		},
	],
	question: {
		stem: "Where is the answer to this question stored?",
		choices: [
			"At the bottom of the note body",
			"In the frontmatter, under the answer property",
			"In the plugin settings",
			"Nowhere, it is graded manually",
		],
		answer: "B",
		note: "Keeping the key in frontmatter means the body can be read without spoilers.",
	},
};

const SAMPLE_JA: SampleText = {
	stages: [
		{
			title: "土台をつくる",
			goal: "基本の考え方を自分の言葉で説明できる",
			phaseName: "基礎",
			memo: "このステージは問題を解かなくてOK。ノートを作るだけ。",
		},
		{
			title: "使えるようにする",
			goal: "場面を見て、どの考え方を使うか判断できる",
			phaseName: "演習",
			memo: "",
		},
	],
	items: [
		{
			stage: 1,
			name: "最初の項目",
			field: "基礎",
			summary: "そらで言える1〜2行にする。",
		},
		{
			stage: 1,
			name: "2つめの項目",
			field: "基礎",
			summary: "詳細は「覚えること」に書く。ここは短く。",
		},
		{
			stage: 2,
			name: "問題のないノートの例",
			field: "応用",
			summary: "確認問題がないノートは、自己評価のボタンが出ます。",
		},
	],
	question: {
		stem: "この問題の正解はどこに保存されている？",
		choices: [
			"ノート本文の末尾",
			"フロントマターの解答プロパティ",
			"プラグインの設定",
			"どこにもない。手で採点する",
		],
		answer: "イ",
		note: "本文に正解を書かないので、答えが見えないまま読み返せます。",
	},
};

function sampleText(language: string): SampleText {
	return language === "ja" ? SAMPLE_JA : SAMPLE_EN;
}

function quoted(value: string): string {
	return `"${value.replace(/"/g, '\\"')}"`;
}

/** Creates a small but complete plan: two stage notes and three items. */
export async function generateSample(
	app: App,
	settings: StudyRoadmapSettings,
	keys: Keys,
	language: string,
): Promise<{ created: number; skipped: number }> {
	const sample = sampleText(language);
	const folder = normalizePath(settings.folder || "Study");
	const tag = normalizeTag(settings.tag).replace(/^#/, "");
	const k = keys;

	if (!app.vault.getAbstractFileByPath(folder)) {
		await app.vault.createFolder(folder).catch(() => undefined);
	}

	let created = 0;
	let skipped = 0;

	const write = async (name: string, body: string) => {
		const path = normalizePath(`${folder}/${safeFileName(name)}.md`);
		if (app.vault.getAbstractFileByPath(path)) {
			skipped += 1;
			return;
		}
		await app.vault.create(path, body);
		created += 1;
	};

	for (const [index, stage] of sample.stages.entries()) {
		const num = index + 1;
		const body = [
			"---",
			"tags:",
			`  - ${tag}`,
			`${k.kind}: stage`,
			`${k.stage}: ${num}`,
			`${k.phase}: ${num}`,
			`${k.phaseName}: ${quoted(stage.phaseName)}`,
			`${k.title}: ${quoted(stage.title)}`,
			`${k.goal}: ${quoted(stage.goal)}`,
			`${k.memo}: ${quoted(stage.memo)}`,
			"---",
			"",
		].join("\n");
		await write(`Stage ${num}`, body);
	}

	for (const [index, item] of sample.items.entries()) {
		const hasQuestion = index === 0;
		const front = [
			"---",
			"tags:",
			`  - ${tag}`,
			`${k.stage}: ${item.stage}`,
			`${k.order}: ${index + 1}`,
			`${k.field}: ${quoted(item.field)}`,
			`${k.done}: false`,
			`${k.level}: 0`,
			`${k.reviews}: 0`,
			`${k.next}: ${ymd()}`,
			hasQuestion
				? `${k.answers}:\n  - ${sample.question.answer}`
				: `${k.answers}: []`,
			`${k.tries}: 0`,
			`${k.correct}: 0`,
			"---",
			"",
		].join("\n");

		const body = [item.summary, ""];
		if (hasQuestion) {
			const letters =
				sample.question.answer.charCodeAt(0) > 127
					? ["ア", "イ", "ウ", "エ"]
					: ["A", "B", "C", "D"];
			body.push("### Q1", "", sample.question.stem, "");
			sample.question.choices.forEach((choice, i) => {
				body.push(`- ${letters[i]} ${choice}`);
			});
			body.push("", "> [!info]-", `> ${sample.question.note}`, "");
		}

		await write(item.name, front + body.join("\n"));
	}

	return { created, skipped };
}

/** Renames every property that starts with one prefix so it starts with another. */
export async function migratePrefix(
	app: App,
	notes: TFile[],
	from: string,
	to: string,
): Promise<number> {
	if (!from || !to || from === to) return 0;
	let changed = 0;

	for (const file of notes) {
		let touched = false;
		await app.fileManager.processFrontMatter(file, (fm) => {
			for (const key of Object.keys(fm)) {
				if (!key.startsWith(from)) continue;
				const renamed = `${to}${key.slice(from.length)}`;
				if (renamed in fm) continue;
				fm[renamed] = fm[key];
				delete fm[key];
				touched = true;
			}
		});
		if (touched) changed += 1;
	}

	return changed;
}

/** Asks for the prefix to migrate from, then confirms before editing notes. */
export class MigrateModal extends Modal {
	private from = "";

	constructor(
		app: App,
		private to: string,
		private tag: string,
		private onConfirm: (from: string) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(t("migrateTitle"));

		new Setting(this.contentEl)
			.setName(t("setPrefix"))
			.addText((text) =>
				text.setPlaceholder("sg_").onChange((value) => {
					this.from = value.trim();
				}),
			);

		const body = this.contentEl.createEl("p", {
			text: t("migrateBody", this.tag, "…", this.to),
		});
		body.addClass("sr-modal-note");

		new Setting(this.contentEl)
			.addButton((button) =>
				button.setButtonText(t("cancel")).onClick(() => this.close()),
			)
			.addButton((button) =>
				button
					.setButtonText(t("migrateConfirm"))
					.setWarning()
					.onClick(() => {
						if (!this.from || this.from === this.to) return;
						this.close();
						this.onConfirm(this.from);
					}),
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
