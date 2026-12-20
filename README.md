# Whitelake 3.1 — Mongolian Phrase Match

Mobile-first standalone Mongolian quiz, revised from Whitelake 3.0. All
translations and phonetics come exclusively from the reviewed phrase bank.
No third-party assets, libraries, plugins, APIs or build commands are required.

## GitHub Pages

1. Extract the ZIP.
2. Upload its contents to the existing repository's publishing folder (usually
   the root of the main branch), with `index.html` at that level.
3. Overwrite any existing `index.html`, `styles.css`, `game.js`, `data.js`
   and `README.md`. If upgrading directly from Whitelake 2.0, delete obsolete
   `data.txt` and `resources.html` from GitHub as well; uploading does not
   automatically delete old files.
4. Open the existing GitHub Pages URL (reload if you see a cached older version).
   The extracted files can also be used directly in a browser.

## Games

| Game | Number of phrases |
| --- | ---: |
| Where... | 40 |
| Who... | 23 |
| What... | 44 |
| When... | 39 |
| How... | 46 |
| I like... | 7 |
| Are you... | 10 |
| Let's... | 25 |
| X is ... | 29 |
| Outings | 44 |
| Everyday tasks | 24 |
| Feelings | 17 |
| I'm... | 48 |
| I want... | 13 |

Grouping follows the original Whitelake 3.0 definitions, except:
- Other has been removed from the menu.
- I'm... and I want... include all matching source rows across categories.
- Everyday tasks and Feelings exclude phrases covered by either new game.
- Outings includes every translated row in its source category, including 9
  Let's... phrases and 4 I'm... phrases also assigned to their prefix games.

There are 396 unique playable source rows in the 14 games (409 game entries
including the Outings overlap). The 206 remaining complete source rows remain
intact in data.js but are not used in gameplay or the game-specific data viewer.
As in 3.0, E449, "The view is amazing.", is excluded because both its
Mongolian and phonetic fields are blank in the supplied CSV.

## Gameplay

- Each game plays every phrase in its group once, in shuffled order.
- Each question offers three randomized, distinct answers from that game's
  own phrase group, with Cyrillic and reviewed phonetics.
- Correct choices are highlighted green for 1 second.
- Incorrect selections are highlighted red, with the correct choice green,
  for 1.5 seconds.
- The game advances automatically and shows the score only at the end.
- Data at the top right opens a sandboxed iframe containing all English
  prompts, Mongolian Cyrillic, phonetics, source IDs and source categories for
  the current group. The X closes the viewer and returns to the same quiz
  state. A running feedback timer pauses while the data is open.
- The two-column, seven-row menu and quiz fit a single typical iPhone portrait
  viewport. Only the data viewer scrolls vertically as necessary.
- Keyboard keys 1–3 select the corresponding answer on a desktop.

The game logic, generated iframe contents, timing, scoring and group
membership were tested automatically. Physical iPhone Safari testing was not
available during development.
