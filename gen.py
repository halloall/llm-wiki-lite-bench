"""gen.py DEST PAGES: synthetic wiki. Deterministic."""
import random, sys, subprocess
from pathlib import Path
dest, n = Path(sys.argv[1]), int(sys.argv[2])
r = random.Random(1); W = [l for l in "model data graph agent source memory index search vector page link wiki method paper result claim evidence limit token cluster edge node score rank merge query answer note idea topic".split()]
F = ["concepts"]*5 + ["entities"]*3 + ["sources"]*3 + ["comparisons","synthesis","queries"]
ns = max(3, n//4)
raw = dest/"raw"; raw.mkdir(parents=True)
for i in range(ns): (raw/f"paper-{i}.md").write_text("https://example.com\n" + " ".join(r.choices(W, k=400)))
ids = [(r.choice(F), f"page-{i}") for i in range(n)]
def s(k): return " ".join(r.choices(W, k=k)).capitalize() + "."
for i,(f,name) in enumerate(ids):
    # links: a few hubs (popular pages), mostly nearby pages
    ls = {ids[int(n*r.random()**4)][1] for _ in range(3)} | {ids[max(0,min(n-1,i+r.randint(-15,15)))][1] for _ in range(6)}
    src = {f"paper-{int(ns*r.random()**2)}.md" for _ in range(r.randint(1,3))}
    body = "\n\n".join([f"## {s(3)}\n\n{s(60)} [[{l}]] {s(20)} **bold** `code` $x^2$" for l in sorted(ls)] + ["| a | b |\n|---|---|\n" + "\n".join(f"| {s(3)} | {s(3)} |" for _ in range(6))])
    if i % 50 == 7: body += f"\n\n[[no-such-page-{i}]]"
    p = dest/"wiki"/f/f"{name}.md"; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(f'---\ntitle: "{s(3)} {i}"\nsummary: {s(12)}\nsources: [{", ".join(sorted(src))}]\ntags: [{r.choice(W)}]\n---\n\n{body}\n')
(dest/"wiki"/"overview.md").write_text("# Big\n\nHome [[page-1]]\n"); (dest/"wiki"/"log.md").write_text("# Log\n")
g = lambda *a: subprocess.run(["git","-C",str(dest),"-c","user.name=b","-c","user.email=b@example.com",*a],check=True,stdout=subprocess.DEVNULL)
g("init","-qb","main"); g("add","."); g("commit","-qm","init")
for c in range(int(sys.argv[3]) if len(sys.argv)>3 else 0):
    for f,name in r.sample(ids, 8):
        with open(dest/"wiki"/f/f"{name}.md","a") as h: h.write(f"\n{s(15)}\n")
    g("commit","-qam",f"c{c}")
