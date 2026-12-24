[English](README.md) | **日本語**

# Meme Coder

体でコードを書き、ミームでコンパイルする。

Meme Coder は「編譯程式概論」（コンパイラ入門）の最終プロジェクトで作ったデスクトップアプリです。Webカメラの前でポーズを取ると、対応するミームが出て、そのキーワードがエディタに入ります。そのあと内蔵のミニ言語エンジンが字句解析・構文解析・実行を行い、出力と構文木（AST）を表示します。

**Webデモ：** https://meme-coder.sol-momma.com/

![発表スライド](deck/previews/contact.jpg)

## 仕組み

```mermaid
flowchart LR
  CAM["Webカメラ"] --> MP["MediaPipe<br/>手と体の点"]
  MP --> G["gestures.py<br/>ポーズを判定"]
  G --> M["main.py<br/>ミーム表示・キーワード挿入"]
  M --> L["mini_lang.py<br/>字句解析"]
  L --> P["構文解析"]
  P --> A["AST"]
  A --> R["実行<br/>出力"]
```

- **入力：** MediaPipe が手と体の点を取り、`gestures.py` が簡単なルールで11種類のコマンドのどれかに分けます。ハートがたまるまでポーズを保つ必要があるので、偶然のポーズでは動きません。入力中はポーズ判定を止めます。
- **コンパイラ側：** `mini_lang.py` は小さな言語エンジンです（字句解析、再帰下降の構文解析、AST、木をたどるインタプリタ）。
- **予備：** カメラが使えないときは、キーボードのショートカットで同じコマンドを入れられます（`Ctrl+1`〜`Ctrl+8`、`Ctrl+9`、`Ctrl+=`、`Ctrl+-`。実行は `F5`）。

## コマンドとポーズ

| コマンド | ミーム | ポーズ | 入るコード |
|---|---|---|---|
| PRINT | DUCK | 両手の人差し指を向かい合わせる | `print(|)` |
| SET | ROLL SAFE | 片方の指でこめかみを触る | `set | = ` |
| IF | MONKEY | 唇に人差し指を当てる | `if | :` |
| ELSE | CRYING | こぶしで目をこする | `else :` |
| WHILE | FROG | 両手のひらを合わせる | `while | :` |
| END | CAT | 両手の親指を立てる | `end` |
| ARRAY | SHOCKED | 両手を頭に乗せる | `set arr = [|]` |
| RUN | HEART | 両手で指ハート | プログラムを実行 |
| FOR | HERE WE GO AGAIN | 胸の前で両腕を組む | `for | = 1 to 10 :` |
| +1 | STONKS | 片手を開いて頭の上に上げる | `|` + `++` |
| −1 | NOT STONKS | 片手の親指を下げる | `|` + `--` |

ミーム名とポーズは [`meme_coder/main.py`](meme_coder/main.py) の `COMMANDS` で決まっています。

## 言語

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

- キーワード：`print`、`set`、`if`、`else`、`while`、`for`、`end`、`and`、`or`、`not`、`true`、`false`
- ブロック（`if`・`while`・`for`）は `end` で閉じる
- 組み込み関数：`len(a)`、`push(a, v)`、`pop(a)`、`int(v)`、`str(v)`

デモプログラム：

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

出力：

```text
high
high
low
```

## デスクトップアプリの動かし方

必要なもの：Python 3.10 以上と Webカメラ。

```bash
git clone https://github.com/Sol-momma/compiler-meme-coder.git
cd compiler-meme-coder
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r meme_coder/requirements.txt
cd meme_coder
python main.py
```

Windows・macOS での準備の注意は [`meme_coder/README.md`](meme_coder/README.md) にあります。

## リポジトリの構成

```text
.
├── meme_coder/                  デスクトップアプリ
│   ├── main.py                  画面・カメラ・ミーム表示・エディタ
│   ├── gestures.py              ポーズの判定（しきい値は CFG）
│   ├── mini_lang.py             字句解析・構文解析・AST・インタプリタ
│   ├── pixel.py                 ドット絵の文字・ハート・ボタン
│   ├── assets/                  ミーム画像
│   ├── models/                  MediaPipe の手と体のモデル
│   ├── requirements.txt
│   └── README.md
├── deck/                        最終発表の資料
│   ├── meme-coder-presentation-v17.pptx
│   ├── meme-coder-presentation-script.docx
│   └── previews/                スライドの PDF と一覧画像
├── README.md
├── README.ja.md
└── LICENSE
```

## 発表資料

- スライド：[`deck/meme-coder-presentation-v17.pptx`](deck/meme-coder-presentation-v17.pptx)（[PDF](deck/previews/meme-coder-presentation-v17.pdf)）
- 台本：[`deck/meme-coder-presentation-script.docx`](deck/meme-coder-presentation-script.docx)

## ライセンス

ソースコードは [MIT License](LICENSE) です。

- `meme_coder/assets/` のミーム画像は第三者のもので、MIT License の対象外です。権利はそれぞれの権利者にあります。
- `meme_coder/models/` のモデルは [MediaPipe](https://github.com/google-ai-edge/mediapipe) のもので、Apache-2.0 ライセンスです。
