# Meme Coder — Compiler final project (group)

**[日本語はこちら → README.ja.md](README.ja.md)** ｜ Docs: [English](docs/en/overview.md) ・ [日本語](docs/ja/overview.md)

> **Core message: Code with your body. Compile with memes.**
> Strike a pose in front of the camera → a meme pops up → one keyword is written for you → a real compiler (lexer → parser → AST → run) runs the program.

Final presentation: **Dec 17, 2026** ・ Course: CS321 Compiler ・ 11 slides, about 10 minutes.

![Slides overview](docs/images/slides-v2-contact.jpg)

## 1. The whole picture

![Overview](docs/images/overview.png)

```mermaid
flowchart LR
  CAM["📷 Camera<br/>you strike a pose"] --> POSE["Pose check<br/>gestures.py (missing)"]
  POSE --> MEME["😄 Meme pops up<br/>e.g. DORMAMMU"]
  MEME --> SRC["📝 Code in the editor<br/>e.g. for i = 1 to 10 :"]
  SRC --> LEX["Lexer<br/>mini_lang.py (missing)"]
  LEX --> PAR["Parser"]
  PAR --> AST["AST<br/>syntax tree"]
  AST --> RUN["▶ Run<br/>output"]
  subgraph NEW["Input side (new idea)"]
    CAM
    POSE
    MEME
    SRC
  end
  subgraph CS["Compiler side (what the course teaches)"]
    LEX
    PAR
    AST
    RUN
  end
```

## 2. Which folder is what

```mermaid
flowchart TD
  R["📁 compiler-meme-coder"]
  R --> N["📁 nelda/<br/>Neruda's original code<br/>as received on Dec 15"]
  N --> N1["main.py — screen, camera, editor"]
  N --> N2["pixel.py — pixel-art look"]
  R --> D["📁 nelda-draft/<br/>DRAFT changes for the 3 new memes<br/>not merged, not camera-tested"]
  D --> D1["main.py + main.py.diff — new meme names"]
  D --> D2["gestures_proposal.py — new pose rules (proposal)"]
  D --> D3["UNKNOWN_ja.md — what can't be checked yet"]
  R --> K["📁 deck/<br/>presentation slides"]
  K --> K1["meme-coder-final-v2.pptx — latest (use this)"]
  K --> K2["previews/ — PDF + images of each slide"]
  K --> K3["explain_ja.md / memes_ja.md — slide notes, meme decisions"]
  R --> X["❌ gestures.py, mini_lang.py<br/>NOT in this repo yet (waiting for Neruda)"]
  R --> DOC["📁 docs/<br/>this explanation in EN and JA"]
```

| Folder / file | What it is | Status |
|---|---|---|
| `nelda/` | Neruda's original project code (`main.py`, `pixel.py`) | As received |
| `nelda-draft/` | Draft changes so for / +1 / −1 use the new memes. The original is not changed. | Draft, untested |
| `deck/` | Slides (`meme-coder-final-v2.pptx` is the latest), previews, notes | v2, some parts unverified |
| `docs/` | Simple explanation with diagrams (EN / JA) | New |
| `gestures.py`, `mini_lang.py` | Pose detection / the mini language compiler | **Missing** |
| `assets/`, `models/` | Meme images / camera models (loaded by `main.py`) | Not in this repo (unverified whether they exist elsewhere) |

## 3. Start here

| I want to know… | Read |
|---|---|
| What is this, and what do we want to say? | [docs/en/overview.md](docs/en/overview.md) |
| What happens in the presentation? | [docs/en/presentation.md](docs/en/presentation.md) |
| What still has to be done? | [docs/en/todo.md](docs/en/todo.md) |
| Who does which part? | [docs/en/split.md](docs/en/split.md) |

## 4. Commands and memes (11)

| Command | Meme | Pose |
|---|---|---|
| print | DUCK | Point both index fingers at each other |
| set | ROLL SAFE | Tap your temple with one finger |
| if | MONKEY | Index finger on your lips |
| else | CRYING | Rub your eye with a fist |
| while | FROG | Press both palms together |
| end | CAT | Two thumbs up |
| array | SHOCKED | Both hands on your head |
| run | HEART | Finger heart with both hands |
| **for** (new) | **DORMAMMU** | Rock sign 🤘 with both hands at your chest |
| **+1** (new) | **1-UP** | Raise one fist above your head |
| **−1** (new) | **EMOTIONAL DAMAGE** | One open hand flat on your chest |

Source: `nelda/main.py` (`COMMANDS`) and `nelda-draft/main.py`. The poses for the 3 new memes are a draft and have not been tested on a camera.

If the camera fails: keyboard shortcuts `Ctrl+1`…`Ctrl+8`, `Ctrl+9` (for), `Ctrl+=` (+1), `Ctrl+-` (−1), `F5` = run.

## 5. Run

```bash
cd nelda
python main.py
```

This will not start as-is: `main.py` imports `gestures.py` and `mini_lang.py`, which are missing (see [TODO](docs/en/todo.md)).

## Web version

The browser version (demo, slides v17 and speaking script) is in [`web/`](web/README.md).

## Original source

`meme_coder/` holds the original desktop app, including `gestures.py` and `mini_lang.py` (received Dec 23).
