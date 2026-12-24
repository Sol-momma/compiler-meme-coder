**English** | [日本語](README.ja.md)

# Meme Coder

Code with your body. Compile with memes.

Meme Coder is a desktop app for the final project of *Introduction to Compiler Design* (編譯程式概論). You strike a pose in front of the webcam, the matching meme pops up, and its keyword is inserted into the editor. The built-in mini language engine then tokenizes, parses and runs the program, and shows the output and the syntax tree (AST).

**Live web demo:** https://meme-coder.sol-momma.com/

![Presentation slides](deck/previews/contact.jpg)

## How it works

```mermaid
flowchart LR
  CAM["Webcam"] --> MP["MediaPipe<br/>hand + pose landmarks"]
  MP --> G["gestures.py<br/>classify the pose"]
  G --> M["main.py<br/>meme pop-up, insert keyword"]
  M --> L["mini_lang.py<br/>lexer"]
  L --> P["parser"]
  P --> A["AST"]
  A --> R["run<br/>output"]
```

- **Input:** MediaPipe finds hand and body points. `gestures.py` turns them into one of 11 commands with simple rules. A pose must be held until the hearts fill up, so accidental poses do not fire. Gesture input pauses while you type.
- **Compiler side:** `mini_lang.py` is a small language engine: lexer, recursive parser, AST and tree-walking interpreter.
- **Backup:** if the camera is not available, keyboard shortcuts insert the same commands (`Ctrl+1`–`Ctrl+8`, `Ctrl+9`, `Ctrl+=`, `Ctrl+-`; `F5` runs).

## Commands and poses

| Command | Meme | Pose | Inserted code |
|---|---|---|---|
| PRINT | DUCK | Point both index fingers at each other | `print(|)` |
| SET | ROLL SAFE | Tap your temple with one finger | `set | = ` |
| IF | MONKEY | Index finger on your lips | `if | :` |
| ELSE | CRYING | Rub your eye with a fist | `else :` |
| WHILE | FROG | Press both palms together | `while | :` |
| END | CAT | Two thumbs up | `end` |
| ARRAY | SHOCKED | Both hands on your head | `set arr = [|]` |
| RUN | HEART | Finger heart with both hands | runs the program |
| FOR | HERE WE GO AGAIN | Cross both arms over your chest | `for | = 1 to 10 :` |
| +1 | STONKS | Raise one open hand above your head | `|` + `++` |
| −1 | NOT STONKS | One thumb down | `|` + `--` |

The meme names and poses are defined in `COMMANDS` in [`meme_coder/main.py`](meme_coder/main.py).

## Language

```text
# comment
set x = 3                 # "set" is optional: x = 3 also works
set arr = [1, 2, 3]
arr[0] = 10
print("x =", x, arr)
if x > 1 and x < 10 :
    print("in range")
else :
    print("out of range")
end
while x > 0 :
    set x = x - 1
end
for i = 1 to 5 :
    print(i)
end
x++
x--
```

- Keywords: `print`, `set`, `if`, `else`, `while`, `for`, `end`, `and`, `or`, `not`, `true`, `false`
- Blocks (`if`, `while`, `for`) are closed with `end`
- Built-ins: `len(a)`, `push(a, v)`, `pop(a)`, `int(v)`, `str(v)`

Demo program:

```text
set x = 3
while x > 0 :
    if x > 1 :
        print("high")
    else :
        print("low")
    end
    set x = x - 1
end
```

Output:

```text
high
high
low
```

## Run the desktop app

Requirements: Python 3.10 or newer and a webcam.

```bash
git clone https://github.com/Sol-momma/compiler-meme-coder.git
cd compiler-meme-coder
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r meme_coder/requirements.txt
cd meme_coder
python main.py
```

Setup notes for Windows and macOS are in [`meme_coder/README.md`](meme_coder/README.md).

## Repository layout

```text
.
├── meme_coder/                  desktop app
│   ├── main.py                  window, camera, meme pop-up, editor
│   ├── gestures.py              pose rules (thresholds in CFG)
│   ├── mini_lang.py             lexer, parser, AST, interpreter
│   ├── pixel.py                 pixel-art font, hearts, buttons
│   ├── assets/                  meme images
│   ├── models/                  MediaPipe hand and pose models
│   ├── requirements.txt
│   └── README.md
├── deck/                        final presentation
│   ├── meme-coder-presentation-v17.pptx
│   ├── meme-coder-presentation-script.docx
│   └── previews/                PDF and overview image of the slides
├── README.md
├── README.ja.md
└── LICENSE
```

## Presentation

- Slides: [`deck/meme-coder-presentation-v17.pptx`](deck/meme-coder-presentation-v17.pptx) ([PDF](deck/previews/meme-coder-presentation-v17.pdf))
- Speaking script: [`deck/meme-coder-presentation-script.docx`](deck/meme-coder-presentation-script.docx)

## License

The source code is released under the [MIT License](LICENSE).

- The meme images in `meme_coder/assets/` come from third parties and are not covered by the MIT License. They remain the property of their respective owners.
- The models in `meme_coder/models/` are from [MediaPipe](https://github.com/google-ai-edge/mediapipe), licensed under Apache-2.0.
