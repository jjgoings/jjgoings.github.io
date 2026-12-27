"""python3 -m unittest discover tests"""
import http.server, json, sys, threading, unittest
from pathlib import Path

import yaml

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "scripts"))
import refresh as R

FIX = HERE / "fixtures"
LIVE = (FIX / "live-site-2026-12-21.yml").read_text()   # the list as it stood on the old site
NOW = (FIX / "caught-up-2026-12-21.yml").read_text()     # what it should have become; frozen, so new papers can't break this


class Replay(unittest.TestCase):
    def setUp(self):
        self.web = R.Web(FIX)

    def test_catches_the_old_site_up(self):
        text, r = R.refresh(LIVE, self.web)
        self.assertEqual([len(r[k]) for k in ("added", "published", "fixed", "maybe")], [3, 1, 1, 1])
        got, want = ({p["doi"].lower(): p for p in yaml.safe_load(t)} for t in (text, NOW))
        self.assertEqual(set(got), set(want))
        for doi in ("10.48550/arxiv.2612.29365", "10.48550/arxiv.2611.08129", "10.48550/arxiv.2610.03103", "10.1103/n1tf-8kr7"):
            for key in ("title", "authors", "venue", "date", "kind", "topics"):
                self.assertEqual(got[doi][key], want[doi][key], (doi, key))

    def test_second_run_is_quiet(self):
        once, _ = R.refresh(LIVE, self.web)
        twice, r = R.refresh(once, self.web)
        self.assertEqual(once, twice)
        self.assertFalse(r["added"] or r["published"] or r["fixed"])

    def test_caught_up_list_needs_nothing(self):
        text, _ = R.refresh(NOW, self.web)
        self.assertEqual(text, NOW)

    def test_hand_edits_survive(self):
        edited = LIVE.replace('note: "Editors’ Pick"', 'note: "Editors’ Pick"  # do not lose me')
        self.assertIn("# do not lose me", R.refresh(edited, self.web)[0])

    def test_rejected_papers_stay_rejected(self):
        _, r = R.refresh(LIVE, self.web, skip=["10.48550/arXiv.2612.29365", "10.1021/acs.jpca.6b10093"])
        self.assertEqual((len(r["added"]), len(r["maybe"])), (2, 0))


class Names(unittest.TestCase):
    def test_initials(self):
        for full, short in {"Joshua J. Goings": "J. J. Goings", "Yu-Ping Lin": "Y.-P. Lin", "Yvette de Sereville": "Y. de Sereville", "Cedric Yen-Yu Lin": "C. Y.-Y. Lin"}.items():
            self.assertEqual(R.short_name(full), short)

    def test_titles(self):
        for a, b in {
            "Reinforcement Learning Configuration Interaction": "Reinforcement learning configuration interaction",
            "Toward scalable quantum Monte Carlo: The role of trial states": "Toward scalable quantum Monte Carlo: The role of trial states",
            "Quantum-Classical Auxiliary-Field Quantum Monte Carlo on IonQ Forte with GPUs": "Quantum-classical auxiliary-field quantum Monte Carlo on IonQ Forte with GPUs",
        }.items():
            self.assertEqual(R.sentence_case(a), b)


class OverTheNetwork(unittest.TestCase):
    """Same comparison, through real HTTP requests to a local stand-in for the three services."""

    def test_live_code_path(self):
        dead = json.loads((FIX / "unregistered-dois.json").read_text())

        class Fake(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                path = self.path.split("?")[0]
                if path == "/works":
                    code, body = (200, (FIX / "openalex.json").read_bytes()) if R.ORCID in self.path else (400, b"{}")
                elif path.startswith("/works/"):
                    f = FIX / f"crossref-{R.slug(path[7:])}.json"
                    code, body = (200, f.read_bytes()) if f.exists() else (404, b"Resource not found.")
                else:
                    gone = path.split("/api/handles/")[1].lower() in dead
                    code, body = (404, b'{"responseCode":100}') if gone else (200, b'{"responseCode":1}')
                self.send_response(code)
                self.send_header("content-type", "text/plain" if body.startswith(b"Res") else "application/json")
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *a): pass

        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fake)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{srv.server_port}"
        import os
        os.environ.update(OPENALEX_URL=url, CROSSREF_URL=url, DOI_URL=url, no_proxy="127.0.0.1", NO_PROXY="127.0.0.1")
        try:
            self.assertEqual(R.refresh(LIVE, R.Web())[0], R.refresh(LIVE, R.Web(FIX))[0])
        finally:
            srv.shutdown(); srv.server_close()


if __name__ == "__main__":
    unittest.main()
