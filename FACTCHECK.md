# 教科書の毎日ファクトチェック（運用手順）

## 仕組み
- 教科書の中身は `textbook.json`。問題1問につき論点1項目（`items.<問題id>` = title / body / sources / checked / history）。
- アプリは、ユーザーが間違えた問題と「気になる」を付けた問題の項目だけを教科書タブに出す。印の記録は端末の localStorage に残る。教科書の本文はリポジトリにあるので、夜間ジョブで直せる。
- 毎晩、確認日（checked）の古い順に15項目を Web 検索で裏取りする。134項目なので約9日で全項目を1周する。

## 毎日の実行（Muse の夜間ジョブ）
```
/Users/yuki/shikaku-drill/tools/factcheck_nightly.sh 15
```
1. `git pull`
2. `tools/factcheck.py pick 15`：確認日の古い順に15項目を取り出し、元の問題と一緒にプロンプトへ入れる
3. `muse exec`：Muse が Web 検索で裏取りし、`factcheck/.result.json` に ok か fixed（直した本文と変更点1行）を書く
4. `tools/factcheck.py apply`：検証してから `textbook.json` に反映する。確認日は全項目、本文は fixed の項目だけ。確認に使った https の出典は ok の項目にも足す。修正履歴は `history` に残す。本文が短すぎるもの、https 以外の URL、変更点が書かれていないものは反映しない
5. `factcheck/YYYY-MM-DD.md` に報告を書き、commit と push を行う（GitHub Pages に数分で反映）

## 報告の形（factcheck/YYYY-MM-DD.md）
- 確認数（問題なし／修正）、反映できなかった数、問題文側の誤り候補の数
- 修正した項目：id・見出し・何を直したか
- 問題文（questions.json）側の誤り候補：**自動では直さない**。人（または昼のセッション）が出典を見て questions.json を直す
- アプリ上では各項目に「◯月◯日にWebで確認済み」と、修正があれば「◯月◯日に修正」が出る

## 手で回す・止める
- 件数を変える：引数の数字を変える（`factcheck_nightly.sh 30`）
- 動作確認だけ：`python3 tools/factcheck.py selftest`
- Muse が結果を書かなかった日は何も反映せず、exit 1 で止まる。原因は `factcheck/.muse.log` を見る
- 問題を追加した時は、`textbook.json` にも同じ id で項目を足す（checked は null にしておけば翌晩に最優先で確認される）
