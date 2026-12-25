# The Witch's List: design note (passed by the owner 2026-12-25)

"The Witch's List" is a working name, not checked yet. Folder: `games/the-witchs-list`, dev port 5330.

## 1. The game in short

A first-person horror game for the browser (Three.js + Vite). A witch sends a thief into an old bungalow to steal four things of its dead mistress. The main door shuts behind the thief. Two enemies: the witch, if the thief comes back too late or without the things; the mistress, if the thief is careless.

**Won:** out of the main door with all four things, before the candle has burned down.

What sets it apart from Granny: two enemies, the bargain with the candle, a ghost that grows worse with every theft. Do not weaken these.

## 2. The house: 13 parts

```
UPSTAIRS    attic (locked)
              |
            gallery -- child's room
              |   \
            bedroom -- study
STAIRS        |
DOWNSTAIRS  hall (main door) -- sitting room -- library (locked)
              |                      |             |
            kitchen ------------- dining room -----+
              |
            store -- cellar (locked)
```

- Hall, sitting room, dining room and kitchen are a loop, and so are gallery, bedroom and study: there is always a way to run. Unlocking the library opens one more.
- The plan never changes. Parts of the house come and go as needed: where the player is and its neighbours are ready, the rest is cleared away. Doors open slowly, which hides the loading.

## 3. The chain of clues (always the same)

| # | Where | Found | Leads to |
|---|---|---|---|
| 1 | Sitting room | library key, inside the tall clock | told by the witch at the start |
| 2 | Library | **the diary** | "I comb my hair before the mirror": bedroom |
| 3 | Bedroom | **the comb**, with a drawing by her daughter | child's room |
| 4 | Child's room | the doll's empty bed; on the wall: "The doll is locked up above, the key is in the desk" | study |
| 5 | Study | attic key | attic |
| 6 | Attic | **the doll**, the cellar key sewn into it | "Mother is below" |
| 7 | Cellar | her skeleton, in its hand **the ring** and the main door key; a letter: the witch is the sister who murdered her | run |
| 8 | Hall | main door | the choice |

- A clue is a thing and one short line, never a long letter.
- Stuck for 2 minutes: the witch whispers a hint from the candle.

## 4. The mistress

- She does not walk, she glides. Her dress is heard rustling: that tells how near she is.
- Noise (running, a door thrown open, a thing dropped) and candle light draw her. If she sees the thief, she hunts.
- Hide in a wardrobe or under a bed. If she saw it, she pulls the thief out.
- Every theft makes her worse: 1 she hears better, 2 she is faster, 3 she shuts doors, 4 she hunts all the time.
- Caught once or twice: thrown into the hall, and the candle is shorter. The third time is death.

## 5. The candle and the witch

- The candle is the witch's: it is the light and the time (15 minutes at first). Blown out, the time stands still, but it is dark. There are 8 matches.
- Candle burned down, or out of the door with fewer than four things: the witch kills.
- Two endings. **Give her the things:** the thief lives, but the mistress is now the witch's slave, and follows. **Burn them in the candle:** the mistress is free, and takes the witch.

## 6. Valuables

- Anywhere, in any order, most of them in dining room, kitchen and store. They are the score.
- The fuller the bag, the louder the steps. Things can be thrown away again.
- Valuables and matches lie in new places in every game; that, the score and the two endings are the reasons to play again.

## 7. Controls

| | Phone | Computer |
|---|---|---|
| Move | round stick as in Boxyard Brawl: up = ahead, sideways = turn, and only turn | WASD |
| Look | right finger | mouse |
| Quiet or running | stick half or fully pushed | walk, or Shift |
| Take, open, hide | hand button | E |
| Candle | candle button | F |

## 8. Settled besides

- Horror version only. Saved with each of the four things.
- Assets of She Moves in the Dark are used again: furniture, the mistress, her scream, sounds, languages, volume. New ones free (CC0) first; nothing that costs money without a yes from the owner.
- Times and counts may change after tests.

## 9. Steps

1. **Is it scary?** 1A hall, sitting room, dining room, kitchen: walking, looking, doors. 1B candle and matches. 1C the mistress. 1D hiding. Then the owner decides: go on, or change it here.
2. The whole house: 2A library, store, cellar. 2B upstairs and attic. 2C loading as needed, speed.
3. The chain: 3A locks, keys, the four things, clues, hints. 3B she grows worse.
4. Valuables, bag, score.
5. The witch: 5A her look, the opening. 5B both deaths. 5C two endings.
6. Menu, save, pause, result.
7. Sounds.
8. Fear and difficulty, checked with bots.
9. Name and languages.
10. Phone.
11. The page on the site.
12. Live, only when the owner says so.
