# Brainbreak — research brief

What the best brain-game products do, which mechanics they share, and the decisions this build takes from them.
Mechanics are reused; names, artwork, copy and code are original.

## 1. Products studied

| Product | Format | What makes it work |
|---|---|---|
| Lumosity (40+ games, 5 skill areas) | 45–90 s sessions adapted from lab tasks; a daily workout of 3 games | One rule per game, adaptive difficulty inside a session, instant feedback, a score you can beat tomorrow |
| Matiks | 60 s mental-math sprints and 1v1 duels, streaks, rating | No “submit” button: the next problem appears the moment the answer is right. Speed is the whole game |
| LinkedIn Games (Queens, Tango, Zip, Wend, Mini Sudoku) | One seeded puzzle per day, same for everyone | Small boards solvable in 1–5 min, pure logic (unique solution), timer, undo/hint, shareable result |
| NYT Games | Daily puzzles, streaks | A daily ritual, calm editorial design, results you can share without spoilers |

## 2. Games and the research task behind each

| Game | Skill | Lab task / origin | Mechanic |
|---|---|---|---|
| Switchyard | Divided attention | Multiple-object tracking, task switching | Flip switches so each coloured train reaches its station |
| Afterimage | Spatial memory | Corsi block / visual span | Tiles flash, then recall their positions; grid grows with success |
| Echo | Processing speed | 1-back | Does this shape match the previous one? |
| Ink | Inhibition | Stroop (1935) | Does the left word’s meaning match the right word’s ink? |
| Flock | Selective attention | Eriksen flanker (1974) | Which way is the centre bird heading? |
| Sprint | Arithmetic fluency | Timed arithmetic, Matiks-style | 60 s; adaptive levels; auto-advance on correct |
| Crowns | Logic | N-queens with regions | One crown per row, column and colour; crowns never touch |
| Halves | Logic | Binairo / Takuzu | Balance two symbols per row and column with = and × clues |
| Thread | Planning | Hamiltonian path | One line through every cell, hitting numbers in order |
| Meander | Words | Word search with bending words (LinkedIn Wend) | Hidden words wind through the grid; together they use every tile once |
| Sixes | Logic | 6×6 sudoku (LinkedIn Mini Sudoku) | 1–6 in every row, column and 2×3 box |
| Quilt | Spatial | Shikaku (LinkedIn Patches) | Cut the grid into rectangles; each holds one clue giving its shape and/or size |

## 3. Honest framing

The FTC settled with Lumosity in 2016 over unsupported claims that games improve real-world performance.
Research shows people get better at the trained task; far transfer is weak. Brainbreak makes **no health or IQ claims**:
it offers short, well-made games and tracks your own scores.

## 4. Design rules taken from the taste skill (Leonxlnx/taste-skill)

- **One system**: one card style, one button pair, one radius scale, one type pairing.
- **Palette** “poster-chapters”: bone `#e6e0d2`, ink `#1a1a1a`, muted `#5f5b52`, flat fields coral `#ed4b44`, green `#18bc42`, yellow `#f2c21a`. Blue added only for game pieces. No violet.
- **Type** “gabarito”: Gabarito for display, Figtree for text — the pairing listed for consumer apps and casual games. Self-hosted.
- **Motion**: buttons step up 1px on hover (150 ms) and press 1px below rest at 90 ms; cards lift 2px; one ease `cubic-bezier(.2,.8,.2,1)`. No scroll fades, no tilt. Everything rests under `prefers-reduced-motion`.
- **Access**: 44px tap targets, visible focus ring, keyboard controls for every game, shapes on every colour so colour-blind players can play.
- **Copy**: plain, short, a verb and an object on every button.

## 5. Product decisions

- **Daily workout**: 3 training games picked from different skills, the same set for everyone on a given date.
- **Daily puzzles**: Crowns, Halves, Thread, Meander, Sixes and Quilt are seeded by date with a puzzle number. Practice puzzles are numbered (#1, #2, ...) and never repeat.
- **Never lose progress**: a puzzle in progress (board, timer, hints) is saved; leaving and coming back offers Continue.
- **Considered but not built**: NYT Connections, Strands and Wordle-style games need hand-written daily content or a large dictionary; every Brainbreak puzzle is generated and verified to have one answer.
- **Streak** counts days with at least one finished game or puzzle.
- **Stats** stay in the browser (localStorage). No accounts, no tracking.
- **Fair reaction time** (Switchyard): trains leave a corner tunnel and run a long lead-in in plain view before the first switch, and start slow; speed rises over the game.
- **Static site**: plain HTML, CSS and ES modules, no build step, works offline once loaded.

## 6. Multiplayer: why challenge links with ghost races

| Option | What players get | Fits static hosting? |
|---|---|---|
| Real-time rooms (Matiks duels) | Live opponent, countdown together | Needs a WebSocket server; the site is static files only (no server code, no database). Colleagues are rarely free at the same second. |
| Async compare (LinkedIn Games, NYT, Wordle) | Same puzzle, compare later | Works anywhere; spreads through chat. No feeling of playing *against* someone. |
| **Challenge links + ghost race (chosen)** | Same seeded round; the challenger's run races you live second by second; leaderboard travels back in the link | Runs on any static host as-is; nothing leaves the browser except the link people choose to share. |

- Every round has a seed; game logic draws only from it (cosmetics use their own randomness), so a link replays the identical round: same shapes, sums, maps and train order.
- Timed games store the score at each second, so the opponent's run is replayed as a ghost bar beside yours. Puzzles show the opponent's time next to your clock.
- A link holds up to 12 players (the top 3 keep ghosts), so team channels can pass one board around.
- Sharing is one tap, like LinkedIn Games' share sheet: every result, invite and board shows Copy, WhatsApp, Email and the phone's own share sheet (first on phones). X and LinkedIn appear only where the link is public. Each tap sends the spoiler-free emoji summary with the challenge link, so whoever opens it plays the same round.
- Real-time rooms can be added later with a small WebSocket service if a server host is available; the seeded rounds already make both players' games identical.
