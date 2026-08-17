import { moment } from "obsidian";
import type { Language } from "./settings";

const en = {
	viewTitle: "Study Roadmap",
	openView: "Open Study Roadmap",

	// header
	noTargetDate: "No target date set",
	setTargetDate: "Set a target date",
	daysLeft: "days to go",
	daysPast: "days since the target date",
	changeDate: "Change dates",
	startDate: "Start date",
	targetDate: "Target date",
	stageOf: "Stage {0} of {1}",
	itemsDone: "{0} of {1} items done ({2}%)",

	// setup
	setupHeading: "Getting started",
	setupNoNotes:
		"No notes tagged {0} were found. Generate a sample plan, or add the tag and a stage number to notes you already have.",
	setupNoBase: "The Bases file has not been created yet.",
	generateSample: "Generate sample plan",
	generateBase: "Create Bases file",

	// review
	reviewHeading: "Due today",
	reviewNone: "Nothing due. Items come back on their next review date.",
	reviewCount: "{0} due — start with one",
	reviewMore: "{0} more",
	loading: "Loading",
	correct: "Correct",
	incorrect: "Incorrect — the answer is {0}",
	noAnswerKey: "This note has no answer key ({0})",
	close: "Close",
	levelLabels: ["Not sure", "Getting there", "Got it"],

	// stage
	stageFallback: "Stage {0}",
	goalLabel: "Goal: {0}",
	noItems: "No items in this stage yet.",

	// practice
	practiceHeading: "Practice log",
	practiceEmpty: "No entries yet",
	practiceMeta: "{0} of {1} correct",
	fieldPlaceholder: "Field",
	totalPlaceholder: "Asked",
	correctPlaceholder: "Right",
	record: "Record",
	invalidEntry: "Check the number of questions and correct answers",
	deleteEntry: "Delete",

	// commands
	cmdGenerateSample: "Generate sample plan",
	cmdGenerateBase: "Create Bases file",
	cmdMigrate: "Migrate property prefix",
	sampleCreated: "Created {0} notes, skipped {1} that already existed",
	baseCreated: "Wrote {0}",
	migrateTitle: "Migrate property prefix",
	migrateBody:
		"Rename properties on every note tagged {0}, from {1} to {2}. This edits the notes themselves and cannot be undone automatically.",
	migrateConfirm: "Migrate",
	cancel: "Cancel",
	migrateDone: "Updated {0} notes",
	migrateNothing: "No notes needed migrating",

	// settings
	setTag: "Tag",
	setTagDesc: "Notes with this tag belong to the study plan",
	setPrefix: "Property prefix",
	setPrefixDesc:
		"Prefix for every property this plugin reads and writes. Use the migration command after changing it",
	setFolder: "Folder for generated notes",
	setBaseFile: "Bases file path",
	setIntervals: "Review intervals (days)",
	setIntervalsDesc: "Comma separated, one per confidence level",
	setReviewLimit: "Items shown at once",
	setLanguage: "Language",
	setLanguageAuto: "Match Obsidian",
	headingDaily: "Daily note link",
	setRelatedProp: "Property name",
	setRelatedPropDesc: "Records the day an item was studied. Leave empty to disable",
	setDailyFormat: "Daily note pattern",
	setDailyFormatDesc:
		"YYYY, MM and DD are replaced. Include folders if daily note names are not unique",
	setRelatedMode: "What to keep",
	setRelatedModeHistory: "Every day studied",
	setRelatedModeLast: "Most recent day only",
	headingGenerate: "Generate",
	headingData: "Data",
	setClearPractice: "Clear practice log",
	setClearPracticeDesc: "Progress stored in notes is not affected",
	clear: "Clear",
	practiceCleared: "Practice log cleared",
};

type Dict = typeof en;

const ja: Dict = {
	viewTitle: "Study Roadmap",
	openView: "Study Roadmap を開く",

	noTargetDate: "目標日が未設定です",
	setTargetDate: "目標日を決める",
	daysLeft: "日後",
	daysPast: "日前が目標日",
	changeDate: "日付を変更",
	startDate: "開始日",
	targetDate: "目標日",
	stageOf: "ステージ {0} / {1}",
	itemsDone: "理解した項目 {0} / {1}（{2}%）",

	setupHeading: "はじめに",
	setupNoNotes:
		"{0} が付いたノートが見つかりません。サンプルを生成するか、既存のノートにタグとステージ番号を付けてください。",
	setupNoBase: "Bases用のファイルがまだありません。",
	generateSample: "サンプルを生成",
	generateBase: "Basesファイルを作成",

	reviewHeading: "今日見るもの",
	reviewNone: "今日ぶんは終わりです。次の日付になったらまた出てきます。",
	reviewCount: "{0} 件のうち、まずは 1 件だけ",
	reviewMore: "ほか {0} 件",
	loading: "読み込み中",
	correct: "正解",
	incorrect: "不正解　正解は {0}",
	noAnswerKey: "このノートに解答（{0}）が設定されていません",
	close: "閉じる",
	levelLabels: ["あやふや", "まあまあ", "覚えた"],

	stageFallback: "ステージ {0}",
	goalLabel: "到達目標：{0}",
	noItems: "このステージにはまだ項目がありません。",

	practiceHeading: "演習の記録",
	practiceEmpty: "記録がまだありません",
	practiceMeta: "{0} / {1} 問正解",
	fieldPlaceholder: "分野",
	totalPlaceholder: "問数",
	correctPlaceholder: "正解",
	record: "記録する",
	invalidEntry: "問数と正解数を確認してください",
	deleteEntry: "削除",

	cmdGenerateSample: "サンプルの学習計画を生成",
	cmdGenerateBase: "Basesファイルを作成",
	cmdMigrate: "プロパティ名を移行",
	sampleCreated: "{0} 件を作成、{1} 件は既にありました",
	baseCreated: "{0} を書き出しました",
	migrateTitle: "プロパティ名の移行",
	migrateBody:
		"{0} が付いたすべてのノートで、プロパティ名を {1} から {2} に変更します。ノート自体を書き換えるため、自動では元に戻せません。",
	migrateConfirm: "移行する",
	cancel: "キャンセル",
	migrateDone: "{0} 件のノートを更新しました",
	migrateNothing: "移行が必要なノートはありませんでした",

	setTag: "タグ",
	setTagDesc: "このタグが付いたノートを学習計画として扱います",
	setPrefix: "プロパティの接頭辞",
	setPrefixDesc:
		"読み書きするプロパティ名の接頭辞。変更したら移行コマンドを実行してください",
	setFolder: "生成先フォルダ",
	setBaseFile: "Basesファイルの場所",
	setIntervals: "復習の間隔（日）",
	setIntervalsDesc: "カンマ区切り。定着度ごとに1つずつ",
	setReviewLimit: "一度に表示する件数",
	setLanguage: "言語",
	setLanguageAuto: "Obsidianに合わせる",
	headingDaily: "日記との紐付け",
	setRelatedProp: "プロパティ名",
	setRelatedPropDesc: "学習した日を記録します。空にすると無効になります",
	setDailyFormat: "デイリーノートの書式",
	setDailyFormatDesc:
		"YYYY・MM・DD を置き換えます。ファイル名が重複するならフォルダごと指定してください",
	setRelatedMode: "記録のしかた",
	setRelatedModeHistory: "やった日をすべて残す",
	setRelatedModeLast: "最新の1日だけ",
	headingGenerate: "生成",
	headingData: "データ",
	setClearPractice: "演習の記録を消す",
	setClearPracticeDesc: "ノートに保存された進捗は消えません",
	clear: "消去",
	practiceCleared: "演習の記録を消しました",
};

const dictionaries: Record<string, Dict> = { en, ja };

let current: Dict = en;

export function setLanguage(language: Language): void {
	let code = language as string;
	if (language === "auto") {
		code = (moment.locale() || "en").split("-")[0];
	}
	current = dictionaries[code] ?? en;
}

/** Looks up a string and fills in {0}, {1}, ... placeholders. */
export function t(key: keyof Dict, ...args: (string | number)[]): string {
	const value = current[key];
	const text = typeof value === "string" ? value : String(value);
	return text.replace(/\{(\d+)\}/g, (match, i) => {
		const arg = args[Number(i)];
		return arg === undefined ? match : String(arg);
	});
}

/** Array-valued entries, such as confidence level labels. */
export function tList(key: "levelLabels"): string[] {
	return current[key];
}
