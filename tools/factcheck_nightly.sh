#!/bin/zsh
# 教科書の毎日ファクトチェック（Muse の夜間ジョブ用）。使い方: tools/factcheck_nightly.sh [件数=15]
# 確認日が古い順にN項目を Muse(Web検索) で裏取り → textbook.json に反映 → factcheck/日付.md に報告 → push
set -eu
cd "${0:A:h}/.."
N=${1:-15}; D=$(date +%F); R=factcheck/.result.json; P=factcheck/.prompt.md
git pull -q --ff-only origin master
rm -f $R
{ cat <<'TXT'
あなたは資格試験の教科書の校閲者です。下のJSON配列の各項目（entry が教科書の本文、question/answer が元の問題）を、
Web検索で公式情報（e-Gov法令検索・観光庁・国土地理院・文化庁・各社約款など）と照らして事実確認してください。
数字・年・条番号・固有名詞・制度の現行性（法改正・約款改正）を重点的に見ます。

結果を factcheck/.result.json に次の形の JSON オブジェクトだけで書き出してください（他のファイルは触らない）:
{"<id>": {"status": "ok", "sources": [{"label":"..","url":"https://.."}]}}   … 誤りなし（sources は確認に使った公式URL。実在を確認したものだけ・無ければ省略）
{"<id>": {"status": "fixed", "body": "直した本文全体", "title": "(直す時だけ)", "sources": [{"label":"..","url":"https://.."}] (直す時だけ・実在を確認したURLのみ), "change": "何をどう直したか1行"}}
問題文・選択肢・正解そのものが誤っている場合は、どちらの status でも "question_error": "何が誤りで正しくは何か（出典URL）" を足す。
確証が取れないものは直さず ok にして、推測で書き換えない。本文は常体（だ・である）、段落は空行区切り、絵文字や太字は使わない。
TXT
  echo; echo '```json'; python3 tools/factcheck.py pick $N; echo '```'; } > $P
muse exec --prompt-file $P --workspace "$PWD" --effort medium --yolo > factcheck/.muse.log 2>&1 || true
[ -s $R ] || { echo "❌ Muse が結果を書かなかった（factcheck/.muse.log を見る）"; exit 1; }
python3 tools/factcheck.py apply $R
git add textbook.json factcheck/$D.md
git commit -qm "教科書ファクトチェック $D" && git push -q origin master
cat factcheck/$D.md
