"""The fonts have to be able to say everything the site says. (Skipped if fonttools isn't installed.)"""
import base64
import io
import pathlib
import re
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
try:
    from fontTools.ttLib import TTFont
except ImportError:
    TTFont = None


def covered(name):
    return set(TTFont(HERE / f"assets/fonts/{name}.woff2").getBestCmap())


@unittest.skipUnless(TTFont, "needs fonttools and brotli")
class Type(unittest.TestCase):
    def test_every_character_is_in_the_fonts(self):
        fonts = {name: covered(name) for name in ("sans-14", "sans-14-bold", "serif-17", "serif-17-bold", "serif-25-bold")}
        text = "".join(p.read_text() for p in (HERE / "assets/js").glob("*.js") if p.name != "helium.js")
        text += "".join((HERE / p).read_text() for p in ("index.html", "_data/profile.yml", "_data/publications.yml", "_data/talks.yml", "_data/cv.yml"))
        text = re.sub(r"\\u([0-9A-Fa-f]{4})", lambda m: chr(int(m[1], 16)), text)
        odd = {c for c in text if ord(c) > 126}
        for name, has in fonts.items():
            missing = sorted(c for c in odd if ord(c) not in has)
            self.assertEqual(missing, [], f"{name} can't draw these")

    def test_every_character_in_the_posts_too(self):
        faces = re.findall(r"font-family: (\w+);\s[^}]*?base64,([^)]+)\)", (HERE / "assets/css/post.css").read_text())
        self.assertEqual([name for name, _ in faces], ["Charter", "Charter", "Charter", "Courier10"])
        said = set("‘’“”…–—")  # what the quotes, dots and dashes in a post turn into
        for post in (HERE / "_posts").iterdir():
            text = post.read_text().split("---", 2)[2]
            math_and_code = r"{%\s*highlight.*?endhighlight\s*%}|```.*?```|\\\(.*?\\\)|\\\[.*?\\\]|<[^>]*>"
            said |= {c for c in re.sub(math_and_code, "", text, flags=re.S) if ord(c) > 126}
        for name, data in faces:
            has = TTFont(io.BytesIO(base64.b64decode(data))).getBestCmap()
            self.assertEqual(sorted(c for c in said if ord(c) not in has), [], f"{name} can't draw these")


if __name__ == "__main__":
    unittest.main()
