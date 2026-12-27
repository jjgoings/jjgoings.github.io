#!/usr/bin/env python3
"""Checks a built site before it goes out: python scripts/check_site.py _site

  - every link, picture and #place inside the site exists
  - every picture has a description (or says that it's decoration, with an empty one)
  - every post's heading reads the same as its title
  - every address the old site had still answers
"""
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

HOST = "joshuagoings.com"
OLD = Path(__file__).parent.parent / "tests/old-addresses.txt"


class Page(HTMLParser):
    """What a page points at, and what can be pointed at in it."""

    def __init__(self, html):
        super().__init__()
        self.refs, self.places, self.unlabeled = [], set(), []
        self.title, self.heading, self.in_heading = None, "", False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.refs += [a[k] for k in ("href", "src") if a.get(k)]
        self.places |= {a[k] for k in ("id", "name") if a.get(k)}
        if tag == "img" and "alt" not in a:
            self.unlabeled.append(a.get("src"))
        if "data-title" in a:
            self.title = a["data-title"]
        self.in_heading = self.in_heading or (tag == "h1" and not self.heading)

    def handle_endtag(self, tag):
        self.in_heading = self.in_heading and tag != "h1"

    def handle_data(self, data):
        if self.in_heading:
            self.heading += data


def words(text):
    return " ".join((text or "").split())


def check(site):
    """Returns the pages, the old addresses, and a list of what's wrong."""
    pages = {}
    for file in site.rglob("*.html"):
        address = "/" + str(file.relative_to(site)).replace("index.html", "")
        pages[address] = Page(file.read_text(errors="replace"))

    def exists(path):
        file = site / unquote(path).lstrip("/")
        return file.is_file() or (file / "index.html").is_file() or file.with_name(file.name + ".html").is_file()

    wrong = []
    for address, page in pages.items():
        for ref in page.refs:
            url = urlsplit(ref)
            if url.scheme not in ("", "http", "https") or url.netloc not in ("", HOST):
                continue
            path = url.path or address
            if not path.startswith("/"):
                path = f"{address.rsplit('/', 1)[0]}/{path}"
            if not exists(path):
                wrong.append(f"{address} links to {ref}, which isn't there")
            # on the front page, #papers and the rest open windows, which only exist once it's running
            elif url.fragment and path != "/" and path in pages and url.fragment not in pages[path].places:
                wrong.append(f"{address} links to {ref}, and that page has no such place in it")
        wrong += [f"{address} has a picture with no description: {src}" for src in page.unlabeled]
        if page.title and words(page.title) != words(page.heading):
            wrong.append(f"{address} is called {words(page.title)!r} but its heading reads {words(page.heading)!r}")

    old = [line.strip() for line in OLD.read_text().splitlines() if line.strip()]
    wrong += [f"{address} worked on the old site and doesn't here" for address in old if not exists(address)]
    return pages, old, sorted(set(wrong))


if __name__ == "__main__":
    pages, old, wrong = check(Path(sys.argv[1] if len(sys.argv) > 1 else "_site"))
    print(f"{len(pages)} pages, {len(old)} old addresses, {len(wrong)} problems")
    print("\n".join(wrong))
    sys.exit(bool(wrong))
