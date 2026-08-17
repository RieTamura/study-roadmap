# Study Roadmap

Turn a folder of notes into a staged study plan.

Progress is stored in note properties, so it syncs like any other note, survives without the plugin, and can be queried from Bases. Nothing about *what* you are studying lives in the plugin.

## What it does

- **Stages.** Notes are grouped by a stage number. A stage note supplies the title and goal; the plugin does the rest.
- **A review queue.** Items you have marked as understood come back on their next review date.
- **Quizzing.** Multiple choice questions live in the note body, the answer key lives in frontmatter. The plugin grades your answer and schedules the next review from the result.
- **A practice log.** Optional running tally of questions answered outside the vault, broken down by field.
- **Bases integration.** One command writes a `.base` file with views for progress, weak spots and missed questions.

## Getting started

1. Install and enable the plugin.
2. Open the dashboard from the ribbon (compass icon) or the command palette.
3. Press **Generate sample plan**. It creates two stage notes and three items so you can see the shape.
4. Replace the samples with your own notes.

Any note works as long as it carries the tag and a stage number.

## Note format

### Item notes

```yaml
---
tags:
  - study
sr_stage: 1        # which stage this belongs to
sr_order: 3        # position within the stage, optional
sr_field: Basics   # used for grouping and the practice log
sr_done: false     # understood
sr_level: 0        # confidence, 0 to 3
sr_next: 2026-08-17
sr_ans: [B]        # answer key for the questions below
sr_try: 0
sr_ok: 0
---
```

### Stage notes

One per stage, marked with `sr_kind: stage`.

```yaml
---
tags:
  - study
sr_kind: stage
sr_stage: 1
sr_phase: 1              # colour band, 1 to 4
sr_phase_name: Groundwork
sr_title: Foundations
sr_goal: Explain the core ideas in your own words
sr_memo: No practice questions this stage.
---
```

A stage without a stage note still works; it is labelled "Stage N".

### Questions

Written in the body, one per heading. Both `A B C D` and `ア イ ウ エ` are recognised.

```markdown
### Q1
Where is the answer to this question stored?

- A At the bottom of the note body
- B In the frontmatter
- C In the plugin settings
- D Nowhere, it is graded manually

> [!info]-
> Keeping the key in frontmatter means the body can be read without spoilers.
```

The answer is **not** in the body. `sr_ans` holds one entry per question, in order. On repeated reviews the plugin rotates through the questions.

## Review scheduling

Answer a question and the next review date is set for you.

| Result | Confidence | Next review |
|---|---|---|
| Correct | goes up one level | 1, 4 then 14 days |
| Incorrect | drops to 1 | tomorrow |

Notes without questions show three self assessment buttons instead. The intervals are configurable.

## Daily note links

Each time you study an item, a link to that day's daily note is added to a property, `related` by default.

```yaml
related:
  - "[[2026-08-16]]"
  - "[[2026-08-17]]"
```

Embed the generated Bases file in your daily note template to see what you studied that day:

```
![[Study.base#Studied on this day]]
```

## Settings

| Setting | Default | Notes |
|---|---|---|
| Tag | `#study` | Which notes belong to the plan |
| Property prefix | `sr_` | Change it if it collides with something else |
| Review intervals | `1, 4, 14` | Days, one per confidence level |
| Items shown at once | `3` | Keeps the queue from feeling endless |
| Daily note pattern | `YYYY-MM-DD` | Include folders if names are not unique |
| Language | Match Obsidian | English and Japanese |

## Changing the prefix

Use **Migrate property prefix** from the command palette. It asks for the prefix to migrate *from*, then renames matching properties on every tagged note. It edits notes directly, so back up first if you are unsure.

## Development

```bash
npm install
npm run dev     # watch build
npm run build   # type check and minified build
```

`main.js` is generated. Edit the files in `src/` instead.

## License

MIT
