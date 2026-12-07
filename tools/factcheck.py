#!/usr/bin/env python3
"""教科書(textbook.json)の毎日ファクトチェック用。手順は FACTCHECK.md。
  pick N            確認日が古い順（未確認が最優先）にN項目を、問題文つきJSONで標準出力へ
  apply RESULT.json 検証結果を textbook.json に反映し、factcheck/YYYY-MM-DD.md に報告を書く
  selftest          apply の動作確認
"""
import json, sys, datetime, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent

def load(p): return json.loads(pathlib.Path(p).read_text())
def dump(p, d): pathlib.Path(p).write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")

def pick(n, root=ROOT):
    tb, qs = load(root / "textbook.json"), {q["id"]: q for q in load(root / "questions.json")["questions"]}
    ids = sorted(tb["items"], key=lambda i: (tb["items"][i].get("checked") or "", i))[:n]
    return [{"id": i, "question": qs[i]["q"], "choices": qs[i]["choices"], "answer": qs[i]["choices"][qs[i]["answer"]],
             "exp": qs[i]["exp"], "entry": tb["items"][i]} for i in ids if i in qs]

def apply(result, root=ROOT, today=None):
    today = today or datetime.date.today().isoformat()
    tb = load(root / "textbook.json")
    ok, fixed, qerr, bad = [], [], [], []
    for i, r in result.items():
        it = tb["items"].get(i)
        if it is None or r.get("status") not in ("ok", "fixed"):
            bad.append(f"{i}: 不明なidか status が ok/fixed でない"); continue
        if r["status"] == "fixed":
            new = {k: r[k] for k in ("title", "body", "sources") if k in r}
            if not new or not r.get("change") or ("body" in new and len(new["body"]) < 60) \
               or any(not re.match(r"https://", s.get("url", "")) for s in new.get("sources", [])):
                bad.append(f"{i}: fixed だが change/本文/URL が不正なので反映しない"); continue
            it.update(new)
            it.setdefault("history", []).append({"date": today, "change": r["change"]})
            fixed.append(f"- {i} {it['title']}：{r['change']}")
        else:  # ok でも、確認に使った https の出典は足す
            srcs = [x for x in r.get("sources", []) if re.match(r"https://", x.get("url", ""))]
            if srcs: it["sources"] = list({x["url"]: x for x in it.get("sources", []) + srcs}.values())
            ok.append(i)
        it["checked"] = today
        if r.get("question_error"): qerr.append(f"- {i}：{r['question_error']}")
    tb["updated"] = today
    dump(root / "textbook.json", tb)
    rep = [f"# 教科書ファクトチェック {today}", "",
           f"確認 {len(ok) + len(fixed)}項目（問題なし {len(ok)}／修正 {len(fixed)}）・反映できず {len(bad)}・問題文側の誤り {len(qerr)}", "",
           "## 修正した項目", *(fixed or ["なし"]), "", "## 問題文（questions.json）側の誤り候補 ※人が確認して直す", *(qerr or ["なし"]), "",
           "## 反映できなかったもの", *(bad or ["なし"]), "", f"問題なし: {', '.join(ok) or 'なし'}", ""]
    (root / "factcheck").mkdir(exist_ok=True)
    (root / "factcheck" / f"{today}.md").write_text("\n".join(rep))
    return len(ok), len(fixed), len(bad), len(qerr)

def selftest():
    import tempfile, shutil
    d = pathlib.Path(tempfile.mkdtemp())
    dump(d / "textbook.json", {"items": {"a": {"title": "A", "body": "x" * 80, "sources": [], "checked": None},
                                         "b": {"title": "B", "body": "y" * 80, "sources": [], "checked": "2026-01-01"}}})
    dump(d / "questions.json", {"questions": [{"id": k, "q": "?", "choices": ["p", "q"], "answer": 0, "exp": ""} for k in "ab"]})
    assert [x["id"] for x in pick(1, d)] == ["a"]
    r = apply({"a": {"status": "ok", "sources": [{"label": "e-Gov", "url": "https://laws.e-gov.go.jp/"}, {"label": "x", "url": "http://x"}]}, "b": {"status": "fixed", "body": "z" * 80, "change": "数字を訂正"},
               "c": {"status": "ok"}}, d, "2026-12-08")
    assert r == (1, 1, 1, 0), r
    tb = load(d / "textbook.json")["items"]
    assert tb["b"]["body"] == "z" * 80 and tb["b"]["history"][0]["change"] == "数字を訂正" and tb["a"]["checked"] == "2026-12-08" and len(tb["a"]["sources"]) == 1
    assert apply({"a": {"status": "fixed", "change": "x", "sources": [{"label": "l", "url": "http://x"}]}}, d, "2026-12-09")[2] == 1
    shutil.rmtree(d); print("selftest ok")

if __name__ == "__main__":
    c = sys.argv[1:] or ["selftest"]
    if c[0] == "pick": print(json.dumps(pick(int(c[1])), ensure_ascii=False, indent=1))
    elif c[0] == "apply": print("ok=%d fixed=%d rejected=%d question_errors=%d" % apply(load(c[1])))
    else: selftest()
