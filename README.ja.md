# Meme Coder — コンパイラ最終課題（グループ）

**[English → README.md](README.md)** ｜ 説明： [日本語](docs/ja/overview.md) ・ [English](docs/en/overview.md)

> **言いたいこと：体でコードを書き、ミームでコンパイルする。**
> カメラの前でポーズ → ミームが出る → キーワードが1つ書かれる → 本物のコンパイラ（字句解析 → 構文解析 → 構文木 → 実行）がプログラムを動かす。

最終発表：**2026年12月17日** ・ 授業：CS321 Compiler ・ スライド11枚、約10分。

![スライド一覧](docs/images/slides-v2-contact.jpg)

## 1. 全体の図

![全体の図](docs/images/overview.png)

```mermaid
flowchart LR
  CAM["📷 カメラ<br/>ポーズをする"] --> POSE["ポーズ判定<br/>gestures.py"]
  POSE --> MEME["😄 ミームが出る<br/>例：DORMAMMU"]
  MEME --> SRC["📝 エディタにコード<br/>例：for i = 1 to 10 :"]
  SRC --> LEX["字句解析<br/>mini_lang.py"]
  LEX --> PAR["構文解析"]
  PAR --> AST["構文木（AST）"]
  AST --> RUN["▶ 実行<br/>出力"]
  subgraph NEW["入力側（新しい工夫）"]
    CAM
    POSE
    MEME
    SRC
  end
  subgraph CS["コンパイラ側（授業で習う部分）"]
    LEX
    PAR
    AST
    RUN
  end
```

## 2. どのフォルダが何か

```mermaid
flowchart TD
  R["📁 compiler-meme-coder"]
  R --> N["📁 nelda/<br/>Neruda さんの元のコード<br/>12/15 に受け取ったまま"]
  N --> N1["main.py — 画面・カメラ・エディタ"]
  N --> N2["pixel.py — ドット絵の見た目"]
  R --> D["📁 nelda-draft/<br/>新しいミーム3つの変更の下書き<br/>まだ入れていない・カメラで未確認"]
  D --> D1["main.py + main.py.diff — ミーム名の変更"]
  D --> D2["gestures_proposal.py — 新しいポーズ判定の案"]
  D --> D3["UNKNOWN_ja.md — まだ確かめられないこと"]
  R --> K["📁 deck/<br/>発表スライド"]
  K --> K1["meme-coder-final-v2.pptx — 最新（これを使う）"]
  K --> K2["previews/ — PDF と各スライドの画像"]
  K --> K3["explain_ja.md / memes_ja.md — スライドの説明・ミームの決定"]
  R --> M["📁 meme_coder/<br/>12/23 に受け取ったデスクトップアプリの本物<br/>gestures.py, mini_lang.py, main.py, assets/, models/"]
  R --> DOC["📁 docs/<br/>この説明（日本語・英語）"]
```

| フォルダ・ファイル | 何か | 状態 |
|---|---|---|
| `nelda/` | Neruda さんの元のコード（`main.py`, `pixel.py`） | 受け取ったまま |
| `nelda-draft/` | for / +1 / −1 を新しいミームにする変更の下書き。元のコードは変えていない | 下書き・未確認 |
| `deck/` | スライド（最新は `meme-coder-final-v2.pptx`）、プレビュー、メモ | v2、一部は未確認 |
| `docs/` | 図つきの簡単な説明（日本語・英語） | 新規 |
| `meme_coder/` | 12/23 に受け取ったデスクトップアプリの本物（無改変）：`main.py`、`gestures.py`（ポーズ判定）、`mini_lang.py`（小さな言語のコンパイラ）、`pixel.py`、`assets/`、`models/`、`README.md`、`requirements.txt` | 受け取ったまま |

## 3. ここから読む

| 知りたいこと | 読むページ |
|---|---|
| そもそも何？ 何を言いたい？ | [docs/ja/overview.md](docs/ja/overview.md) |
| 発表では何をする？ | [docs/ja/presentation.md](docs/ja/presentation.md) |
| 何をやらなければいけない？ | [docs/ja/todo.md](docs/ja/todo.md) |
| 誰がどの部分をやる？ | [docs/ja/split.md](docs/ja/split.md) |

## 4. コマンドとミーム（11個）

| コマンド | ミーム | ポーズ |
|---|---|---|
| print | DUCK | 両手の人差し指を向け合う |
| set | ROLL SAFE | 片手の指でこめかみをたたく |
| if | MONKEY | 人差し指を唇に当てる |
| else | CRYING | グーで目をこする |
| while | FROG | 両手のひらを合わせる |
| end | CAT | 両手の親指を立てる |
| array | SHOCKED | 両手を頭に乗せる |
| run | HEART | 両手で指ハート |
| **for**（新しい） | **DORMAMMU** | 両手で🤘、胸の前 |
| **+1**（新しい） | **1-UP** | 片手のグーを頭の上へ |
| **−1**（新しい） | **EMOTIONAL DAMAGE** | 片手を開いて胸に当てる |

出典：`nelda/main.py`（`COMMANDS`）と `nelda-draft/main.py`。新しいミーム3つのポーズは下書きで、カメラでは試していません。

カメラが動かないとき：キーボードの `Ctrl+1`〜`Ctrl+8`、`Ctrl+9`（for）、`Ctrl+=`（+1）、`Ctrl+-`（−1）、`F5`＝実行。

## 5. 動かし方

```bash
cd meme_coder
python -m venv venv
# Windows: .\venv\Scripts\activate   macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python main.py
```

くわしい準備は [meme_coder/README.md](meme_coder/README.md) にあります。このマシンではまだ動かしていません。

## Web版

ブラウザ・スマホで開ける版は、別のリポジトリ [Sol-momma/meme-coder-web](https://github.com/Sol-momma/meme-coder-web) にあります（公開先：https://meme-coder.sol-momma.com）。
