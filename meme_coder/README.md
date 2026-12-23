# Meme Coder: code with memes

Strike a pose in front of the camera, the matching meme pops up, and its command is inserted into the editor. You type the rest (conditions, numbers, strings, variable names) on the keyboard.

## Setup (Windows)

1. Install **Python 3.12** from https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe
   and tick **"Add python.exe to PATH"** on the first screen of the installer.
2. Open PowerShell in this folder and run one line at a time:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

- If `Activate.ps1` says *"running scripts is disabled"*, run
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, type `Y`, then run it again.
- On the first run, two MediaPipe models (~15 MB) are downloaded into `models/`.
  If that fails, download the two links in `MODEL_URLS` (in `main.py`) by hand and put them in `models/`.
- On macOS, allow Camera access for Terminal / VS Code (System Settings → Privacy & Security → Camera).
- The camera does not work inside WSL. Run it on Windows itself.

### Running in VS Code

1. **File → Open Folder…** and pick this folder.
2. Install the **Python** extension (by Microsoft).
3. `Ctrl+Shift+P` → **Python: Select Interpreter** → choose the one marked `('venv': venv)`.
4. Open `main.py` and press **▶** (top right).

## Poses

| Shortcut | Meme | Pose | Inserted code |
|---|---|---|---|
| Ctrl+1 | Duck | Point both index fingers at each other in front of your chest | `print(▮)` |
| Ctrl+2 | Roll Safe | Tap your temple with one index finger | `set ▮ = ` |
| Ctrl+3 | Monkey | Index finger on your lips | `if ▮ :` |
| Ctrl+4 | Crying | Rub your eye with a fist | `else :` (outdented) |
| Ctrl+5 | Frog | Press both palms together | `while ▮ :` |
| Ctrl+6 | Cat | Two thumbs up, hands apart | `end` (outdented) |
| Ctrl+7 | Shocked | Both hands on your head | `set arr = [▮]` |
| Ctrl+8 / F5 | Heart | Finger heart with both hands (index tips touch, thumb tips touch) | **Run the program** |

`▮` is where the cursor jumps so you can keep typing.

- **Tab** jumps past the rest of the template, for example from `set x▮ = ` to after the `=`.
- **Enter** after `if` / `while` / `else` starts a new indented line.
- Hold a pose until all **5 hearts turn red** (about 1 second) to confirm it.
- To repeat the same command, **drop your hands** first, then do the pose again.
- While you type, the camera **pauses for 1.5 seconds** so your hands don't trigger commands.
- Click a meme in the bottom bar to insert it. Hover over a meme to see how to do its pose.

## Language (temporary interpreter)

```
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
```

Built-ins: `len(a)`, `push(a, v)`, `pop(a)`, `int(v)`, `str(v)`

## Project layout

```
main.py       window, camera, meme pop-up, heart HUD, inserting commands
gestures.py   pose rules (tune the thresholds in CFG)
pixel.py      pixel font, hearts, buttons and banner (retro game style)
mini_lang.py  TEMPORARY interpreter, replace with your team's PLY compiler
assets/       memes: print, set, if, else, while, end, array, run (.png/.jpg/.gif)
```

## Changing memes

Put a file in `assets/` named after the command, e.g. `print.png` or `print.gif`. **Animated GIFs work.**

## When a pose is not recognised

The top of the camera view shows debug values (`sw`, `wrist`, `index`, `mouth`, `eye`, `temple`…). Hold the pose, read the numbers, and adjust the matching threshold in `CFG` at the top of `gestures.py`. For example, if the monkey (IF) is hard to trigger, raise `near_mouth` from 0.28 to 0.35. Press **DEBUG** to hide the numbers and skeleton for the demo.

Tips:
- Stand so the camera sees your **face, shoulders and both hands**.
- Use good lighting and a clean background.

## Plugging in your compiler

In `main.py`, `trigger()` has this line:

```python
self.log(mini_lang.run(code))          # <<< replace with your team's compiler
```

Replace it with your own function: it takes the code as a string and returns the output as a string.
If your syntax is different (e.g. `{ }` instead of `end`), edit the templates in the `COMMANDS` table.
