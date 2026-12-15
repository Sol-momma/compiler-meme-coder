# TODO — what still has to be done

[← README](../../README.md) ｜ [Overview](overview.md) ・ [Presentation](presentation.md) ・ **TODO** ・ [Split](split.md) ｜ [日本語](../ja/todo.md)

**First: get `gestures.py` and `mini_lang.py` from Neruda.** Almost everything else waits for these two files.

```mermaid
flowchart LR
  A["1. Get gestures.py<br/>+ mini_lang.py<br/>from Neruda"] --> B["2. Put the new pose rules<br/>into gestures.py"]
  B --> C["3. Test on a camera<br/>(esp. Emotional Damage)"]
  C --> D["4. Fix slides 5–7<br/>with real output / AST"]
  D --> E["5. Add real meme images<br/>+ speaker names"]
  E --> F["6. Rehearse<br/>→ Dec 17"]
```

## Checklist

- [ ] **1. Get `gestures.py` and `mini_lang.py` from Neruda.** Without them the app cannot start, and we cannot check slides 5–7.
- [ ] **2. Put the new pose rules into `gestures.py`.** Start from `nelda-draft/gestures_proposal.py`. Remove the old rules (arms crossed / one open hand up / thumb down). Follow the checklist in [`nelda-draft/UNKNOWN_ja.md`](../../nelda-draft/UNKNOWN_ja.md).
- [ ] **3. Put the new meme names into the app.** `nelda-draft/main.py` already has them (diff: `nelda-draft/main.py.diff`).
- [ ] **4. Test the 3 new poses on a camera.** Check that the other 8 poses still work, and that detection pauses while typing.
- [ ] **5. Test Emotional Damage on the classroom camera.** It needs the shoulders to be visible.
- [ ] **6. Add the real meme images** (`assets/for`, `assets/inc`, `assets/dec`) and put them on slide 4 and 9 cards. The slides only have pixel-art placeholder cards.
- [ ] **7. Fix slide 5:** run the example program and replace the output and the AST (the AST on the slide is a guessed sample).
- [ ] **8. Check slides 6–7** against the real `mini_lang.py` and `gestures.py` (written from `main.py` only).
- [ ] **9. Check slide 8:** are `for … to`, `++`, `--` really our own additions?
- [ ] **10. Fill in the speaker names** (`[Speaker: ___]`) and team member names (`[Team members]`) on slides 1 and 11.
- [ ] **11. Open the deck on the presentation PC** and check the fonts (Inter, JetBrains Mono).
- [ ] **12. Rehearse** with the demo, including the keyboard shortcuts as a backup.

## Unverified

| Item | Why |
|---|---|
| How poses are detected (rules, thresholds, hold time) | `gestures.py` is missing |
| How the language is lexed, parsed and run | `mini_lang.py` is missing |
| Slide 5 output and AST | Not run on the real app |
| The 3 new pose rules | Draft only, not camera-tested |
| Whether `assets/` meme images exist somewhere | Not in this repo |
