# Midnight Wicket: 2 Player online mode — Design

Status: APPROVED 2026-12-11 (all open questions decided by the user, see section 6).

## 1. Decided (user, 2026-12-11)
| Topic | Decision |
|---|---|
| Where | ONLINE only, each player on their own device. No same-device 2-player mode. |
| Roles | One player bats, the other bowls the ghost. |
| Bowler control | Option B: before each ball the bowler picks one of the 5 tricks (swing, vanish, stall, twin, hands) and taps the pitch for the length (full / good / short). The game sets the speed. |
| Batter control | The same one-tap timing batting as solo. |
| Format | Option B: two innings, roles swap after the first. Each innings = **3 overs, 3 wickets**. More runs wins. |
| Scares | Option B: a short death scare (2–3 s) on each wicket; the full finale + jump scare only for the match loser, at the end. |
| itch.io | Option A: no 2-player on itch. The itch build gets a "2 Player online, free ↗" button that opens the website. |

## 2. One match, start to end
1. Title screen gets a third button: **2 Player online**.
2. The player is put in a room with an opponent (how: open question Q1).
3. Coin toss (random): the winner bats first. Both see who bats.
4. **Innings 1:** 3 overs, 3 wickets. Each ball:
   - Bowler's screen: the 5 ghosts as cards (trick name + one line), then a pitch with 3 length bands. Pick both → "Bowl".
     The ghost on screen is the one whose trick was picked (Pyaasa = swing, Chhaaya = vanish, Thehra = stall, Judwa = twin, Mitti = hands).
   - Batter's screen: "Bowler is choosing…" while they wait, then the run-up and the ball, exactly as solo.
   - Both see the shot, the runs and the score.
   - A wicket: short death scare on both screens (2–3 s), then the next ball.
5. Innings break card: "Target: N". Roles swap.
6. **Innings 2:** the chase. It ends early when the target is passed, all 3 wickets fall, or the 3 overs end.
7. Result: winner card for the winner; the loser gets the full finale (ghosts gather, head eaten) + jump scare, then LOST.
   Tie on runs = a draw (no scare). Buttons: **Rematch** (both must press) / **Menu**.

## 3. How the network works (plan)
Midnight Wicket's sim is seeded: the same seed + the same choices give the same ball, to the millimetre, on any device.
So the server does not stream the ball; it sends a few small messages per ball:

1. Bowler's device → server: `{ trick, length }`.
2. Server → both: `{ ball: n, seed, trick, length }`. Both devices build the same delivery and play the run-up.
3. **Batter's device judges the tap itself** (the ball and the tap are on the same screen, so lag never spoils the timing),
   then sends `{ ball: n, offset }` (seconds early/late, or "no swing").
4. The server re-runs that ball with the same seed and offset, decides the result (six, caught, bowled…), updates the score,
   and sends `{ ball: n, result, score }` to both. The server's result is the one that counts.
5. The bowler's device plays the same ball (it starts a little later, by the lag); the shot is shown from the batter's offset.

Cheating: a batter could send a perfect offset every ball. The server checks the offset is inside the possible range;
a perfect-every-ball cheat cannot be stopped in a browser game and is accepted for a free casual game.

Time limits (proposal): the bowler has **10 s** to choose (then the game picks at random); a hidden tab / closed page
for **20 s** = disconnect (what happens then: open question Q3).

## 4. How length works in the sim (proposal)
Today `makeDelivery` picks the bounce point at random (3.5–8 m from the batter). In 2-player the bowler's length picks a band:
| Length | Bounce point | What it does |
|---|---|---|
| Full | 3.5–5 m | Little time to read the trick; on the stumps more often (a miss = bowled) |
| Good | 5–6.5 m | The middle |
| Short | 6.5–8 m | More time to see it; a mistimed shot is more often caught (top edge) |

Length changes the odds like this (Q4, decided).
Speed: the first-spell pace (19.5–21.5 m/s), trick power 1.0 (the solo first spell) — balance checked with a bot test in step 3.

## 5. Server — DECIDED 2026-12-11: option A, its own small server
| Option | What | For / against |
|---|---|---|
| **A. Own server (CHOSEN)** | A new folder `games/midnight-wicket/server/`, PM2 app `midnight-wicket-ws` on port 8791, nginx `location /midnight-wicket-ws` | Same pattern as Soul Serpent (`ws` package, ping, size caps, /health). A crash or update in one game never touches the other. |
| B. Add it to the Soul Serpent server | One process for both games | One less PM2 app, but the two games become tied together; a Soul Serpent update restarts cricket matches. |

The server is tiny (a room = 2 players + a match state, a few messages per ball), so CPU on the VPS is not a worry.

## 6. Questions (all decided 2026-12-11)
- **Q1. How to find an opponent?** DECIDED 2026-12-11: (c) both — a random quick match AND a room code / link to send a friend.
- **Q2. Nobody to play with?** DECIDED 2026-12-11: (b) — after ~20 s of quick-match waiting, offer a match vs a
  computer ghost player (it bowls and bats); the "share this link" button stays on the waiting screen too.
- **Q3. A player leaves mid-match?** DECIDED 2026-12-11: (a) — the one who stays wins at once; the one who left counts as lost.
- **Q4. Does length change the odds?** DECIDED 2026-12-11: (a) yes, as in section 4 (full = less time + more often on
  the stumps, short = more time + a mistimed shot more often caught). Balance checked with a bot test in step 3.
- **Q5. Saves:** DECIDED 2026-12-11: (a) yes — 2-player played / won kept on the device, a small "2P: played / won"
  line on the title screen.

## 7. Build steps
1. ✅ This design note (all open questions decided).
2. Bowler choice + length in the sim, per-ball seeds, `duel.js` (the 2-player match rules, no DOM), `npm run check-duel`
   (length balance + the server and the page always agree on a ball). (Swapped with the server step, user 2026-12-11:
   the server needs this to decide each ball.)
3. Server: rooms, matching (Q1/Q2), the message protocol, `npm run check-room` test.
4. Online client: send/receive, both screens in step, lag + disconnect handling, `check-net` test with two pages.
5. Match flow + screens: mode button, matching screen, bowler's pick screen, innings break, result, rematch, scares.
   Done 2026-12-11: `two-player.js` (screens + input, no drawing), `duel-screens.js` (drawing), `stage.js` (the ball's
   sounds / calls / feel, shared with solo), `local-room.js` + `duel-bot.js` (the computer ghost runs server/rooms.js in
   the page), `npm run check-ghost`. Friend link = `/midnight-wicket/?room=CODE`. Bowler keys: 1–5 ghost, F/G/S length,
   Space bowl; 10 s then the page bowls what is picked. Duels vs the computer ghost are not saved in 2P played / won.
6. Mobile / touch (last, as always): pick screen and length taps on phones.
   Done 2026-12-11: on a tall phone the 5 ghost cards go 3 + 2; the code screen has its own letter pad on touch
   (the code's 23 letters + Del; user chose this over the phone keyboard, which a canvas cannot open reliably);
   "Share link" opens the phone's share sheet (copy elsewhere); long words shrink to fit (`fitText`); the leave menu
   hides the middle card. Checked in Chrome at 390×844 and 844×390.
7. Site: page text, FAQ, GA events (level_name "online-2p"), card on /2-player-games/, itch button.
   Done 2026-12-11: GA `level_start` / `level_end` with level_name "online-2p", opponent player | computer, reason
   runs | tie | left | lost | quit, runs + opponent_runs; `online_unavailable` reason full | no_server. Game page: a
   how-to line, the bowler keys, an intro line, 3 FAQ answers, new meta description. /2-player-games/: card, ItemList,
   table row, FAQ. Homepage card + lists, llms.txt. itch build: "2 Player online, free ↗" on title + result opens
   `/midnight-wicket/?play=2p&utm_…` (campaign midnight-wicket-2p), which opens the 2 Player menu; the page drops
   `play` / `room` from the address bar and keeps the utm words. The itch zip must be uploaded again in step 8.
8. Deploy: only when the user asks (server first, then the site).

Tech: Vite + Canvas 2D as now; `ws` package on the server; dev port 5180; the sim stays DOM-free so the server can run it.
