import { Keys, StudyRoadmapSettings } from "./settings";
import { normalizeTag } from "./utils";

/**
 * Builds a Bases file that mirrors the dashboard: one view per way of
 * looking at the same properties.
 */
export function buildBaseFile(
	settings: StudyRoadmapSettings,
	keys: Keys,
): string {
	const tag = normalizeTag(settings.tag).replace(/^#/, "");
	const k = keys;
	const related = settings.relatedProp;

	const relatedProperty = related
		? `  ${related}:\n    displayName: Studied on\n`
		: "";
	const relatedColumn = related ? `      - ${related}\n` : "";
	const relatedView = related
		? `  - type: table
    name: Studied on this day
    filters:
      and:
        - '${related}.contains(this)'
    order:
      - file.name
      - ${k.field}
      - ${k.level}
      - formula.accuracy
`
		: "";

	return `filters:
  and:
    - 'file.hasTag("${tag}")'
    - '${k.stage} > 0'
    - '${k.kind} != "stage"'
formulas:
  accuracy: 'if(${k.tries} > 0, (${k.correct} / ${k.tries} * 100).round(0), "")'
  overdue: 'if(${k.next}, (today() - ${k.next}) / 86400000, 0)'
properties:
  ${k.stage}:
    displayName: Stage
  ${k.field}:
    displayName: Field
  ${k.done}:
    displayName: Understood
  ${k.level}:
    displayName: Confidence
  ${k.next}:
    displayName: Next review
  ${k.reviews}:
    displayName: Reviews
  ${k.tries}:
    displayName: Attempts
  ${k.correct}:
    displayName: Correct
${relatedProperty}  formula.accuracy:
    displayName: Accuracy
  formula.overdue:
    displayName: Days overdue
views:
  - type: table
    name: By stage
    groupBy:
      property: ${k.stage}
      direction: ASC
    order:
      - file.name
      - ${k.done}
      - ${k.level}
      - formula.accuracy
      - ${k.next}
${relatedColumn}    summaries:
      ${k.done}: Checked
  - type: table
    name: Due today
    limit: 10
    filters:
      and:
        - '${k.done} == true'
        - '${k.next} <= today()'
    order:
      - file.name
      - ${k.field}
      - ${k.level}
      - ${k.next}
  - type: table
    name: Weak spots
    filters:
      and:
        - '${k.done} == true'
        - '${k.level} <= 1'
    order:
      - file.name
      - ${k.field}
      - ${k.level}
      - formula.accuracy
  - type: table
    name: Missed questions
    filters:
      and:
        - '${k.tries} > 0'
        - '${k.correct} < ${k.tries}'
    order:
      - file.name
      - ${k.field}
      - formula.accuracy
      - ${k.tries}
  - type: table
    name: Not started
    filters:
      and:
        - '${k.done} == false'
    order:
      - file.name
      - ${k.stage}
      - ${k.field}
${relatedView}  - type: cards
    name: By field
    groupBy:
      property: ${k.field}
      direction: ASC
    order:
      - file.name
      - ${k.done}
      - ${k.level}
`;
}
