# Split — who does which part (proposal)

[← README](../../README.md) ｜ [Overview](overview.md) ・ [Presentation](presentation.md) ・ [TODO](todo.md) ・ **Split** ｜ [日本語](../ja/split.md)

**Proposal only.** Swap freely: just change the name in the table and in each slide's Notes (`[Speaker: ___]`).

Members: So Momma (壮宇), Neruda, Tomoka. *(Tomoka = GitHub `tomoka-i`; the invite to this repo was still pending when this page was written.)*

## 3 parts

```mermaid
flowchart LR
  subgraph A["Part A — So Momma<br/>Slides 1–3 ・ about 3:30"]
    A1["Title, idea,<br/>live demo"]
  end
  subgraph B["Part B — Neruda<br/>Slides 4–7 ・ about 3:50"]
    B1["Commands, example,<br/>pipeline, camera"]
  end
  subgraph C["Part C — Tomoka<br/>Slides 8–11 ・ about 3:10"]
    C1["Creativity, new memes,<br/>challenges, summary"]
  end
  A --> B --> C
```

| Part | Slides | Time | Speaker (proposal) | Before the talk |
|---|---|---|---|---|
| **A** Opening + demo | 1–3 | ~3:30 | So Momma | Prepare the demo; one person can operate the camera |
| **B** How it works | 4–7 | ~3:50 | Neruda | Check slides 5–7 against the real code |
| **C** What's new + closing | 8–11 | ~3:10 | Tomoka | Check slide 8 "new syntax"; prepare Q&A |

Why this split: Part B is about the code, so it goes to Neruda, who wrote the original code (unverified: who wrote which file). Times are from the script notes in `deck/explain_ja.md`.

## Work before the talk

| Job | Owner (proposal) |
|---|---|
| Send `gestures.py` + `mini_lang.py`, add the new pose rules | Neruda |
| Test poses on a camera (incl. Emotional Damage) | So Momma + Neruda |
| Real meme images for slides 4 and 9 | Tomoka |
| Fix slide 5 output / AST | Neruda |
| Fill speaker names, final check of the deck | So Momma |
