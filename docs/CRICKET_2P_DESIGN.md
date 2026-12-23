# Realistic 2-player cricket: Design

Status: APPROVED 2026-12-23, with all five suggestions in section 11 (name: Cricket Duel).

Section 1 was decided first, one question at a time; the rest was proposed here and approved as a whole.
The numbers (seconds, percentages) are starting values; bot tests and play tests will change them.

## 1. Decided (user, 2026-12-23)
| Topic | Decision |
|---|---|
| Look | Realistic 3D cricket. Not stickman, not horror. |
| Where | Online, each player on their own phone or computer. No same-device mode. |
| Alone | Play against the computer. |
| Roles | One player bats, the other bowls. |
| Match | Two innings, roles swap, more runs wins. The room maker picks 2, 3 or 5 overs. Wickets = overs. Quick match with a stranger = always 2 overs. |
| Fielding | Fielders run, catch and throw by themselves. Before each over the bowler picks one ready-made field, and the batter sees it. |
| Batting | Side (off / leg) and shot are picked before the ball is released and can change during the run-up. While the ball comes any of the four arrows plays the shot, and that press is also the timing (changed 2026-12-23; before, only front and back foot did). |
| Bowling | The bowler picks style, line, length, swing / spin and speed. The batter does not see the picks. |

## 2. One match, start to end
1. Menu: **Play a friend** (room code or link), **Quick match**, **Play the computer**.
2. Toss: a random player wins it and picks bat or bowl (8 s, then the game picks).
3. **Before each over** (15 s): the bowler picks a bowling style and a field. The batter then sees both.
4. **Each ball:**
   - Bowler: line and length, movement, speed, then the Bowl button (10 s in all).
   - Batter, at the same time: side and shot. The last pick stays selected, so nothing has to be pressed again.
   - Run-up (about 1.5 s). The batter can still change side and shot.
   - Release. A small ring shows the batter where the ball will land. The batter presses an arrow: Front, Back, On side or Off side.
   - The shot, the fielding, the runs. Both players see the same thing.
5. Innings break: "Target: N", then the roles swap.
6. The chase ends when the target is passed, the wickets are gone or the overs end.
7. Result: winner, both scores, best shot of the match. Equal runs = a tie. **Rematch** needs both players.

Expected length: about 8 minutes for 2 overs, 12 for 3, 20 for 5 (at about 20 s per ball).

## 3. Batting

### Shots
Both batters are right-handed in the first version.

| Side | Shot | Right foot | Right length | Right line | Ball goes to |
|---|---|---|---|---|---|
| Off | Defence | Front for yorker, full, good; back for short | Any | Off stump, middle | Dead near the pitch |
| Off | Drive | Front | Full, good | Outside off, off stump | Cover, mid-off |
| Off | Cut | Back | Short | Outside off | Point, third man |
| Off | Loft | Front | Full, good | Outside off, off stump | In the air over cover or long-off |
| Leg | Defence | Front for yorker, full, good; back for short | Any | Middle, leg stump | Dead near the pitch |
| Leg | Drive | Front | Full, good | Middle, leg stump | Mid-on, midwicket |
| Leg | Pull | Back | Short | Off stump, middle, leg stump | Midwicket, square leg |
| Leg | Sweep | Front | Full, good; spin only | Middle, leg stump | Square leg, fine leg |
| Leg | Loft | Front | Full, good | Middle, leg stump | In the air over long-on or midwicket |

The right foot goes by the length of the ball: back for short, front for all others. In the table it is the same whenever the
length suits the shot. A yellow ring closes on the landing ring and meets it at the perfect moment to press. (Step 3, approved.)

### The four arrows
| Key | In the run-up | While the ball comes |
|---|---|---|
| Up / down | Nothing | Plays the picked shot off the front / back foot |
| Left / right | Picks the on / off side | Plays the shot to that side; the game picks the foot |

- The game picks the foot the shot is made for: back for Cut and Pull, front for Drive, Loft and Sweep, by the length of the ball for
  Defence. A shot that does not suit the length stays wrong.
- A shot the other side does not have: Cut and Pull change into each other, Sweep becomes a Drive.
- Why: the user, playing it, kept pressing left and right, because that is where the ball is seen to go.
- Left / right against up / down, 12,000 balls each: an average player makes 7.2 against 6.7 runs an over, a beginner 3.2 against 2.8;
  wickets stay about the same.
- On the screen the leg side is called "On side".

### What a wrong choice does
Three things are checked: foot, length and line.

| Choice | Timing window | Power | Main danger |
|---|---|---|---|
| All three right | Full | Full | Only bad timing |
| One wrong | 70% | 60% | Edge, a soft catch |
| Two or three wrong | 40% | 30% | Bowled, LBW, an easy catch |

- A yorker is right only for defence. Anything else counts as a wrong length.
- A sweep against fast or medium bowling always counts as one thing wrong.
- Defence never gives a catch when the foot is right, but scores 0 or 1.

### Timing (seconds from the perfect moment)
| Press | Result |
|---|---|
| Within 0.05 | Perfect: full power, a six is possible with Loft and Pull |
| Within 0.10 | Good: ones, twos, some fours |
| Within 0.16 | Poor: a weak shot or an edge |
| Later, earlier or no press | A miss: bowled or LBW if the ball is going on to the stumps |

A slightly early press sends the ball more to the leg side, a slightly late one more to the off side.
A good batter can use this to find a gap in the field.

Time from release to bat: fast about 0.85 s, medium 1.0 s, spin 1.3 s. This is slower than real cricket on purpose, so
there is time to read the length and choose a foot.

## 4. Bowling

### The picks
| When | Pick | Options |
|---|---|---|
| Each over | Style | Fast, medium, off-spin, leg-spin |
| Each over | Field | One of the 5 in section 5 |
| Each ball | Line | Outside off, off stump, middle, leg stump |
| Each ball | Length | Yorker, full, good, short |
| Each ball | Movement | Fast / medium: straight, in-swing, out-swing. Off-spin: off-break, arm ball. Leg-spin: leg-break, googly |
| Each ball | Speed | Slower, normal, quicker |

Line and length are one tap on a 4 × 4 grid, drawn as a small pitch in the corner. On the real pitch the four lines are only
10 cm apart, too narrow for a thumb; there the bowler sees the true way of the ball as red dots, and a ring where it lands.

What movement and speed do (step 4):
- Swing and turn take 10% off the batter's timing window, and the green part of the meter is smaller for them.
- A slower ball swings and turns 30% more. A quicker one 20% less, but leaves the batter 12% less time.
- Straight and the arm ball are the easiest to bowl and hide nothing.

Style is picked per over, not per ball, because in cricket one bowler bowls the whole over. The same style cannot bowl
two overs in a row.

### The Bowl button (question Q2)
Pressing Bowl starts a small moving meter; a second press stops it, before the run-up starts.
- Green: the ball lands where it was aimed.
- Yellow: it lands a little off. Aimed outside off, it can become a wide.
- Red: a no-ball.

The green part is smaller for a yorker and for a quicker ball. This gives the bowler a skill to learn, like the batter's
timing.

### Stopping the same ball again and again
- The same line and length twice in a row: the batter's timing window grows by 10%, up to 30%. The bowler sees the words
  "Batter is reading you". Changing either one resets it.
- At most 2 short balls in an over. After that, Short is greyed out.
- At most 2 yorkers in an over, in the same way. Without this limit, an over of nothing but yorkers cut a good batter's runs
  from about 26 to 7 in the bot tests, so every bowler would do only that.

## 5. The 5 fields
Each field has 9 fielders, plus the bowler and the wicketkeeper. No field has more than 5 fielders near the boundary or
more than 5 on the leg side.

| Field | Close or inside the circle | Near the boundary | Open for the batter |
|---|---|---|---|
| Attacking | First slip, second slip, gully, point, cover, mid-off, mid-on, midwicket, square leg | None | Anything hit over the circle |
| Balanced | First slip, point, cover, mid-off, mid-on, midwicket | Third man, deep cover, deep square leg | Straight, over the bowler |
| Defensive | Point, cover, midwicket, short fine leg | Deep cover, long-off, long-on, deep midwicket, deep square leg | Easy singles, third man |
| Off side heavy | First slip, point, cover, extra cover, mid-off, mid-on | Deep cover, long-off, deep square leg | Midwicket, long-on |
| On side heavy | Point, cover, mid-off, square leg, midwicket, mid-on | Deep cover, deep midwicket, deep square leg | Third man, long-off |

The batter sees the field as a small round map with dots, always on the screen.

## 6. Cricket rules: what stays and what goes
| Rule | First version | Why |
|---|---|---|
| Bowled, caught, caught behind | Yes | The core of the game |
| LBW | Yes, given by the game, with a short ball-path replay (Q3) | Without it, missing a straight ball has no cost when the pads are in the way |
| Wide | Yes: 1 run, ball bowled again | The price of a bad meter press outside off |
| No-ball | Yes: 1 run, ball bowled again, next ball is a free hit | The price of a red meter press |
| Running between wickets | Automatic, only safe runs (Q4) | A run button needs very low lag on both sides |
| Run-out, stumping | No | Both need manual running or a third timing press |
| Byes, leg byes, overthrows, reviews | No | Many rules for little fun |
| Tie | Stays a tie | A super over can come later if players ask |

On a free hit the batter cannot be out in any way that is in this version.

## 7. Screens
The camera stands behind the batter when batting and behind the bowler when bowling. The exact position is set in step 2.
Phones play sideways in full screen, like Boxyard Brawl.

Seen from behind a right-handed batter, off is on the right and leg is on the left. The buttons follow that.

### Batting
```
+--------------------------------------------------------------+
| 14/1  (1.3 ov)   Target 22                      [field map]  |
|                                                              |
|                       (bowler, pitch)                        |
|                                                              |
|                            (batter)             [FRONT]      |
| [Def][Drive][Pull][Sweep][Loft]            [ON] [BACK] [OFF] |
+--------------------------------------------------------------+
```
The shot row changes with the side: Off shows Defence, Drive, Cut, Loft.

### Bowling
```
+--------------------------------------------------------------+
| Friend 14/1  (1.3 ov)                 8 s       [field map]  |
|                                                              |
|                 (batter at the far end)                      |
|                 [ 4 x 4 grid on pitch ]                      |
|                                                              |
| [Straight][In-swing][Out-swing]                  [  BOWL  ]  |
| [Slower][Normal][Quicker]                        [ meter  ]  |
+--------------------------------------------------------------+
```

### Controls
| Action | Computer | Phone |
|---|---|---|
| Side, before the ball | Left arrow = on, right arrow = off | Right thumb |
| Shot | 1 to 5, or click | Left thumb |
| Play the ball | Any arrow | Right thumb, four large buttons |
| Bowler's picks | Click | Tap |
| Bowl and meter | Space, or click | Right thumb |

## 8. Playing the computer
- Same rules, same overs choice (2, 3 or 5), both innings.
- Three levels: Easy, Medium, Hard (Q5).
- The computer never looks at the player's hidden picks. Its level changes only its timing, its choice of foot and shot,
  and how well it bowls to the gaps in a batter's play.
- In a quick match with no opponent after 20 s, the game offers the computer.
- Easy blocks a lot, bowls mostly straight and remembers nothing. Medium is an even match. Hard remembers the last 12 balls of
  the innings: it bowls where the player's favourite shots do not work, and picks the field for the side the player hits to.
- The player's team always wears blue, the computer's red, in both innings.

Bot tests of 400 matches of 2 overs each (step 6): how often a person wins, ties not counted.

| Person | Easy | Medium | Hard |
|---|---|---|---|
| Very good (presses within about 0.03 s) | 97% | 89% | 73% |
| Average (0.075 s) | 82% | 57% | 33% |
| Beginner (0.17 s, often the wrong foot) | 30% | 11% | 5% |

## 9. Online play

### How a ball travels
It works like Midnight Wicket's 2-player mode, which is already live: no moving ball is sent, only a few small messages.
1. Bowler's device to server: the picks and the meter result.
2. Server to both: the picks and a seed (a number that makes both devices build the same ball).
3. The batter's device judges the press itself, so lag does not spoil the timing. It sends side, shot, foot and time.
4. The server plays the same ball, decides runs or wicket, and sends the result to both. The server's result counts.
5. The bowler's screen plays about half a second behind, so the shot arrives in time to be shown.

The bowler's picks reach the batter's device when the run-up starts, and the screen hides them. Someone who changes the
page's code could read them early or press perfectly every time. That cannot be fully stopped in a free browser game.

### When someone leaves or the net drops
| What happens | What the game does |
|---|---|
| Net drops, or the tab is closed or hidden for a while | The match waits 30 s with a countdown. Coming back continues at the same ball. |
| Not back after 30 s | The player who stayed wins. |
| Player presses Leave | The player who stayed wins at once. |
| Bowler does not pick in 10 s | The game bowls a random ball with a yellow meter. |
| Batter does not press | No shot is played. |
| Same player does nothing for 3 balls in a row | Counts as leaving. |
| Server is full or down | The game offers the computer. |

As built (step 7):
- A match against the computer runs through the same room code (`src/room.js`), inside the page and without time limits.
- The batter's page tells the server whether any key was touched. Three turns in a row with nothing touched count as leaving;
  leaving three balls alone on purpose does not.
- A batter who drops out while a ball is on its way gets that ball bowled again, but only twice in a match. Otherwise he could
  look at every ball twice.
- A page that is loaded anew comes back into its match (same browser tab only).
- A friend's room stays open for 5 minutes while the one who opened it is in another app, for example to send the link.
- Where the hand lets the ball go and where each bat can meet it are kept as numbers in `src/reach-table.js`, because the server
  has no figures to read them from. When the moves are changed, these numbers have to be written anew.

### Server
Its own small server, as each online game here has: folder `server/` inside the game, its own PM2 app, port 8794 (8790 to
8793 are used by the other games; to be checked on the live server before the deploy). The limit on matches at once is
set after a load test.

## 10. Look and technology
- Three.js + Vite, like the other 3D games here. Models and animations are made or prepared in Blender.
- The rules of a ball live in their own files with no drawing code, so the page, the server and the bot tests run the
  same rules.
- About 15 people on the field: 11 fielders, 2 batters, 2 umpires. Far players use simpler models.
- Teams, players, kits and the stadium are invented. Real names and logos need a licence.
- Goals: 60 frames a second on a computer, 30 on a mid-range phone, 10 MB or less before the first ball.

**The biggest risk is the animation.** The batter needs about 14 shot movements (each shot on the front foot and on the
back foot where it makes sense), and stiff ones would make the whole game look cheap. Ready-made cricket animations that
are free to use may not exist. Step 2 finds that out before anything else is built.

### Step 2, the look test
One stadium, one batter, one bowler, one ball, one front-foot drive, running in the browser. It includes:
- a day version and a floodlit night version, to choose from
- the batting camera and the bowling camera
- the animation source: free library, bought pack or hand-made in Blender, with the licence of each
- the speed and download size measured on the desktop

If the batter does not look good enough here, we stop and decide together before step 3.

### Sound (step 8, approved by ear 2026-12-23)
- Crowd, LBW appeal and umpire: ElevenLabs, one take each, 645 credits. Bat, edge, bounce, pads, catch, stumps: made by `art/sounds.py`.
  The raw recordings stay out of the repository (their licence: free in a game, not to be handed on by themselves).
- The murmur of the crowd goes round all the time. On top, one crowd sound at a time: four, six, wicket, gasp, clapping, win.
- The gasp: an edge that is not caught at once, a dropped catch, a ball that beats the bat close to the stumps, out on a free hit.
- An appeal for every ball on the pads that did not land outside leg; after a leg before the umpire speaks once it is over.
- Clapping for runs, softer for a single. After the match: the big cheer if you win, clapping if not.
- What is heard when: `src/heard.js`, checked by `scripts/check-heard.js`. No sound while the page is out of sight. A Sound button on the bar.
- In play the first version hurt the ears, the crowd most: too much between 800 and 2000 Hz, too loud, and roars that began at full strength.
  Now the crowd is about half as loud, has more low tones and swells up (`art/sounds.py`).

### Menus (step 8B)
- Behind every menu the computer plays ball after ball against itself (`src/show-match.js`), from three slowly sliding cameras: the whole
  ground, over the keeper's shoulder, low in the grass. Only the murmur is heard.
- Settings, kept in the browser (`src/settings.js`): sound on / off; volume of everything, crowd, bat and ball, umpire (100% = as approved by
  ear; letting go of a slider plays a sample); day / night; camera at your own end, or always at the batter's end.
- Menu button or Esc in a match: keep playing, leave, how to play, settings. Against the computer the game stands still meanwhile, and a running
  bowling meter is set back. Online it goes on.
- The test bar (slow motion, frames a second, side camera) is gone.

### Result (step 8C)
- A card on the left: You win / You lose / It's a tie, by how much, both scorecards (each batter: how out, runs, balls, fours, sixes; extras), the
  best shot of the match if it was a four or a six. A win has confetti and the crowd's cheer, a loss or a tie only clapping.
- Beside it the best shot is played again and again: the stroke from close by in slow motion, then from behind the batter to see where the ball
  goes. It is made anew from the ball's seed, the picks and the press, which the match keeps (`best` in `src/match.js`). Without a four or a six
  the computer plays there as behind the menus.
- Play again (online both have to want it; the card stays meanwhile), Overs and level (against the computer), Menu.

### Phones (step 9)
- Full screen and held sideways from the first tap (`src/fullscreen.js`; an iPhone has no full screen for pages, there the game stays in the page).
  An upright phone shows "Turn your phone sideways", and a match against the computer stands still meanwhile.
- Batting: the shots under the left thumb, the four arrows under the right one, the batter free between them. Bowling: the grid on the left;
  movement, speed, meter and Bowl on the right. All of it is in `src/style.css`: `pointer: coarse` for fingers, `max-height: 520px` for low windows.
- "Send the link" opens the phone's own list of apps (`src/send-link.js`). The screen stays on during a match (`src/wake-lock.js`). Both need https.
- Drawn at 60% of the sharpness to begin with, more if the phone keeps up, less down to 45%, and in the end without shadows (`QUALITY` in
  `src/stage.js`). The script takes about 24 ms a picture on a processor slowed down six times. The first load is about 5.2 MB.
- Checked in a phone-sized Chrome (640 x 300 to 932 x 430), not on a real phone.

### Site page (step 10)
- Address `/cricket-duel/`; title "Cricket Duel – 3D Cricket Game Online, Free & 2 Player". Searches a month (2026-12-23): "cricket game online" 90,500,
  "3d cricket game" 1,300, "2 player cricket game" 50, so the page goes for the first two.
- The text under the game is in `scripts/game-info.mjs`. The game is also on the homepage (third in "Top multiplayer games", which now has three
  big cards), the cricket, 2 player, multiplayer and about pages, and in `llms.txt`. Cover `site/img/cricket-duel.jpg`, clip `site/video/cricket-duel.mp4`
  (the real game: a six, then a wicket).
- A tap on the website's text does not ask for full screen, and a match always begins at the top of the page.
- Against the computer nobody is thrown out for doing nothing (`countIdle` in `src/room.js`); before, the match broke off after three untouched balls.
- Faces: the models mark skin as see-through, which tore the faces up close; `dress()` in `src/figures.js` turns that off. A far fielder's cap keeps
  more of its points (`FAR_CAP` in `art/export.py`), otherwise it falls to pieces.
- The website's cricket line (homepage, about, `llms.txt`): "Real 2 player cricket in your browser: you bat, your friend bowls, each on your own
  phone or computer." Never "the first": Turf Elite (Playgama), Cricket 07 in the browser and others did it before (searched 2026-12-23).
- Load test on the live computer (2026-12-23, `npm run check-load`, pages that never stop to think): 500 matches at once took 28% of one processor
  and 115 MB, never more than 18 ms late. `MAX_ROOMS` is 100 all the same: nginx there has 2 x 1024 lines for all websites, and a player takes two.
- Live server: `/root/cricket-duel-ws`, PM2 `cricket-duel-ws`, port 8794, nginx `location /cricket-duel-ws`.

## 11. Questions for the user
| # | Question | Options | Suggestion |
|---|---|---|---|
| Q1 | Name | Cricket Duel, Yorker Duel, Pitch Duel, Two Ends Cricket | **Cricket Duel**: says what it is, and "cricket" is a word people search for |
| Q2 | Does the bowler get the meter? | A. Meter. B. No meter, the ball always lands where it was aimed | **A**: with B, no-balls and wides go away too |
| Q3 | LBW | A. Yes, automatic. B. No LBW | **A** |
| Q4 | Running | A. Automatic. B. The batter presses Run, with run-outs | **A** for the first version |
| Q5 | Computer levels | A. Easy, Medium, Hard. B. One level | **A** |

About the names: a quick web search on 2026-12-23 found no cricket game with any of these four exact names. That is not a
trademark or app store check. "Clash" was avoided because several cricket games already use it.

## 12. Build steps
1. Design note (this file).
2. Look test: stadium, batter, bowler, one ball.
3. Batting: all shots, feet, timing.
4. Bowling: styles, line, length, movement, speed, meter.
5. Fielding, runs, wickets, scoreboard, the 5 fields. Bot tests for the balance.
6. Computer opponent and the full solo match.
7. Online 2-player: server, rooms, quick match, coming back after a drop.
8. Sound, menus, result screen.
9. Mobile: touch buttons, full screen, speed on phones.
10. Site page, then live when the user asks.

Each step is shown to the user and approved before the next one starts.
