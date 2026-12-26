# The Witch's List: gameplay video and reels (handover, 2026-12-27)

For the session that makes the videos. The ideas below were shown to the owner, who asked to keep them here for a new session.
**The plan is not passed yet, and nothing is recorded.** Show the owner sections 2 and 3 in short and wait for the OK before step 2.

The game: https://trendinggames.tech/the-witchs-list/ (whole, free), first two thefts on https://kraftsmen-impact.itch.io/the-witchs-list. Both are public.

**Read first**

- The skill `viral-reel-script` before any reel script, and tell the owner which rules were used.
- `~/.claude/gameplay_editing_research.md`, `~/.claude/camera_research.md`, `~/.claude/coding_research.md` (before writing scripts), `~/.claude/youtube_packaging_research.md` (before title, thumbnail, description).
- `docs/WITCHS_LIST_HANDOVER.md`: how the game is built, test addresses, page tests.
- Project memory: `she-moves-youtube-video` and `promo-reels`, how the last video and reels were made.

## 1. The story

A witch sends a thief into a dead woman's house for four things: diary, comb, her daughter's doll, ring. Her candle is their light and their time. The dead mistress still walks there, and every theft makes her worse.

**The secret:** the witch is the mistress's own sister, and killed her. The thief learns it from the letter beside the ring, in the cellar.
**The choice at the main door:** give the things to the witch (the mistress must obey her for ever), or burn them in the candle (the mistress is free and takes the witch with her). The thief lives either way.
The other three endings are deaths: caught three times, candle burned down, out of the door with fewer than four things.

## 2. Gameplay video: "noob to pro"

16:9, 8 to 10 minutes, short English captions, the game's own sounds, no voice-over, 0 credits.
Four nights. Each is lost in another way that the game has, and each shows new rooms.

| Night | The thief | What the viewer sees for the first time | How it ends |
|---|---|---|---|
| 1. Greedy | runs, fills the bag with gold, hides before her eyes | opening, ground floor, library, diary | caught the third time: "She keeps you" |
| 2. Afraid | walks slowly, hides too long with the candle burning | upper floor: bedroom, child's room, study | the candle burns down, the witch comes: "I told you I would come." |
| 3. In a hurry | takes the main key in the cellar and **leaves the ring beside it** | attic, doll, cellar | out with three of four: "Three. Oh, you were so close, thief." |
| 4. Pro | candle out, throws things to lead her away, reads the letter | the ring and the letter, the hunt after the fourth theft (the longest chase) | all four things, the choice at the door |

**The end (my suggestion, the owner has not decided):** stop at the choice, with the question GIVE THEM TO HER, OR BURN THEM? Neither ending is shown, so that people play it and argue in the comments. The other way is to show the win, as in the video of She Moves in the Dark.

**Rules from the editing study:** never a flawless run; a chase before each loss, the longest last; her face 1 to 1.5 s, black 1 s, and the next night starts at new ground; no menus and no result cards; at most 3 screams, each different; lift the brightness a little; make the opening last, when the best moments are known.

### Checked in the game's code

- **Night 3 works:** a bot took everything but the ring, got the main key, was warned at the door ("Three things of four are not enough.") and went out all the same. The witch came for it.
- Caught: 120 s of candle are gone, the bag stays there, and **the main key goes back to the cellar**. So the last night must not be caught after the ring.
- A whole candle is 15 minutes. **Blown out, time stands still:** the thief of Night 2 must keep it burning. Cut the waiting out, or use a short candle on the dev server (`?candle=60`). None of the bots below died of the candle, so this night needs a script of its own.
- She sees a burning candle from 12 m, a moving thief in the dark from 3.4 m, one who stands still from 1.5 m.
- She leaves the thief alone for the first 40 s, and is mild until the third theft. Night 1 may need several seeds until she catches a greedy thief three times.
- After the fourth theft she hunts all the time, 3 m/s; a running thief makes 3.4.

### Players that are there already

`checks/players.mjs` has four kinds who play like people: they react late, look round, and know only what a player can know.
Measured with 12 nights each (`node checks/measure-nights.mjs 12`):

| Kind | Gets out | Caught a night | Fits |
|---|---|---|---|
| newcomer | 0 of 12 | 3.0 | Night 1 (`loads` higher, for the gold) |
| careful | 8 of 12 | 1.9 | Night 2 |
| greedy | 5 of 12 | 2.4 | Night 1, reel 1 |
| expert | 12 of 12 | 0.9 | Night 4 |

They decide where to go and when to hide. Whether their looking round also looks human in the picture has not been seen: that is what the test clip is for.

## 3. Reels

9:16, 1080 x 1920, about 20 s, English captions, no voice, 0 credits. One idea and one question each.

| # | Reel | Idea | Last question |
|---|---|---|---|
| 1 | "One more" | every treasure makes the bag louder, and she comes nearer | WHEN WOULD YOU HAVE STOPPED? |
| 2 | "Blow it out?" | with the candle she sees you from far away, without it you see nothing | WOULD YOU BLOW IT OUT? |
| 3 | "Give or burn" | the choice at the door; the answer is not shown | WHAT WOULD YOU DO? |

Reel 3 gives away a part of the end, so it comes last.

### Reel 1, scene by scene

| Time (s) | Picture | Caption |
|---|---|---|
| 0 to 2 | the hand takes the golden clock | EVERY THING I STEAL MAKES ME LOUDER |
| 2 to 6 | goblet, jewel box; the weight of the bag goes up | One more. |
| 6 to 10 | her dress rustles behind, she is seen far away | none: nothing may point at her |
| 10 to 14 | the hand takes the golden lion all the same | Last one. |
| 14 to 17 | silence, the thief turns round, she is there; the scream | none |
| 17 to 20 | black for 0.4 s, then the end card | WHEN WOULD YOU HAVE STOPPED? / Play free: trendinggames.tech |

- Weights: clock 7 kg, goblet 0.8, jewel box 2.2, lion 9. Together 19 of the 20 kg at which the bag is loudest. Walking is then heard 9 m away instead of 2, running 17 instead of 9.
- When it was first shown to the owner, the lion came first. It is last now, because it is the heaviest and worth the most.
- Where things lie changes every night, so for the reel they are put there by the script. Do not write "real gameplay".
- The rule of 60 to 90 s of the reel skill is left out on purpose: it is for reels with a voice. The others hold: claim in the first second, one idea, an arguable question at the end, the same question as pinned comment.

## 4. How to make them

- Folders outside the repository: `C:\Users\nripm\Videos\The Witch's List Gameplay` and `...\The Witch's List Reels` (to be made).
- **Start from copies** of the scripts of She Moves in the Dark, and leave the originals alone: `C:\Users\nripm\Videos\She Moves in the Dark Gameplay` (`Recording scripts`: `rehearse.mjs`, `record.mjs`, `scenes.mjs`; `Edit script`: `cuts.py`, `edit.py`, `check_video.py`) and `...\She Moves in the Dark Reels\Recording scripts` (`story.json`, `record.mjs`, `edit.py`, `check.py`).
- They were written for another game (one room, picking what changed). The way of working can be kept, the player's part must be new: walking, looking, doors, hiding.
- The method that worked: rehearse without a picture by the game's own rules, pick the seed that tells the story, then record the same night in the real game, one fixed step for each picture.
- Dev server: `npx vite --port 5330 --strictPort` in `games/the-witchs-list`. In the page `window.game` gives everything. Headless Edge refuses the mouse lock; `~/Downloads/witchs-list-tools/play-itch.mjs` shows how to stand in for it (`FAKE`).
- Useful there as well: `play-worse.mjs` (fourth theft and hunt), `play-death.mjs`, `play-ending.mjs`, `clip.mjs` (made the site's silent clip).
- **The game's code is not changed for a video.** A fault found on the way: tell the owner first.

## 5. Steps

1. **The owner passes the plan, and decides how the video ends.**
2. Rehearse the four nights: seeds, lengths, what happens when.
3. Test clip of Night 1, about 60 s, with captions and sound. Does the player look like a person?
4. Record the rest.
5. Edit the whole video, make the opening last.
6. Title, 3 thumbnails, description. No jump scare in the thumbnail.
7. The owner uploads it.
8. Reel 1: still pictures, test clip, whole reel, texts. Its numbers after about 4 days, then reels 2 and 3.

Before reel 1, ask the owner for the numbers of the reel "What changed?" of She Moves in the Dark (due about 2026-12-29): views, average watch time, viewed or swiped away. If it did badly, change the opening here first.

Links: `https://trendinggames.tech/the-witchs-list/?utm_source=youtube&utm_medium=video&utm_campaign=the-witchs-list_gameplay`, for reel 1 `utm_medium=reel&utm_campaign=the-witchs-list_one-more`.

## 6. The owner's rules here

- Simple, short Hinglish in chat, one step at a time, one question at a time; always show the list of steps, done ones struck through.
- Before any paid call: the exact cost, then wait for a yes.
- The play must never look like a bot's, and never write "my first try": a script plays.
- "Indian" or "Hindi" must not be the identity of the game or the site.
- Commit, push, upload or post only when told.
