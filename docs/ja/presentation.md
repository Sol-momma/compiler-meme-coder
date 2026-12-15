# 発表 — 12/17 に何をするか

[← README.ja](../../README.ja.md) ｜ [全体](overview.md) ・ **発表** ・ [やること](todo.md) ・ [分担](split.md) ｜ [English](../en/presentation.md)

- スライド11枚、ライブデモ込みで約10分（台本の合計は約10分30秒）。
- スライド：[`deck/meme-coder-final-v2.pptx`](../../deck/meme-coder-final-v2.pptx)。英語の台本は各スライドのノート欄。日本語の説明：[`deck/explain_ja.md`](../../deck/explain_ja.md)。

![スライド](../images/slides-v2-contact.jpg)

## 流れ

```mermaid
flowchart LR
  S1["1 表紙"] --> S2["2 アイデア"] --> S3["3 ライブデモ 🎬"] --> S4["4 ミーム11個"] --> S5["5 例のプログラム"] --> S6["6 全体の流れ"]
  S6 --> S7["7 カメラの判定"] --> S8["8 創造性"] --> S9["9 新しいミーム3つ"] --> S10["10 困ったこと"] --> S11["11 まとめ・質問"]
```

| # | スライド | 言うこと | 時間 |
|---|---|---|---|
| 1 | Meme Coder | 表紙。体でコードを書き、ミームでコンパイルする | 0:40 |
| 2 | What if a pose could write code? | アイデア：1ポーズ＝1ミーム＝1キーワード | 0:50 |
| 3 | Live demo | デモ4段階：ポーズを保つ → ミーム → コード → 実行 | 2:00 |
| 4 | 11 memes = 11 keywords | 11個のコマンドの表 | 0:50 |
| 5 | A tiny program, written with poses | for（Dormammu）と −1（Emotional Damage）を使った例 | 0:50 |
| 6 | From a pose to a running program | 全体の流れ：入力側＋コンパイラ側 | 1:10 |
| 7 | How the camera understands a pose | 点を取る → 簡単なルール → 保って確定 | 1:00 |
| 8 | What makes it creative | 創造性の4点（創造性は成績の20%） | 1:00 |
| 9 | What's new: 3 fresher memes | Dormammu / 1-UP / Emotional Damage | 0:50 |
| 10 | Challenges and how we solved them | 困ったこと4つと解決 | 0:50 |
| 11 | Memes in. Programs out. | まとめ、ありがとう、質問 | 0:30 |

時間が足りなければ、スライド4か10を短くする。

## ライブデモ（スライド3）

```mermaid
flowchart TD
  D1["ハートが5つたまるまで<br/>ポーズを保つ"] --> D2["ミームが出る"] --> D3["コードが入る<br/>（キーワードはミームの絵）"] --> D4["指ハートか F5<br/>→ 出力と構文木"]
  D4 -. "カメラが動かない？" .-> K["キーボードのショートカット<br/>Ctrl+1〜8、Ctrl+9 / = / −、F5"]
```

デモには本物のアプリが必要なので、`gestures.py` と `mini_lang.py` が要ります（[やること](todo.md)）。デモはまだカメラで試していません。
