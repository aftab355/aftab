# Snake charmer (`/python/`)

A three-day Python course you play: 38 short lessons and 7 boss fights, from
variables to pandas and matplotlib. Static files, no build step.

- `engine.js`: the Python runner. Pyodide in a Web Worker, plus the code that
  runs, traces, explains and marks the learner's program.
- `lessons-1.js` to `lessons-3.js`: the course, one file per day. The format
  is described at the top of `lessons-1.js`.
- `app.js`, `style.css`, `sprites.js`: the map, lesson view, terminal and bosses.

Python, pandas and matplotlib load from jsDelivr, so the page needs the
internet. Progress is kept in this browser's localStorage under
`snake-charmer-v1`; the Backup button moves it between devices. Lesson ids
(`v1`, `b3`, ...) are the save keys, so never reuse or rename one.

## Tests

`python3 test/check_lessons.py` (needs pandas and matplotlib) proves that every
reference solution passes, every starter fails, and every example runs. Run it
after changing a lesson.

`node test/standalone.mjs out.html` writes the app as a single file.
