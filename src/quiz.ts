export interface Choice {
	key: string;
	text: string;
}

export interface Question {
	stem: string;
	choices: Choice[];
	explanation: string;
}

/** Matches "- ア　text", "- A. text", "- b) text". */
const CHOICE = /^[-*]\s*([アイウエオA-Ea-e])[\s　.)．、:：]+(.+)$/;
/** A question starts at a heading such as "### Q1" or "## Q". */
const SPLIT = /^#{2,6}\s*Q\s*\d*\s*$/m;

/**
 * Reads questions out of a note body. Answers are deliberately not part of
 * this: they live in frontmatter so the body can be read without spoilers.
 */
export function parseQuestions(body: string): Question[] {
	const questions: Question[] = [];

	for (const block of body.split(SPLIT).slice(1)) {
		const stem: string[] = [];
		const choices: Choice[] = [];
		const explanation: string[] = [];

		for (const rawLine of block.split("\n")) {
			const line = rawLine.trim();
			if (!line) continue;

			const choice = line.match(CHOICE);
			if (choice) {
				choices.push({ key: choice[1].toUpperCase(), text: choice[2].trim() });
				continue;
			}

			// Callout or quote below the choices: treat as the explanation.
			if (line.startsWith(">")) {
				const text = line.replace(/^>\s?/, "");
				if (text && !text.startsWith("[!")) explanation.push(text);
				continue;
			}

			// Any other heading ends the question block.
			if (line.startsWith("#")) break;

			if (!choices.length) stem.push(line);
		}

		if (choices.length >= 2) {
			questions.push({
				stem: stem.join(" "),
				choices,
				explanation: explanation.join(" "),
			});
		}
	}

	return questions;
}

/** Normalises an answer key so "ア" and "a" both compare cleanly. */
export function normalizeAnswer(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const key = value.trim().toUpperCase();
	return key.length ? key[0] : null;
}
