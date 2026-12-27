# joshuagoings.com

A Jekyll site on GitHub Pages. Almost everything on it is read from four files in `_data/`.

| To change | Edit |
| --- | --- |
| Title, front-page text, featured papers, links | `_data/profile.yml` |
| Papers | `_data/publications.yml` (kept up to date for you, see below) |
| Jobs, awards, teaching | `_data/cv.yml` |
| Talks | `_data/talks.yml`, with slides in `assets/` |

Everything in `_posts/` is listed on the Archive page by year, so a new post needs nothing but its Markdown file.

## The front page

An old computer in an empty office. The windows are the site's ordinary pages: each document lives once, in
`_includes/doc/`, and both the page and its window include it. Old posts are fetched from their own address when
opened. So a new paper needs nothing extra; it turns up in the window, on its page, on the CV and on the hallway wall.

The building is a helium atom, and most of what looks like decoration is calculated in the visitor's browser:

- `helium.js` solves the atom in cc-pVTZ, starting from the basis set: integrals by McMurchie-Davidson, Hartree-Fock,
  a change of basis, Davidson for the exact energy, and a Cholesky decomposition of the repulsion. It takes a few tens of
  milliseconds. The floors in the elevator are the orbital energies.
- `light.js` lights the building by Monte Carlo. Walkers leave each lamp, bounce off things until something keeps them,
  and leave light in every box of air that they cross, so there are six pictures of the light, one for each way that a
  surface can face. It runs in a worker, and the first round is on the walls in under a second on most machines.
- `palette.js` picks 256 colors for each floor from the light that falls on it (median cut, in Oklab), and the shader
  dithers everything down to those.
- `atom.js` runs phaseless AFQMC on the same atom, with 48 walkers, for as long as the page is open.

The numbers on the signs in the field take longer than that, so they were calculated beforehand by
`scripts/four_hydrogens.py`.

There is no build step and no library, just the files in `assets/js/`:

| File | What it does |
| --- | --- |
| `main.js` | starts everything, and what happens when nobody's looking |
| `windows.js`, `controls.js`, `scroll.js`, `strip.js` | the desktop: windows, lists, tooltips, scroll bars, the strip along the bottom |
| `back.js` | what the browser's Back and Forward buttons do |
| `programs.js`, `wire.js`, `trail.js` | what's on the computer |
| `clerk.js`, `lookup.js` | the night clerk, and what people call things when they look them up |
| `words.js` | most of what the building says |
| `walk.js` | moving about, and what there is to do on each floor |
| `floors.js`, `props.js`, `field.js`, `small.js` | the rooms, and what's in them |
| `season.js`, `trimmings.js`, `trim.js` | the decorations: when, what, and how they're made (see below) |
| `hall.js`, `shaders.js`, `paint.js` | the engine (WebGL 2), and every surface in the place |
| `light.js`, `palette.js` | the light, and the colors |
| `helium.js`, `atom.js` | the atom, and the calculation behind the wallpaper |
| `sound.js` | every sound, made on the spot |
| `memory.js`, `dom.js`, `filter.js` | what it remembers about a visitor (only on their machine), and small helpers |
| `equations.js` | MathJax, fetched only for posts that need it (the one script loaded from elsewhere) |

The styles are `type.css` (type, colors, buttons and documents, shared by every page), `office.css` (the front page),
`page.css` (all the others, and the printed CV) and `post.css` (the archived posts). `faces.css` is the main sizes of
type, written out by `scripts/make_type.py` so that no page is ever drawn without its words.

Nothing is scaled: the icons, pointers and patterns are drawn pixel by pixel by `scripts/make_icons.py`, and the type is
the X11 screen fonts of the 1980s, turned into webfonts by `scripts/make_type.py`, at exactly one font pixel to one CSS
pixel. So use each font only at the size in its name.

The posts are the exception, because they're for reading: they're in smooth type from the same X11 collection, Charter,
with Courier for the code. The colors of the code are those of IDLE, the editor that comes with Python.

If a browser can't draw the hallway, the desktop still works. With no JavaScript, the icons are plain links.

## The holidays

Decorations go up and come down by themselves, by the visitor's own clock. `_includes/almanac.js` says which, before the page
is drawn; most of the year it's none. Anybody can pick others, or none, in the Display window, which is also the way to look
at them all. The field outside goes by the time of year (in the southern hemisphere, by the time of year there).

To add one, give it

1. its dates, as a line in `_includes/almanac.js`,
2. an entry in `assets/js/season.js`: what the notices say, what hangs in the hallway, and what the balloon looks like,
3. title bars and something for the Lost & Found icon, in `HOLIDAYS` in `scripts/make_icons.py`, and then run that.

The tests check that every holiday has all three and that nothing's hung in mid-air. Lunar New Year, Diwali and Hanukkah go by
the moon, so their dates are written out (Diwali until 2035, the others until 2050), and a test fails when they run out.

## What happens on its own

`.github/workflows/refresh.yml` runs every Monday. It compares the publication list with what
[OpenAlex](https://openalex.org) has under my ORCID and, if something is new, opens a pull request: new papers,
preprints that came out in a journal, DOIs that stopped resolving. Merging it updates the
front page, the Papers page, and the CV. Once a month it records the date shown in the footer.

`.github/workflows/site.yml` builds the site on every push, prints `/cv/` to `assets/CV.pdf`, checks that the
hallway draws, that no link is dead and that every address from the old site still works, and only then publishes.

## One-time setup

1. Settings, Pages, Source: choose "GitHub Actions".
2. Settings, Actions, General, Workflow permissions: tick "Allow GitHub Actions to create and approve pull requests".

## Working on it

```
bundle exec jekyll serve
python3 scripts/refresh.py                      # what would the Monday job do?
python3 -m unittest discover tests              # the Monday job, and whether the fonts can say everything
node --test tests/*.test.mjs                    # helium against PySCF, the light, the holidays, the clerk, and Back
scripts/check_front.sh _site                    # does the front page draw, with every paper?
```
