#!/usr/bin/env python3
"""Compare _data/publications.yml with the public record and fix what has drifted.

Asks OpenAlex for everything filed under Josh's ORCID, then:
  * adds papers the site doesn't have,
  * turns a preprint into the journal version once it comes out,
  * replaces DOIs that don't resolve,
  * mentions, without adding, anything it isn't sure belongs.

It never touches a line it has no reason to change, so hand edits survive.
Run it with no arguments to see what it would do; --write edits the file.

    python3 scripts/refresh.py
    python3 scripts/refresh.py --write --summary pr.md
    python3 scripts/refresh.py --replay tests/fixtures      # no network
"""
import argparse, difflib, json, os, re, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
ORCID = "0000-0002-2817-1966"
WANTED = {"article", "review", "preprint", "letter", "book-chapter", "conference-paper", "proceedings-article"}
ASK = {"editorial", "erratum", "report", "book", "other"}          # mentioned, never added
JOURNALS = {
    "ACS Central Science": "ACS Cent. Sci.", "Chemical Science": "Chem. Sci.",
    "Journal of Chemical Information and Modeling": "J. Chem. Inf. Model.",
    "Journal of Chemical Theory and Computation": "J. Chem. Theory Comput.",
    "Journal of the American Chemical Society": "J. Am. Chem. Soc.",
    "Nature Communications": "Nat. Commun.", "npj Quantum Information": "npj Quantum Inf.",
    "Physical Review A": "Phys. Rev. A", "Physical Review Research": "Phys. Rev. Research",
    "PRX Quantum": "PRX Quantum", "Proceedings of the National Academy of Sciences": "PNAS",
    "The Journal of Chemical Physics": "J. Chem. Phys.",
    "The Journal of Physical Chemistry Letters": "J. Phys. Chem. Lett.",
}
HINTS = {
    "quantum": r"quantum comput|quantum-classical|trapped.ion|qubit|shadow|VQE|eigensolver|quantum algorithm|quantum benchmark",
    "ml": r"machine learning|reinforcement|neural|transformer",
    "protons": r"proton|photoreceptor|flavin",
    "electrons": r"time-dependent|excited|real-time|coupled.cluster|Hartree-Fock",
}


# ---------- the outside world ----------

class Web:
    """Fetches JSON, or replays saved answers so the logic can be tested offline."""

    def __init__(self, replay=None):
        self.replay = Path(replay) if replay else None

    def get(self, url, name):
        if self.replay:
            f = self.replay / name
            return json.loads(f.read_text()) if f.exists() else None
        req = urllib.request.Request(url, headers={"User-Agent": "joshuagoings.com refresh (https://joshuagoings.com)"})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return json.loads(e.read() or b"null") if "json" in e.headers.get("content-type", "") else None
            raise

    def works(self):
        base = os.environ.get("OPENALEX_URL", "https://api.openalex.org")
        q = {"filter": f"author.orcid:{ORCID}", "per-page": 100, "sort": "publication_date:desc",
             "select": "doi,title,publication_date,type,primary_location,biblio,authorships"}
        if os.environ.get("OPENALEX_API_KEY"):
            q["api_key"] = os.environ["OPENALEX_API_KEY"]
        data = self.get(f"{base}/works?{urllib.parse.urlencode(q)}", "openalex.json")
        if not data or "results" not in data:
            sys.exit("OpenAlex didn't return a list of works; leaving the site alone.")
        return data["results"]

    def crossref(self, doi):
        base = os.environ.get("CROSSREF_URL", "https://api.crossref.org")
        data = self.get(f"{base}/works/{urllib.parse.quote(doi, safe='/')}", f"crossref-{slug(doi)}.json")
        return data["message"] if data else None

    def resolves(self, doi):
        base = os.environ.get("DOI_URL", "https://doi.org")
        if self.replay:
            return doi.lower() not in json.loads((self.replay / "unregistered-dois.json").read_text())
        data = self.get(f"{base}/api/handles/{urllib.parse.quote(doi, safe='/')}", "")
        return bool(data) and data.get("responseCode") == 1


# ---------- small helpers ----------

slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
bare = lambda doi: re.sub(r"^https?://(dx\.)?doi\.org/", "", doi or "").lower()
is_arxiv = lambda doi: bare(doi).startswith("10.48550/arxiv.")
plain = lambda t: re.sub(r"[^a-z0-9]+", " ", t.lower().replace("₂", "2").replace("⁺", "+").replace("‐", "-")).strip()


def same(a, b):
    a, b = plain(a), plain(b)
    return a == b or difflib.SequenceMatcher(None, a, b).ratio() > 0.93


def short_name(full):
    """Joshua J. Goings -> J. J. Goings; June-Koo Kevin Rhee -> J.-K. K. Rhee; Yvette de Sereville -> Y. de Sereville"""
    parts = full.replace(".", " ").split()
    cut = next((i for i, w in enumerate(parts[1:-1], 1) if w in {"de", "von", "van", "der", "den", "di", "la"}), len(parts) - 1)
    first = " ".join("-".join(p[0].upper() + "." for p in w.split("-") if p) for w in parts[:cut])
    return f"{first} {' '.join(parts[cut:])}".strip()


def quote(s):
    return '"' + s.replace('"', '\\"') + '"'


NAMES = """Monte Carlo Hartree Fock Ehrenfest Dirac Magnus Chebyshev Gaussian Davidson Green Bayesian Markov Coulomb
Rydberg Fermi Hubbard Ising Pauli Clifford Trotter Krylov Lanczos Newton Slater Jastrow Born Oppenheimer Kohn Sham
Cholesky Thouless Suzuki Miyaura Hamiltonian Hamiltonians Python Forte Aria Tempo""".split()


def sentence_case(title):
    """Index titles often arrive In Title Case; the site uses sentence case. Names, acronyms, and formulas keep theirs."""
    words = [w for w in re.findall(r"[A-Za-z][A-Za-z']+", title) if len(w) > 3]
    if sum(w[0].isupper() for w in words) < 0.6 * max(1, len(words)):
        return title                                # already sentence case

    def fix(m):
        w = m.group()
        start = m.start() == 0 or title[: m.start()].rstrip().endswith((":", "?", "."))
        return w if start or w in NAMES or not w[1:].islower() and len(w) > 1 else w.lower()
    return re.sub(r"[A-Za-z][A-Za-z0-9']*", fix, title)


def topics(title):
    return [t for t, pat in HINTS.items() if re.search(pat, title, re.I)][:2]


def entry(work, web, keep=None):
    """One block of YAML for a work; keep holds fields to carry over from a preprint entry."""
    doi, keep = bare(work["doi"]), keep or {}
    title = keep.get("title") or sentence_case(" ".join(work["title"].split()))
    authors = keep.get("authors") or [short_name(a.get("raw_author_name") or a["author"]["display_name"]) for a in work["authorships"]]
    lines = [f"- title: {quote(title)}", f"  authors: [{', '.join(authors)}]"]
    if is_arxiv(doi):
        num = doi.split("arxiv.")[1]
        lines += ["  venue: arXiv", f'  arxiv: "{num}"', f"  date: {work['publication_date']}",
                  f"  doi: 10.48550/arXiv.{num}", "  kind: preprint"]
    else:
        source = ((work.get("primary_location") or {}).get("source") or {}).get("display_name") or ""
        x, b = web.crossref(doi) or {}, work.get("biblio") or {}
        venue = JOURNALS.get(source) or (x.get("short-container-title") or [source])[0] or source
        where = x.get("article-number") or (x.get("page") or "").replace("-", "–") or b.get("first_page") or ""
        ref = ", ".join(v for v in (x.get("volume") or b.get("volume"), where) if v)
        day = (x.get("published") or {}).get("date-parts", [[None]])[0]
        date = "-".join(f"{v:02d}" for v in (day + [1, 1])[:3]) if day and day[0] else work["publication_date"]
        lines += [f"  venue: {venue}", f"  ref: {quote(ref)}", f"  date: {date}", f"  doi: {doi}", "  kind: article"]
        if keep.get("arxiv"):
            lines.append(f'  arxiv: "{keep["arxiv"]}"')
    lines.append(f"  topics: [{', '.join(keep.get('topics') or topics(title))}]")
    return "\n".join(lines)


# ---------- the comparison ----------

def refresh(text, web, skip=()):
    head, *blocks = re.split(r"\n\n(?=- title:)", text.rstrip("\n"))
    rows = [{"text": b, **yaml.safe_load(b)[0]} for b in blocks]
    added, published, fixed, maybe = [], [], [], []
    works = [w for w in web.works() if w.get("title") and w.get("doi")]

    for r in rows:                                  # 1. DOIs that go nowhere
        if r["kind"] == "preprint" or web.resolves(r["doi"]):
            continue
        hit = next((w for w in works if same(w["title"], r["title"]) and not is_arxiv(w["doi"])), None)
        if hit:
            r["text"] = r["text"].replace(f"doi: {r['doi']}", f"doi: {bare(hit['doi'])}")
            fixed.append((r["title"], r["doi"], bare(hit["doi"])))
            r["doi"] = bare(hit["doi"])
        else:
            maybe.append((r["title"], f"its DOI, {r['doi']}, doesn't resolve and I couldn't find the right one"))

    known = {bare(r["doi"]) for r in rows} | {f"10.48550/arxiv.{r['arxiv']}" for r in rows if r.get("arxiv")} | {bare(s) for s in skip}
    for w in works:                                 # 2. anything the site doesn't have
        doi = bare(w["doi"])
        if doi in known:
            continue
        twin = next((r for r in rows if same(r["title"], w["title"])), None)
        if twin and twin["kind"] == "preprint" and not is_arxiv(doi) and w["type"] in WANTED:
            twin["text"] = entry(w, web, keep=twin)
            fresh = yaml.safe_load(twin["text"])[0]
            twin.update(fresh)
            published.append((twin["title"], f"{fresh['venue']} {str(fresh['date'])[:4]}, {fresh['ref']}"))
        elif twin:
            continue                                # the preprint of something already listed
        elif w["type"] in WANTED:
            block = entry(w, web)
            rows.append({"text": block, **yaml.safe_load(block)[0]})
            added.append((rows[-1]["title"], "arXiv" if is_arxiv(doi) else rows[-1]["venue"], str(rows[-1]["date"]), rows[-1]["topics"]))
        elif w["type"] in ASK:
            maybe.append((w["title"], f"filed as an {w['type']} (https://doi.org/{doi})"))
        known.add(doi)

    if not (added or published or fixed):
        new = text
    else:
        rows.sort(key=lambda r: str(r["date"]), reverse=True)   # stable, so equal dates keep their order
        new = "\n\n".join([head] + [r["text"] for r in rows]) + "\n"
    return new, dict(added=added, published=published, fixed=fixed, maybe=maybe, total=len(rows))


def report(r):
    n = lambda k, one, many: f"{len(r[k])} {one if len(r[k]) == 1 else many}" if r[k] else ""
    parts = [p for p in (n("added", "new paper", "new papers"), n("published", "preprint now published", "preprints now published"),
                         n("fixed", "dead link fixed", "dead links fixed")) if p]
    title = "Publications: " + ", ".join(parts) if parts else "Publications: nothing new"
    out = [title, ""]
    if r["added"]:
        out += ["**Added**", ""] + [f"- {t} ({v}, {d[:7]}). Topic: {', '.join(k) or 'none guessed, please add one'}." for t, v, d, k in r["added"]] + [""]
    if r["published"]:
        out += ["**Preprint to journal**", ""] + [f"- {t}: now {v}. The arXiv link stays." for t, v in r["published"]] + [""]
    if r["fixed"]:
        out += ["**Dead link**", ""] + [f"- {t}: `{a}` doesn't exist, `{b}` does." for t, a, b in r["fixed"]] + [""]
    if r["maybe"]:
        out += ["**Not added, worth a look**", ""] + [f"- {t}: {why}." for t, why in r["maybe"]] + [""]
    if parts:
        out += [f"The list goes to {r['total']}. Merging this hangs it in the hallway and updates the Papers page and the CV (web and PDF).", "",
                "Not yours? Add its DOI to `_data/not_mine.yml` and it won't be suggested again."]
    return "\n".join(out).rstrip() + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true", help="edit the file instead of only reporting")
    ap.add_argument("--summary", help="also write the report to this file")
    ap.add_argument("--replay", help="read saved responses from this folder instead of the network")
    ap.add_argument("--file", default=ROOT / "_data/publications.yml", type=Path)
    a = ap.parse_args()
    skip_file = ROOT / "_data/not_mine.yml"
    skip = yaml.safe_load(skip_file.read_text()) or [] if skip_file.exists() else []
    text = a.file.read_text()
    new, result = refresh(text, Web(a.replay), skip)
    summary = report(result)
    print(summary, end="")
    if a.summary:
        Path(a.summary).write_text(summary)
    if a.write and new != text:
        a.file.write_text(new)


if __name__ == "__main__":
    main()
