# Overview — what is this, and what do we want to say?

[← README](../../README.md) ｜ **Overview** ・ [Presentation](presentation.md) ・ [TODO](todo.md) ・ [Split](split.md) ｜ [日本語](../ja/overview.md)

## In one sentence

**Code with your body. Compile with memes.** A pose writes code, and a real compiler runs it.

## How it works

```mermaid
flowchart LR
  A["1. Strike a pose<br/>and hold it"] --> B["2. 5 hearts fill up<br/>pose is confirmed"]
  B --> C["3. A meme pops up<br/>on the camera"]
  C --> D["4. A code template<br/>goes into the editor"]
  D --> E["5. You type the rest<br/>on the keyboard"]
  E --> F["6. Finger heart or F5<br/>= run"]
  F --> G["7. Output + AST<br/>syntax tree"]
```

- One pose = one meme = one keyword. Example: both palms together → FROG → `while`.
- Memes are only on screen. Before compiling, each meme picture is turned back into its keyword.
- The compiler part (lexer → parser → AST → run) is what the course teaches. It lives in `mini_lang.py`, which is **not in the repo yet**.

## What we want to say (3 points)

```mermaid
flowchart TD
  M["Memes in. Programs out."]
  M --> P1["A pose is a new way<br/>to write syntax"]
  M --> P2["Behind the fun part:<br/>a real compiler"]
  M --> P3["Fun to watch, and you can<br/>see the compiler work"]
```

## What's new this time: 3 memes

| Command | Before | Now | New pose | Why it fits |
|---|---|---|---|---|
| for (loop) | HERE WE GO AGAIN | **Dormammu** | Rock sign 🤘 with both hands | He repeats the same moment again and again = a loop |
| +1 | STONKS | **1-UP** | One fist above the head | In the game, 1-UP means "lives +1" |
| −1 | NOT STONKS | **Emotional Damage** | One open hand on the chest | Damage = something goes down |

Decided on Dec 15. The pose rules for these 3 are only a draft (`nelda-draft/gestures_proposal.py`), not tested.

## Files in this repo

See the folder map in the [README](../../README.md#2-which-folder-is-what).
