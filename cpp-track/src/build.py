#!/usr/bin/env python3
"""Builds the C++ track pages.

  python3 src/build.py           # regenerate index.html, week01.html, assets/track.js
  python3 src/build.py --check   # + structural checks (anchors, exercise ids, script syntax)

Exercise sources live in code/ (single source of truth for both the pages and
the local Makefile route). The page embeds them as JSON; assets/track.js builds
one translation unit per run: check.hpp + the learner's file + the test file.
"""
import html
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
CODE = ROOT / "code"
BOOK_JS = ROOT.parent / "cpp-for-c-developers" / "assets" / "book.js"

WEEK01 = {
    "week": "w01",
    "weekTitle": "1주차",
    "exercises": {
        "ex01": {"title": "풀이 예제: C 프로그램을 C++로", "type": "run",
                 "path": "week01/ex01_worked/stats.cpp"},
        "ex02": {"title": "더 나은 C", "type": "test", "tiers": 4,
                 "path": "week01/ex02_better_c/better_c.hpp",
                 "test": "week01/ex02_better_c/test_better_c.cpp"},
        "ex03": {"title": "MovingAverage", "type": "test", "tiers": 1,
                 "path": "week01/ex03_class_faded/moving_average.hpp",
                 "test": "week01/ex03_class_faded/test_moving_average.cpp"},
        "ex04": {"title": "EventLog", "type": "test", "tiers": 3,
                 "path": "week01/ex04_class_blank/event_log.hpp",
                 "test": "week01/ex04_class_blank/test_event_log.cpp"},
        "ex05": {"title": "문제 풀이 3개", "type": "test", "tiers": 3,
                 "path": "week01/ex05_problems/problems.hpp",
                 "test": "week01/ex05_problems/test_problems.cpp"},
    },
}

RETRIEVAL_W01 = [
    "참조와 포인터의 차이를 세 가지 적으세요.",
    "함수 매개변수를 값으로, <code>const</code> 참조로, 비<code>const</code> 참조로 받는 기준은 각각 무엇입니까?",
    "<code>for (auto x : v)</code>, <code>for (auto&amp; x : v)</code>, <code>for (const auto&amp; x : v)</code>는 각각 어떻게 다릅니까?",
    "임시 객체를 비<code>const</code> 참조 매개변수에 넘길 수 없는 이유는 무엇입니까?",
    "<code>#define</code>으로 만든 상수와 매크로 함수를 대신하는 C++ 도구는 무엇이고, 무엇이 나아집니까?",
    "멤버 초기화 리스트를 쓰는 이유는 무엇입니까? 멤버가 초기화되는 순서는 무엇이 정합니까?",
    "<code>explicit</code>은 무엇을 막습니까? 막지 않으면 어떤 코드가 컴파일됩니까?",
    "<code>const</code> 멤버 함수는 무엇을 약속합니까? <code>const</code> 객체에서 호출할 수 있는 함수는 어떤 것입니까?",
    "<code>struct</code>와 <code>class</code>의 차이는 무엇입니까?",
    "백지에 쓰기: <code>Counter</code> 클래스를 2분 안에 문법 오류 없이 작성하세요. 시작값을 받는 <code>explicit</code> 생성자, <code>increment()</code>, 값을 돌려주는 <code>value()</code>가 있고 데이터는 <code>private</code>입니다.",
]
ROUNDS = [(1, "하루 뒤", 1), (2, "사흘 뒤", 3), (3, "일주일 뒤", 7)]


def read(path):
    return pathlib.Path(path).read_text(encoding="utf-8")


def track_data(week):
    data = {"week": week["week"], "weekTitle": week["weekTitle"],
            "check": read(CODE / "common" / "check.hpp"), "exercises": {}}
    for ex_id, ex in week["exercises"].items():
        item = {"title": ex["title"], "type": ex["type"], "tiers": ex.get("tiers", 1),
                "file": pathlib.Path(ex["path"]).name, "skeleton": read(CODE / ex["path"])}
        if "test" in ex:
            item["testFile"] = pathlib.Path(ex["test"]).name
            item["test"] = read(CODE / ex["test"])
        data["exercises"][ex_id] = item
    return data


def rounds_html(week_id, questions):
    out = []
    for no, label, offset in ROUNDS:
        key = f"{week_id}.ret.r{no}"
        rows = "".join(
            f'<div class="qa"><p>{i}. {q}</p><textarea data-ans="{key}.q{i}"></textarea></div>'
            for i, q in enumerate(questions, 1))
        out.append(
            f'<details class="round" data-round="{no}" data-base="{week_id}.ret.base" data-offset="{offset}" data-score="{key}.score">'
            f'<summary><span>{no}회차 · {label}</span><span class="due"></span></summary>{rows}'
            f'<p><label>막힘 없이 답한 수 <input class="inl" type="number" min="0" max="10" data-field="{key}.score"> / 10</label> '
            f'&nbsp; <label>막히거나 틀린 문항 <input class="inl" type="text" data-field="{key}.missed" placeholder="예: 4, 6"></label></p>'
            f'</details>')
    return "\n  ".join(out)


def code_block(key):
    if key == "cheatsheet":
        text = read(CODE / "week01" / "cheatsheet.md")
        m = re.search(r"```cpp\n(.*?)```", text, re.S)
        return html.escape(m.group(1).rstrip("\n"), quote=False)
    return html.escape(read(CODE / key).rstrip("\n"), quote=False)


def build_track_js():
    book = read(BOOK_JS)
    start = book.index("const KW =")
    end = book.index('$$("pre code")', start)
    block = book[start:end].rstrip()
    js = read(SRC / "track.src.js").replace("/*@HIGHLIGHT@*/", block)
    (ROOT / "assets" / "track.js").write_text(js, encoding="utf-8")
    return js


def build_week(template_name, out_name, week, questions):
    page = read(SRC / template_name)
    data = track_data(week)
    blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    page = page.replace("{{TRACK_DATA}}", "<script>window.TRACK = " + blob + ";</script>")
    page = page.replace("{{ROUNDS}}", rounds_html(week["week"], questions))
    page = re.sub(r"\{\{CODE:([^}]+)\}\}", lambda m: code_block(m.group(1)), page)
    (ROOT / out_name).write_text(page, encoding="utf-8")
    return page, data


def build_index():
    page = read(SRC / "index.html")
    tiers = {k: (0 if v["type"] == "run" else v.get("tiers", 1)) for k, v in WEEK01["exercises"].items()}
    spec = json.dumps({"week": "w01", "tiers": tiers, "rounds": 3})
    page = page.replace("{{W01_PROG}}", html.escape(spec, quote=False))
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    return page


def check(pages, data, js):
    problems = []
    for name, page in pages.items():
        ids = set(re.findall(r'\bid="([^"]+)"', page))
        for href in re.findall(r'href="#([^"]+)"', page):
            if href not in ids:
                problems.append(f"{name}: link to missing anchor #{href}")
        if "{{" in re.sub(r"<pre>.*?</pre>|<script>.*?</script>", "", page, flags=re.S):
            problems.append(f"{name}: unreplaced placeholder")
    week_page = pages["week01.html"]
    for ex_id in re.findall(r'class="ex" data-ex="([^"]+)"', week_page):
        if ex_id not in data["exercises"]:
            problems.append(f"week01.html: exercise {ex_id} has no data")
    for ex_id in data["exercises"]:
        if f'data-ex="{ex_id}"' not in week_page:
            problems.append(f"week01.html: exercise {ex_id} is not placed on the page")
        if f'data-c="{ex_id}"' not in week_page:
            problems.append(f"week01.html: exercise {ex_id} has no TOC check mark")
    keys = re.findall(r'data-ans="([^"]+)"', week_page)
    dup = {k for k in keys if keys.count(k) > 1}
    if dup:
        problems.append(f"week01.html: duplicate answer keys {sorted(dup)}")
    r = subprocess.run(["node", "--check", str(ROOT / "assets" / "track.js")], capture_output=True, text=True)
    if r.returncode != 0:
        problems.append("assets/track.js: " + r.stderr.strip().splitlines()[0])
    if "/*@HIGHLIGHT@*/" in js:
        problems.append("assets/track.js: highlighter was not inlined")
    return problems


def main():
    js = build_track_js()
    week_page, data = build_week("week01.html", "week01.html", WEEK01, RETRIEVAL_W01)
    index_page = build_index()
    print(f"built index.html ({len(index_page) // 1024} KB), week01.html ({len(week_page) // 1024} KB), assets/track.js ({len(js) // 1024} KB)")
    if "--check" in sys.argv:
        problems = check({"index.html": index_page, "week01.html": week_page}, data, js)
        for p in problems:
            print("PROBLEM:", p)
        print("check:", "ok" if not problems else f"{len(problems)} problem(s)")
        sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
