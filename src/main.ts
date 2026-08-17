import {
	App,
	Notice,
	Plugin,
	PluginSettingTab,
	Setting,
	TFile,
	debounce,
	normalizePath,
} from "obsidian";
import {
	DEFAULT_SETTINGS,
	Keys,
	StudyRoadmapSettings,
	RelatedMode,
	Language,
} from "./settings";
import { StudyModel } from "./model";
import { StudyRoadmapView, VIEW_TYPE_STUDY_ROADMAP } from "./view";
import { buildBaseFile } from "./base";
import { MigrateModal, generateSample, migratePrefix } from "./samples";
import { setLanguage, t } from "./i18n";
import { normalizeTag } from "./utils";

export default class StudyRoadmapPlugin extends Plugin {
	settings: StudyRoadmapSettings = { ...DEFAULT_SETTINGS };
	keys: Keys = new Keys(DEFAULT_SETTINGS.prefix);
	model!: StudyModel;

	private refreshViews = debounce(() => this.redraw(), 200, true);

	async onload(): Promise<void> {
		await this.loadSettings();
		this.model = new StudyModel(this.app, this.settings, this.keys);

		this.registerView(
			VIEW_TYPE_STUDY_ROADMAP,
			(leaf) => new StudyRoadmapView(leaf, this),
		);

		this.addRibbonIcon("compass", t("openView"), () => this.activateView());

		this.addCommand({
			id: "open-dashboard",
			name: t("openView"),
			callback: () => this.activateView(),
		});
		this.addCommand({
			id: "generate-sample",
			name: t("cmdGenerateSample"),
			callback: () => this.generateSample(),
		});
		this.addCommand({
			id: "generate-base",
			name: t("cmdGenerateBase"),
			callback: () => this.generateBase(),
		});
		this.addCommand({
			id: "migrate-prefix",
			name: t("cmdMigrate"),
			callback: () => this.promptMigrate(),
		});

		this.addSettingTab(new StudyRoadmapSettingTab(this.app, this));

		// Notes are the source of truth, so any metadata change can matter.
		this.registerEvent(
			this.app.metadataCache.on("changed", () => {
				this.model.invalidate();
				this.refreshViews();
			}),
		);
		this.registerEvent(
			this.app.vault.on("rename", () => {
				this.model.invalidate();
				this.refreshViews();
			}),
		);
		this.registerEvent(
			this.app.vault.on("delete", () => {
				this.model.invalidate();
				this.refreshViews();
			}),
		);
	}

	// ------------------------------------------------------------ settings

	async loadSettings(): Promise<void> {
		const stored = (await this.loadData()) as Partial<StudyRoadmapSettings> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored ?? {});
		this.applySettings();
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.applySettings();
		this.model.updateContext(this.settings, this.keys);
		this.redraw();
	}

	private applySettings(): void {
		this.keys = new Keys(this.settings.prefix || DEFAULT_SETTINGS.prefix);
		setLanguage(this.settings.language);
	}

	// ---------------------------------------------------------------- view

	async activateView(): Promise<void> {
		const { workspace } = this.app;
		const existing = workspace.getLeavesOfType(VIEW_TYPE_STUDY_ROADMAP);

		if (existing.length) {
			workspace.revealLeaf(existing[0]);
			return;
		}

		const leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
		await leaf.setViewState({ type: VIEW_TYPE_STUDY_ROADMAP, active: true });
		workspace.revealLeaf(leaf);
	}

	redraw(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_STUDY_ROADMAP)) {
			const view = leaf.view;
			if (view instanceof StudyRoadmapView) view.render();
		}
	}

	// ------------------------------------------------------------ commands

	baseFileExists(): boolean {
		const path = normalizePath(this.settings.baseFile || "Study.base");
		return this.app.vault.getAbstractFileByPath(path) instanceof TFile;
	}

	async generateBase(): Promise<void> {
		const path = normalizePath(this.settings.baseFile || "Study.base");
		const body = buildBaseFile(this.settings, this.keys);

		const folder = path.substring(0, path.lastIndexOf("/"));
		if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
			await this.app.vault.createFolder(folder).catch(() => undefined);
		}

		const existing = this.app.vault.getAbstractFileByPath(path);
		if (existing instanceof TFile) await this.app.vault.modify(existing, body);
		else await this.app.vault.create(path, body);

		new Notice(t("baseCreated", path));
		this.redraw();
	}

	async generateSample(): Promise<void> {
		const language = this.settings.language === "auto"
			? (t("viewTitle") === "Study Roadmap" ? "en" : "ja")
			: this.settings.language;

		const result = await generateSample(
			this.app,
			this.settings,
			this.keys,
			language,
		);
		new Notice(t("sampleCreated", result.created, result.skipped));
		this.model.invalidate();
		this.redraw();
	}

	private promptMigrate(): void {
		new MigrateModal(
			this.app,
			this.settings.prefix,
			normalizeTag(this.settings.tag),
			async (from: string) => {
				const notes = this.model.taggedNotes();
				const changed = await migratePrefix(
					this.app,
					notes,
					from,
					this.settings.prefix,
				);
				new Notice(changed ? t("migrateDone", changed) : t("migrateNothing"));
				this.model.invalidate();
				this.redraw();
			},
		).open();
	}
}

class StudyRoadmapSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: StudyRoadmapPlugin,
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		const settings = this.plugin.settings;

		new Setting(containerEl)
			.setName(t("setTag"))
			.setDesc(t("setTagDesc"))
			.addText((text) =>
				text.setValue(settings.tag).onChange(async (value) => {
					settings.tag = normalizeTag(value) || DEFAULT_SETTINGS.tag;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName(t("setPrefix"))
			.setDesc(t("setPrefixDesc"))
			.addText((text) =>
				text.setValue(settings.prefix).onChange(async (value) => {
					settings.prefix = value.trim() || DEFAULT_SETTINGS.prefix;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName(t("setFolder"))
			.addText((text) =>
				text.setValue(settings.folder).onChange(async (value) => {
					settings.folder = value.trim() || DEFAULT_SETTINGS.folder;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName(t("setBaseFile"))
			.addText((text) =>
				text.setValue(settings.baseFile).onChange(async (value) => {
					settings.baseFile = value.trim() || DEFAULT_SETTINGS.baseFile;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName(t("setIntervals"))
			.setDesc(t("setIntervalsDesc"))
			.addText((text) =>
				text
					.setValue(settings.intervals.join(", "))
					.onChange(async (value) => {
						const parsed = value
							.split(",")
							.map((part) => parseInt(part.trim(), 10))
							.filter((n) => !isNaN(n) && n > 0);
						settings.intervals = parsed.length
							? parsed
							: DEFAULT_SETTINGS.intervals;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl).setName(t("setReviewLimit")).addText((text) => {
			text.inputEl.type = "number";
			text.setValue(String(settings.reviewLimit)).onChange(async (value) => {
				settings.reviewLimit = parseInt(value, 10) || DEFAULT_SETTINGS.reviewLimit;
				await this.plugin.saveSettings();
			});
		});

		new Setting(containerEl).setName(t("setLanguage")).addDropdown((drop) =>
			drop
				.addOption("auto", t("setLanguageAuto"))
				.addOption("en", "English")
				.addOption("ja", "日本語")
				.setValue(settings.language)
				.onChange(async (value) => {
					settings.language = value as Language;
					await this.plugin.saveSettings();
					this.display();
				}),
		);

		new Setting(containerEl).setName(t("headingDaily")).setHeading();

		new Setting(containerEl)
			.setName(t("setRelatedProp"))
			.setDesc(t("setRelatedPropDesc"))
			.addText((text) =>
				text.setValue(settings.relatedProp).onChange(async (value) => {
					settings.relatedProp = value.trim();
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName(t("setDailyFormat"))
			.setDesc(t("setDailyFormatDesc"))
			.addText((text) =>
				text
					.setPlaceholder("YYYY-MM-DD")
					.setValue(settings.dailyFormat)
					.onChange(async (value) => {
						settings.dailyFormat = value.trim() || DEFAULT_SETTINGS.dailyFormat;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl).setName(t("setRelatedMode")).addDropdown((drop) =>
			drop
				.addOption("history", t("setRelatedModeHistory"))
				.addOption("last", t("setRelatedModeLast"))
				.setValue(settings.relatedMode)
				.onChange(async (value) => {
					settings.relatedMode = value as RelatedMode;
					await this.plugin.saveSettings();
				}),
		);

		new Setting(containerEl).setName(t("headingGenerate")).setHeading();

		new Setting(containerEl)
			.setName(t("cmdGenerateSample"))
			.addButton((button) =>
				button
					.setButtonText(t("generateSample"))
					.onClick(() => this.plugin.generateSample()),
			);

		new Setting(containerEl)
			.setName(t("cmdGenerateBase"))
			.addButton((button) =>
				button
					.setButtonText(t("generateBase"))
					.onClick(() => this.plugin.generateBase()),
			);

		new Setting(containerEl).setName(t("headingData")).setHeading();

		new Setting(containerEl)
			.setName(t("setClearPractice"))
			.setDesc(t("setClearPracticeDesc"))
			.addButton((button) =>
				button
					.setButtonText(t("clear"))
					.setWarning()
					.onClick(async () => {
						settings.practice = [];
						await this.plugin.saveSettings();
						new Notice(t("practiceCleared"));
					}),
			);
	}
}
