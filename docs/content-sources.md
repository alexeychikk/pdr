# Content sources and licenses

## Texts

Rule texts, sign and marking descriptions and signal meanings are the official text of the
Rules of the Road of Ukraine (Cabinet of Ministers resolution No. 1306 of 2001, as amended), taken
from https://pdr.infotech.gov.ua/theory/road-signs, `/theory/road-markings` and
`/theory/rules/8`. Official documents are not objects of copyright under Ukrainian copyright law. Inline links of the source were converted to refs (`sign:`,
`mark:`, `p:`, `sec:`); obvious typos of the source were corrected. Marking names the source
leaves generic ("Розмітка 1.3") are short descriptive names written for this project.

`rules` of a catalog entry lists the rule points whose text names the sign or marking, plus the
rules sections where it matters most (e.g. priority signs → `sec:16`). Point refs are kept at
point level (`p:12.9`, not sub-items).

## Images

| Set                                                            | Source                                                                                                                                                 | License                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| `media/signs/*.svg` (367 of 369)                               | Wikimedia Commons, [SVG road signs of Ukraine](https://commons.wikimedia.org/wiki/Category:SVG_road_signs_in_Ukraine), files `UA road sign <code>.svg` | Public domain, except the files listed below |
| `media/signs/5.66.svg`, `media/signs/7.30.svg`                 | Drawn for this project (no Commons file exists)                                                                                                        | CC0                                          |
| `media/markings/*.svg`                                         | Drawn for this project as schematic illustrations of section 34                                                                                        | CC0                                          |
| `media/signals/*.svg` (traffic lights, `regulator-*` gestures) | Drawn for this project from points 8.7–8.9                                                                                                             | CC0                                          |

Signs 1.6 and 1.7 use the Commons files `UA road sign 1.6 (1991–2021).svg` /
`1.7 (1991–2021).svg`: Commons has no newer version.

Files that are not public domain (attribution required; CC BY-SA files stay under CC BY-SA 4.0)
are listed in `src/content/data/attributions.json` — sign code, Commons file title, author and
license — and shown in the app on the «Джерела та ліцензії» page (`/sources`, linked from
Settings). That file is the only list: add an entry there for every new file that is not public
domain; `pnpm content:validate` checks that each sign exists in the catalog and each license is
declared.

## Updating

Optimize any added or edited SVG with `pnpm media:optimize` (SVGO, `svgo.config.mjs`), then run
`pnpm content:validate` and `pnpm test` (`src/content/data/catalog/catalogs.test.ts` checks the
number of entries per group against the official lists and the total media size).
