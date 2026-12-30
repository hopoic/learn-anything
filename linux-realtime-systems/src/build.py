#!/usr/bin/env python3
"""Build ../index.html (one self-contained file) from src/ fragments.

Code blocks inside chapter fragments are written raw (no HTML escaping):

    <c file="drift.c" src="../code/drift.c" check></c>   C11 loaded from a file; `check` = run it
    <c file="x.c">...</c>                                 static C listing (also used for kernel code)
    <asm|sh|txt file="...">...</...>                      static listings

`--check` compiles every `check` program with -Wall -Wextra -Werror for the host AND for arm64
(aarch64-linux-gnu-gcc), runs the host build as root and stores the output in outputs.json.
Timings differ on every run and every machine, and the chapters quote them, so re-run --check
only when you are ready to update the prose as well.

    python3 src/build.py            # build index.html from cached outputs
    python3 src/build.py --cross    # compile-only check for both architectures
    sudo python3 src/build.py --check [file.c ...]   # refresh outputs (all, or only the named files)
"""
import html, json, os, re, subprocess, sys, tempfile, textwrap

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
CODE = os.path.join(ROOT, "code")
OUT_CACHE = os.path.join(SRC, "outputs.json")
BLOCK = re.compile(r'<(c|asm|sh|txt)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>\n?(.*?)</\1>', re.S)
ATTR = re.compile(r'([\w-]+)(?:="([^"]*)")?')
LANG = {"c": "c", "asm": "asm", "sh": "sh", "txt": "txt"}
FLAGS = ["-std=gnu11", "-O2", "-Wall", "-Wextra", "-Werror", "-pthread"]
HOST_NOTE = "실행 결과 · amd64 가상 머신, Linux 6.18"


def norm(code):
    return textwrap.dedent(code.rstrip()).strip("\n") + "\n"


def compile_run(path, run):
    with tempfile.TemporaryDirectory() as d:
        for cc in ("aarch64-linux-gnu-gcc", "gcc"):
            r = subprocess.run([cc, *FLAGS, path, "-o", os.path.join(d, "a.out"), "-lm"], capture_output=True, text=True)
            if r.returncode:
                return r.returncode, "", "%s: %s" % (cc, r.stderr)
        if not run:
            return 0, "", ""
        r = subprocess.run([os.path.join(d, "a.out")], capture_output=True, text=True, timeout=120, cwd=d)
        return r.returncode, r.stdout, r.stderr


def render(kind, attrs, code, output):
    fn = attrs.get("file", "")
    tag = '<span class="tokc">· 실행 검증됨</span>' if "check" in attrs else '<span class="tokc">· 컴파일 검증됨</span>' if "cc" in attrs else ""
    s = ('<div class="code"><div class="bar"><span>%s %s</span><button type="button" class="cp">복사</button></div>'
         '<pre><code data-lang="%s">%s</code></pre>' % (html.escape(fn), tag, LANG[kind], html.escape(code, quote=False)))
    if output:
        s += '<div class="out"><span class="lab">%s</span><pre>%s</pre></div>' % (HOST_NOTE, html.escape(output.rstrip(), quote=False))
    return s + "</div>"


def build(argv):
    check, cross = "--check" in argv, "--cross" in argv
    only = [a for a in argv if a.endswith(".c")]
    cache = json.load(open(OUT_CACHE, encoding="utf-8")) if os.path.exists(OUT_CACHE) else {}
    shell = open(os.path.join(SRC, "shell.html"), encoding="utf-8").read()
    parts = sorted(f for f in os.listdir(SRC) if re.match(r"(ch\d\d|zz_appendix)\.html$", f))
    body, checks, problems = [], 0, 0
    for f in parts:
        text = open(os.path.join(SRC, f), encoding="utf-8").read()

        def sub(m):
            nonlocal checks, problems
            kind = m.group(1)
            attrs = {k: v for k, v in ATTR.findall(m.group(2))}
            code = m.group(3)
            path = os.path.join(SRC, attrs["src"]) if attrs.get("src") else None
            if path:
                code = open(path, encoding="utf-8").read()
            code = norm(code)
            key, out = attrs.get("file", "?"), ""
            if "check" in attrs or "cc" in attrs:
                checks += 1
            if "check" in attrs:
                if (check and (not only or key in only)) or cross:
                    rc, so, se = compile_run(path, check)
                    if rc:
                        problems += 1
                    print("ok" if rc == 0 else "!! FAIL", key, se[-1500:])
                    if check:
                        cache[key] = so
                out = "" if "noout" in attrs else cache.get(key, "")
                if not out and "noout" not in attrs:
                    print("!! no cached output for", key)
            return render(kind, attrs, code, out)

        body.append(BLOCK.sub(sub, text))
    out = "\n".join(body)
    css = open(os.path.join(SRC, "book.css"), encoding="utf-8").read()
    jsdir = os.path.join(SRC, "js")
    js = "\n".join(open(os.path.join(jsdir, f), encoding="utf-8").read() for f in sorted(os.listdir(jsdir)) if f.endswith(".js"))
    qblock = js[js.index("const Q = {"):js.index("/* end Q */")]
    stats = {
        "N_CH": len(re.findall(r'<section class="chapter col" id="ch\d+"', out)),
        "N_BENCH": len(re.findall(r'<div class="bench"', out)),
        "N_QUIZ": len(re.findall(r"\{ q: ", qblock)),
        "N_WORK": len(re.findall(r'<div class="work"', out)),
        "N_EX": len(re.findall(r'<details class="ex"', out)),
        "N_CODE": checks,
    }
    page = shell.replace("{{CSS}}", css).replace("{{JS}}", js.replace("{{N_CH}}", str(stats["N_CH"])))
    page = page.replace("{{CHAPTERS}}", out)
    for k, v in stats.items():
        page = page.replace("{{%s}}" % k, str(v))
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(page)
    if check:
        json.dump(cache, open(OUT_CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("built index.html", stats, "%d bytes" % len(page.encode()))
    # Sanity checks: quiz data, anchors, ids, script references, leftover placeholders
    for q in re.findall(r'data-quiz="(ch\d+)"', page):
        if not re.search(r"\b%s: \[" % q, qblock):
            print("!! missing Q data for", q)
    for href in re.findall(r'href="#([\w-]+)"', page):
        if ('id="%s"' % href) not in page:
            print("!! broken anchor", href)
    ids = re.findall(r'\sid="([^"]+)"', page)
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        print("!! duplicate ids", dup)
    for i in sorted(set(re.findall(r'\$\("#([\w-]+)"\)', js) + re.findall(r'(?:bindRange|status|val|segBind|segGet)\("([\w-]+)"', js))):
        if ('id="%s"' % i) not in page:
            print("!! script refers to missing id", i)
    for tag in ("section", "div", "table", "details", "figure", "svg", "ul", "ol", "p"):
        a, b = len(re.findall(r"<%s[\s>]" % tag, out)), out.count("</%s>" % tag)
        if a != b:
            print("!! unbalanced <%s>: %d open, %d close" % (tag, a, b))
    for ph in sorted(set(re.findall(r"\{\{\w+\}\}", page))):
        print("!! unreplaced placeholder", ph)
    if problems:
        sys.exit(1)


if __name__ == "__main__":
    build(sys.argv[1:])
