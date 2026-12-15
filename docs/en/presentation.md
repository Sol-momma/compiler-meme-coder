# Presentation — what happens on Dec 17

[← README](../../README.md) ｜ [Overview](overview.md) ・ **Presentation** ・ [TODO](todo.md) ・ [Split](split.md) ｜ [日本語](../ja/presentation.md)

- 11 slides, about 10 minutes including the live demo (the script notes add up to about 10:30).
- Deck: [`deck/meme-coder-final-v2.pptx`](../../deck/meme-coder-final-v2.pptx). English script is in each slide's Notes. Japanese explanation: [`deck/explain_ja.md`](../../deck/explain_ja.md).

![Slides](../images/slides-v2-contact.jpg)

## Flow

```mermaid
flowchart LR
  S1["1 Title"] --> S2["2 Idea"] --> S3["3 Live demo 🎬"] --> S4["4 11 memes"] --> S5["5 Example program"] --> S6["6 Pipeline"]
  S6 --> S7["7 Camera"] --> S8["8 Creativity"] --> S9["9 3 new memes"] --> S10["10 Challenges"] --> S11["11 Summary + Q&A"]
```

| # | Slide | What we say | Time |
|---|---|---|---|
| 1 | Meme Coder | Title. Code with your body. Compile with memes. | 0:40 |
| 2 | What if a pose could write code? | Idea: 1 pose = 1 meme = 1 keyword | 0:50 |
| 3 | Live demo | Demo in 4 steps: hold pose → meme → code → run | 2:00 |
| 4 | 11 memes = 11 keywords | Table of all 11 commands | 0:50 |
| 5 | A tiny program, written with poses | Example with for (Dormammu) and −1 (Emotional Damage) | 0:50 |
| 6 | From a pose to a running program | Whole pipeline: input side + compiler side | 1:10 |
| 7 | How the camera understands a pose | Find points → simple rules → hold to confirm | 1:00 |
| 8 | What makes it creative | 4 creative points (creativity = 20% of the grade) | 1:00 |
| 9 | What's new: 3 fresher memes | Dormammu / 1-UP / Emotional Damage | 0:50 |
| 10 | Challenges and how we solved them | 4 problems and fixes | 0:50 |
| 11 | Memes in. Programs out. | Summary, thank you, questions | 0:30 |

If time runs short, shorten slide 4 or 10.

## Live demo (slide 3)

```mermaid
flowchart TD
  D1["Hold a pose until<br/>5 hearts are full"] --> D2["Meme pops up"] --> D3["Code appears<br/>(keyword shown as meme icon)"] --> D4["Finger heart or F5<br/>→ Output + AST"]
  D4 -. "camera fails?" .-> K["Use keyboard shortcuts<br/>Ctrl+1..8, Ctrl+9 / = / −, F5"]
```

The demo needs the real app running, so `gestures.py` and `mini_lang.py` are required (see [TODO](todo.md)). The demo has not been tested on a camera yet.
