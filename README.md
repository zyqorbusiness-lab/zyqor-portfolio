# Zyqor Studio portfolio: liquid jelly edition

Static site in `site/`, deployed by Vercel (`vercel.json`). The previous version is in
the private repo `zyqor-portfolio-backup`.

## Run on a PC
`npm run build`, then `./run.sh` (or `run.bat`), Java 17+, open http://localhost:8080.

## Where to edit
| What | File |
| --- | --- |
| Text, projects, links | `site/index.html` |
| Project videos, posters, photo | `site/media/` |
| Galleries, Lab ring, golden drops | `site/js/showcase.js` |
| Sections and layouts | `site/js/main.js`, `site/css/` |
| Character, opening, jelly look | `site/js/shapes.js`, `intro.js`, `shader.js` |

Add `?nointro` to the address to skip the opening.
