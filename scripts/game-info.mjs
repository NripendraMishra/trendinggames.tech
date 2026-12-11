// The text shown under each game (and read by Google and AI tools): what the game is, how to play, FAQ.
// Content only; scripts/info-section.mjs turns it into HTML. howTo / controls are shared by the classic and
// horror page of a game; each page has its own h1, intro and FAQ so the two pages are not duplicates.
//   intro    — paragraphs; the first one carries the page's main keywords
//   versions — (games with a horror version) a short "classic or horror?" paragraph, linked to the other page
//   effects  — (horror pages) what makes it scary: the look, the sound and the jump scare
// Facts here must match the game's real rules (read them from the game's sim / levels, not from memory).
// Keywords: written for players' searches (free online games, no download, scary / jump scare games, and each
// genre's long-tail terms), but always as natural sentences, never as keyword lists.

export const GAME_INFO = {
  // a horror game whose classic version has its own name and page (Snake Mela .io, below); build-site TWINS
  'soul-serpent-io': {
    howTo: [
      'Steer your snake round a round arena and eat the food lying about: every bite makes you longer. Snakes that die turn into a trail of food, so big kills mean big meals.',
      'Run your head into another snake\'s body, or into the edge of the arena, and you die. Your own body is safe. Head to head, the shorter snake dies; the same length, both do.',
      'Boost to go faster. It costs length: you leave a trail of crumbs behind you while you boost, and a very short snake cannot boost at all.',
      'Online: pick a name and join a room of 12 snakes with real players from anywhere. Computer snakes fill the empty places and step aside the moment a player arrives. There is no clock: grow as long as you can, climb the top-10 list, and when you die, play again in the same room.',
      'Solo: one life, 3 minutes, against 11 computer snakes. Die and you lose. Alive when the clock runs out and you are ranked by length: finish in the top 3 to win.',
      'Party: 2 to 4 players on one screen, plus 4 computer snakes. Each round lasts 2 minutes and goes to the last player alive, or to the longest player when time runs out. The first to win 2 rounds wins the match.',
    ],
    controls: [
      ['Mouse', 'the snake heads toward the pointer; hold the button to boost (solo)'],
      ['A D or ← →, Space', 'turn, and boost (solo)'],
      ['Touch', 'drag anywhere to steer, hold BOOST to speed up (solo)'],
      ['Party keys', 'P1: A D turn, W boost · P2: ← → and ↑ · P3: J L and I · P4: Numpad 4 6 and 8'],
      ['Party on a phone', 'each player gets half the screen (2 players) or a corner (3 or 4): touch the left or right of yours to turn, both to boost'],
      ['Gamepads', 'one per player: the stick steers, A or the right trigger boosts'],
      ['P or Esc', 'pause (solo and party; an online room never stops)'],
      ['M', 'sound on / off'],
    ],
    horror: {
      h1: 'Soul Serpent .io – Free Horror Snake Game',
      intro: [
        'Soul Serpent .io is a free horror snake game you play online in your browser, on phone or PC. Your serpent has a skull for a head, and it hunts glowing souls in a graveyard at night, among gravestones, crosses, bones and candles. Eat, grow and cut off the other serpents before their coils take you. No download, no sign-up.',
        'It is a snake .io game with a scary twist: fog rolls over the graves, lightning flashes and the fence of the dead closes the arena in. Play online against real players, solo against 11 computer serpents in 3-minute matches, or with up to 4 friends on one screen or one phone.',
      ],
      effects: [
        'A graveyard at night: gravestones, crosses, bones and flickering candles, dead trees and tombs outside a spiked iron fence.',
        'Serpents with skull heads and glowing ghostly bodies, hunting souls and soul flames.',
        'Fog drifting over the graves, and lightning that lights up the whole graveyard, followed by thunder.',
        'Haunted sounds: wind, a low drone, whispers from left and right, a far bell, and a heartbeat that speeds up when another serpent gets close.',
        'The jump scare: when you die, a rotting viper lunges at the screen with its fangs dripping venom, and LOST drips down in blood. In party mode it strikes at the end of every round.',
      ],
      versions:
        'Prefer it bright? Snake Mela .io is the same snake game on a colourful village fair ground, with sweets to eat and no scares.',
      faq: [
        ['Is Soul Serpent .io free?', 'Yes. It is a free online snake game. There is nothing to download and no account to create.'],
        ['Is Soul Serpent .io online multiplayer?', 'Yes. Play Online puts you in a room of 12 serpents with real players from anywhere, under the name you pick. When few people are online, computer serpents fill the room, and each one leaves as soon as a real player joins.'],
        ['Can I play with friends?', 'Yes, two ways. Press Play Online at the same time and you usually land in the same room, because new players are sent to the busiest room first. Or play party mode: 2 to 4 players on one keyboard, with gamepads, or on one phone.'],
        ['Can I play it on my phone?', 'Yes. Drag anywhere to steer and hold the BOOST button to speed up. In party mode each player gets a part of the screen. Turn the sound up for the full effect.'],
        ['How scary is it?', 'It has a dark graveyard, creepy sounds and a jump scare when you die. It may be too scary for young children.'],
        ['How do I get long fast?', 'Cut in front of a bigger snake so its head hits your body: it dies and turns into a trail of food for you. Boost only when it wins you something, because boosting costs length.'],
        ['Is my best length saved?', 'Yes. Your best length, matches played and top 3 finishes are saved in your browser on this device.'],
      ],
    },
  },

  // the classic version of Soul Serpent .io, at its own URL (built from the same game)
  'snake-mela-io': {
    howTo: [
      'Steer your snake round a round arena and eat the food lying about: every bite makes you longer. Snakes that die turn into a trail of food, so big kills mean big meals.',
      'Run your head into another snake\'s body, or into the edge of the arena, and you die. Your own body is safe. Head to head, the shorter snake dies; the same length, both do.',
      'Boost to go faster. It costs length: you leave a trail of crumbs behind you while you boost, and a very short snake cannot boost at all.',
      'Online: pick a name and join a room of 12 snakes with real players from anywhere. Computer snakes fill the empty places and step aside the moment a player arrives. There is no clock: grow as long as you can, climb the top-10 list, and when you die, play again in the same room.',
      'Solo: one life, 3 minutes, against 11 computer snakes. Die and you lose. Alive when the clock runs out and you are ranked by length: finish in the top 3 to win.',
      'Party: 2 to 4 players on one screen, plus 4 computer snakes. Each round lasts 2 minutes and goes to the last player alive, or to the longest player when time runs out. The first to win 2 rounds wins the match.',
    ],
    controls: [
      ['Mouse', 'the snake heads toward the pointer; hold the button to boost (solo)'],
      ['A D or ← →, Space', 'turn, and boost (solo)'],
      ['Touch', 'drag anywhere to steer, hold BOOST to speed up (solo)'],
      ['Party keys', 'P1: A D turn, W boost · P2: ← → and ↑ · P3: J L and I · P4: Numpad 4 6 and 8'],
      ['Party on a phone', 'each player gets half the screen (2 players) or a corner (3 or 4): touch the left or right of yours to turn, both to boost'],
      ['Gamepads', 'one per player: the stick steers, A or the right trigger boosts'],
      ['P or Esc', 'pause (solo and party; an online room never stops)'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Snake Mela .io – Free Snake Game Online',
      intro: [
        'Snake Mela .io is a free snake game you play online in your browser, on phone or PC. Slither round a colourful village fair ground, eat sweets, grow long and cut off the other snakes. No download, no sign-up.',
        'It is a snake .io game with rangoli on the ground and fair stalls and bunting round the arena. Play online against real players, 3-minute solo matches against 11 computer snakes, or party mode with up to 4 friends on one screen or one phone.',
      ],
      versions:
        'Snake Mela .io also comes as a horror game: Soul Serpent .io is the same snake game in a graveyard at night, with skull-headed serpents, fog, lightning and a jump scare when you die.',
      faq: [
        ['Is Snake Mela .io free?', 'Yes. It is a free online snake game. There is nothing to download and no account to create.'],
        ['Is Snake Mela .io online multiplayer?', 'Yes. Play Online puts you in a room of 12 snakes with real players from anywhere, under the name you pick. When few people are online, computer snakes fill the room, and each one leaves as soon as a real player joins.'],
        ['Can I play with friends?', 'Yes, two ways. Press Play Online at the same time and you usually land in the same room, because new players are sent to the busiest room first. Or play party mode: 2 to 4 players on one keyboard, with gamepads, or on one phone.'],
        ['Can I play Snake Mela on my phone?', 'Yes. Drag anywhere to steer and hold the BOOST button to speed up. In party mode each player gets a part of the screen.'],
        ['How do I get long fast?', 'Cut in front of a bigger snake so its head hits your body: it dies and turns into a trail of food for you. Boost only when it wins you something, because boosting costs length.'],
        ['How do I win a solo match?', 'Stay alive for the 3 minutes and finish in the top 3 by length. If you die, the match is lost.'],
        ['Is there a scary version?', 'Yes. Soul Serpent .io is the same game in a haunted graveyard, with a jump scare when you die.'],
      ],
    },
  },

  // horror only: one page, so its text is under "horror" and there is no "normal" or "versions"
  'midnight-wicket': {
    howTo: [
      'You bat in a 10-over run chase against five ghost bowlers. The ghosts set a target between 112 and 132 runs, and you have 5 wickets.',
      'Every ball needs one tap. Tap as the ball reaches you: the better your timing, the bigger the shot, from 1 or 2 runs up to a four or a six.',
      'Tap far too early or too late and you edge it, or get caught behind. Miss a ball that is heading for the stumps and you are bowled.',
      'A new ghost bowls every over, each with his own trick: late reverse swing, a ball that vanishes in mid-air, a ball that stops dead and then carries on, a twin ball that lies to you, and a clay hand that grabs the ball off the pitch. After over 5 they come back with stronger tricks.',
      'Reach the target to survive the night. Lose all 5 wickets or run out of overs and the dead take you.',
      '2 Player online: one of you bats and the other bowls the ghosts, each on your own phone or computer. Before every ball the bowler picks a ghost and a length: full is on the stumps, short is a bouncer that can be caught. Each innings is 3 overs and 3 wickets, then you swap, and the higher score wins. Play a random opponent with Quick match, or send a friend your room link or 4-letter code.',
    ],
    controls: [
      ['Touch', 'tap anywhere to swing'],
      ['Mouse', 'click anywhere to swing'],
      ['Space or Enter', 'swing'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
      ['1 – 5, then F, G or S', '2 Player bowler: pick a ghost and a length (full, good, short)'],
      ['Space', '2 Player bowler: bowl'],
    ],
    horror: {
      h1: 'Midnight Wicket – Free Horror Cricket Game',
      intro: [
        'Midnight Wicket is a free horror cricket game you play in your browser, on phone or PC. It is midnight on a cremation ground, the pyres are burning, and five ghost bowlers have set you a target. Chase it in 10 overs, one tap per ball, before the dead take you. No download, no sign-up.',
        'It is a one-tap cricket batting game with a scary twist: the ghosts cheat. The ball vanishes, stops in the air, splits in two or is grabbed by a hand from the pitch, so you have to read each bowler and time every shot. A match takes about ten minutes, and every wicket you lose is a scare of its own.',
        'Or play 2 Player online with a friend: one bats, the other bowls the ghosts and picks every trick.',
      ],
      effects: [
        'A cremation ground at midnight: burning pyres, smoke and embers, a full moon, old trees hung with cloth, a temple, crows and fog.',
        'Five see-through ghost bowlers with glowing eyes and long hair, each with a voice of his own.',
        'Every wicket kills your batsman in a different way: dragged under the ground, taken by a ghost flying at you, turned to ash in the dark, or lifted away into the night.',
        'Hit three sixes in a row and an angry ghost lunges at the screen.',
        'Lose the match and all five ghosts gather round you for a gory jump scare.',
        'Wind, a low drone, crackling fires and a heartbeat when the chase gets tight.',
      ],
      faq: [
        ['Is Midnight Wicket free to play?', 'Yes. It is a free online cricket game. There is nothing to download and no account to create.'],
        ['Can I play it on my phone?', 'Yes. It plays on phones, tablets and computers, upright or sideways. Tap anywhere on the screen to swing. Turn the sound up for the full effect.'],
        ['How do I hit a six?', 'Timing. Tap just as the ball reaches the bat. A tap a little early or late still scores 1, 2 or 4 runs; far off, you edge it or get caught.'],
        ['How scary is it?', 'Quite. It has a dark cremation-ground setting, creepy sounds, a scare for every wicket and a gory jump scare with blood when you lose. It is not for young children.'],
        ['How long is a match?', 'A match is 10 overs of 6 balls, so about ten minutes. There are no levels: every match is a new chase with a new target.'],
        ['Is my score saved?', 'Yes. Your highest score and how many matches you survived are saved in your browser on this device.'],
        ['Can I play Midnight Wicket with a friend?', 'Yes. Press 2 Player online and then Play a friend, and send your friend the link or the 4-letter room code. Each of you plays on your own phone or computer: one bats, one bowls, and after 3 overs you swap.'],
        ['What if nobody is online?', 'Quick match finds a random opponent. If nobody comes within 20 seconds, you can play the computer ghost instead, or invite a friend.'],
        ['What happens if a player leaves a 2 Player match?', 'The player who stays wins, and the one who left loses the match.'],
      ],
    },
  },

  'sand-pour': {
    howTo: [
      'Tap or click a bottle to pick it up, then tap another bottle to pour into it.',
      'Sand only pours into an empty bottle or onto the same colour. Each bottle holds 4 layers.',
      'The whole top band of one colour pours at once, as much as fits.',
      'A bottle filled with a single colour gets a cork. Cork every colour to clear the level.',
      'Every level has a move budget. Use fewer moves for up to 3 stars. Run out of moves and the level is lost. Earn at least 1 star to unlock the next level.',
    ],
    controls: [
      ['Mouse / touch', 'tap a bottle, then the bottle to pour into'],
      ['1 – 9, 0', 'pick bottles 1 to 10'],
      ['Z, U or Backspace', 'undo the last pour'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Sand Pour – Free Sand Sort Puzzle Game',
      intro: [
        'Sand Pour is a free sand sort puzzle game you play right in your browser, on phone or PC. Pour streams of coloured sand from bottle to bottle until every bottle holds a single colour. No download, no sign-up: tap Play and you are sorting in seconds.',
        'If you like water sort, ball sort or other colour sort puzzles, you will feel at home, but here the sand really flows, grain by grain, with soft ASMR pouring sounds. It is a calm, relaxing brain game for a coffee break, and 20 levels take you from a 3-move warm-up to tight puzzles with only one spare bottle.',
      ],
      versions:
        'Sand Pour comes in two versions. The classic game is bright, calm and cosy. Sand Pour Horror is the same sort puzzle in a haunted crypt by candlelight, with cursed sand, creepy sounds and a jump scare when you run out of moves.',
      faq: [
        ['Is Sand Pour free to play?', 'Yes. Sand Pour is a free online game. There is nothing to download and no account to create.'],
        ['Can I play Sand Pour on my phone?', 'Yes. It plays on phones, tablets and computers in any modern browser, with touch or mouse.'],
        ['How is Sand Pour different from water sort puzzles?', 'The idea is the same, sort the colours into bottles, but the sand flows grain by grain and the whole top band of a colour pours at once. Every level also has a move budget, so you plan ahead instead of guessing.'],
        ['How do I get 3 stars?', 'Solve the level in close to the fewest moves. Keep an empty bottle free for as long as you can, and use Undo to take back a bad pour.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
        ['Is there a scary version of Sand Pour?', 'Yes. Sand Pour Horror is the same puzzle in a candlelit crypt, with a jump scare when you run out of moves.'],
      ],
    },
    horror: {
      h1: 'Sand Pour Horror – Free Scary Sort Puzzle Game',
      intro: [
        'Sand Pour Horror is a free scary puzzle game: the sand sort puzzle played in a haunted crypt by candlelight. Sort the cursed sand until every bottle holds one colour and is sealed with a wax seal. Run out of moves, and something comes for you… Play it free in your browser on phone or PC, no download.',
        'It is a horror game for people who love puzzles more than running and hiding: no monsters chase you, the fear comes from the dark, the sounds and the moment you know you have one move left.',
      ],
      effects: [
        'A dark stone crypt lit by flickering candles, with grimy bottles of cursed sand.',
        'Creepy ambient sound and a heavier, echoing pour.',
        'Bottles that rattle when you lose, then a jump scare: a ghoul with empty eye sockets lunges at the screen with a shriek, a red flash and a hard shake.',
        'Coffins instead of level tiles, and a blood-red, dripping "LOST" card.',
      ],
      versions:
        'Prefer it calm? The classic Sand Pour has the same 20 levels and rules in a bright, cosy look, with no scares.',
      faq: [
        ['Is Sand Pour Horror free?', 'Yes. It is a free online horror game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark crypt look, creepy sounds and a jump scare when you lose a level: a ghoul lunges at the screen with a shriek. It may be too scary for young children.'],
        ['Is it the same puzzle as Sand Pour?', 'Yes. The rules and the 20 levels are the same; only the look and the sound change.'],
        ['Can I play it on my phone?', 'Yes. It plays on phones, tablets and computers. Turn the sound up for the full effect.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
      ],
    },
  },

  'kart-clash': {
    howTo: [
      'Every match is 3 minutes in an arena with 8 karts: you and 7 rival karts.',
      'Ram other karts to damage them. The kart that pushes into the other deals the damage, and a boosting ram hits harder. At 0 HP a kart is knocked out.',
      'Every knockout scores a point. A knocked-out kart comes back a few seconds later as a see-through ghost before it rejoins the fight.',
      'Drift through turns to charge a boost (two levels), and let go to fire it.',
      'Drive through item boxes for power-ups: boost, shield, oil slick (spins out whoever drives over it) or shockwave.',
      'Finish in the top 3 to win the arena and unlock the next one. Spend the coins you earn on paint jobs and decals in the garage.',
    ],
    controls: [
      ['Arrow keys or WASD', 'drive and steer'],
      ['Space or Shift', 'drift (hold in a turn, let go to boost)'],
      ['E, Q, X, Ctrl or Enter', 'use your power-up'],
      ['Touch', 'stick on the left, DRIFT and power-up buttons on the right'],
      ['P or Esc', 'pause'],
      ['R', 'restart the match (in pause)'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Kart Clash .io – Free Kart Battle Arena Game',
      intro: [
        'Kart Clash .io is a free kart battle game you play online in your browser. Drift, boost and bump seven rival karts in fast 3-minute arena battles, grab power-ups, knock karts out and finish in the top 3. No download, no sign-up, and it plays on phone and PC.',
        'It mixes bumper cars, kart racing and an .io battle arena: 8 arenas get harder as you go, with ice, mud, boost pads and pinball bumpers. Win coins and paint your kart in the garage. A great quick car game for when you are bored.',
      ],
      versions:
        'Kart Clash comes in two versions. The classic game is a sunny, colourful arena. Kart Clash .io Horror is the same kart battle in an abandoned arena at midnight, with a skeleton crowd and a jump scare if you finish outside the top 3.',
      faq: [
        ['Is Kart Clash .io free?', 'Yes. It is a free online kart game. There is nothing to download and no account to create.'],
        ['Is Kart Clash .io multiplayer?', 'You battle 7 computer-controlled rival karts, so a match starts instantly with no waiting for other players.'],
        ['Can I play Kart Clash on my phone?', 'Yes. On a touch screen you get a stick to steer, and buttons to drift and use power-ups.'],
        ['How do I win more knockouts?', 'Charge a drift boost and ram karts while boosting: boosting rams hit harder. Use the shield when you are low on HP and drop oil slicks behind you when you are chased.'],
        ['Do paint jobs change how my kart drives?', 'No. Paint jobs and decals are looks only, so every race is fair.'],
        ['Is there a horror version of Kart Clash?', 'Yes. Kart Clash .io Horror is the same battle in a haunted midnight arena, with a jump scare when you lose.'],
      ],
    },
    horror: {
      h1: 'Kart Clash .io Horror – Free Scary Kart Battle Game',
      intro: [
        'Kart Clash .io Horror is a free scary kart game: the same kart battles in an abandoned arena at midnight. Broken floodlights flicker, a crowd of skeletons watches from the stands, and if you finish outside the top 3, the arena\'s dead driver comes for you. Play it free in your browser on phone or PC, no download.',
        'It is a horror racing game where the driving stays fast and fair, and only the world around you turns dark: you see what your headlights, the burning wrecks and the floodlights light up.',
      ],
      effects: [
        'A pitch-dark arena lit only by headlights, flickering floodlights, burning wrecks and boost flames.',
        'Gravestones and dead trees round the arena, blood stains and bones on the floor, and a crowd of skeletons in the stands.',
        'Drifting fog, bats, and lightning that lights up the whole arena for a moment, followed by thunder.',
        'Haunted sounds: an echo like an empty stadium, howling wind, crows, rattling chains, whispers, church bells for the countdown and a heartbeat in the last 10 seconds.',
        'The jump scare: a skull in a smashed racing helmet slams into the screen with a shriek, the glass cracks and bony hands reach in to take you.',
      ],
      versions:
        'Prefer it bright? The classic Kart Clash .io has the same 8 arenas, karts and power-ups in a sunny, colourful look, with no scares.',
      faq: [
        ['Is Kart Clash .io Horror free?', 'Yes. It is a free online horror game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark haunted arena, creepy sounds and a jump scare when you finish outside the top 3. It may be too scary for young children.'],
        ['Is the gameplay the same as Kart Clash .io?', 'Yes. The karts, power-ups and 8 arenas are the same; only the look and the sound change.'],
        ['Can I play it on my phone?', 'Yes. Touch controls show up as soon as you touch the screen. Use headphones for the full effect.'],
      ],
    },
  },

  'pumpkin-patch-merge': {
    howTo: [
      'Drag a plant onto the same plant to merge them: seed → sprout → vine → blossom → pumpkin → prize pumpkin.',
      'Tap the seed bag to drop a new seed (sometimes a sprout or a weed) into an empty spot.',
      'Fill the orders: drag the plant an order asks for onto its card. Fill every order to win the level.',
      'Pull two weeds together and both vanish. Rocks never move and take up space.',
      'On later levels seeds rain down by themselves, a little faster each time. If a seed falls and the patch is full, you lose.',
      'Earn coins and buy decorations for your farm. They earn coins every hour, even while the game is closed: tap Collect to take them.',
    ],
    controls: [
      ['Mouse / touch', 'drag plants to merge, move or fill orders'],
      ['Space or Enter', 'tap the seed bag'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['F', 'open your farm (title screen)'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Pumpkin Patch Merge – Free Farm Merge Puzzle Game',
      intro: [
        'Pumpkin Patch Merge is a free farm merge game you play in your browser. Merge seeds into sprouts, vines, blossoms and prize pumpkins, fill the orders before seeds rain onto a full patch, then spend your coins decorating your farm. No download, no sign-up, on phone or PC.',
        'It is a merge puzzle with a real challenge: 20 levels where you plan every merge, clear weeds and keep space free while the seed rain speeds up. Between levels, your farm keeps earning coins like an idle game, even while you are away. A cosy pumpkin game for autumn and Halloween.',
      ],
      versions:
        'Pumpkin Patch Merge comes in two versions. The classic game is a sunny garden. Pumpkin Patch Merge Horror is the same merge puzzle in a graveyard at midnight, with carved glowing pumpkins and a jump scare when the patch overflows.',
      faq: [
        ['Is Pumpkin Patch Merge free?', 'Yes. It is a free online merge game. There is nothing to download and no account to create.'],
        ['Can I play it on my phone?', 'Yes. Drag with your finger on a phone or tablet, or with the mouse on a computer.'],
        ['How do I stop the patch from filling up?', 'Merge often, pull weeds in pairs and keep the order plants coming. Fill orders as soon as you can: every filled order frees a spot.'],
        ['What does the farm do?', 'Decorations you buy with coins earn more coins every hour, even while the game is closed. The farm does not change the levels.'],
        ['Is my progress saved?', 'Yes. Your levels, coins and farm are saved in your browser on this device.'],
        ['Is there a Halloween horror version?', 'Yes. Pumpkin Patch Merge Horror is the same puzzle in a moonlit graveyard, with a jump scare when the patch overflows.'],
      ],
    },
    horror: {
      h1: 'Pumpkin Patch Merge Horror – Scary Halloween Merge Puzzle',
      intro: [
        'Pumpkin Patch Merge Horror is a free scary merge game: the pumpkin patch merge puzzle in a graveyard at midnight. Grow carved, glowing jack-o\'-lanterns between the gravestones and fill the orders. Let the patch fill up, and something rises from the soil… Play it free in your browser on phone or PC, no download.',
        'It is a Halloween horror game for people who love merge puzzles: no chases, just a creepy graveyard, eerie sounds and a heartbeat that grows louder as the patch fills.',
      ],
      effects: [
        'A moonlit graveyard with dead grass, a bare tree, gravestones and crosses around the patch.',
        'Pumpkins with carved faces lit from inside, a prize pumpkin with a wicked grin, and rocks that become small gravestones.',
        'Drifting fog, will-o\'-wisps, bats and a dark vignette that breathes.',
        'Eerie sounds: howling wind, owls, crows, a far-off church bell, a tiny shriek when you pull weeds and a heartbeat as the patch fills.',
        'The jump scare: a huge rotting jack-o\'-lantern lunges at the screen with a shriek while black roots grow in from the edges.',
      ],
      versions:
        'Prefer it cosy? The classic Pumpkin Patch Merge has the same 20 levels and farm in a sunny garden, with no scares.',
      faq: [
        ['Is Pumpkin Patch Merge Horror free?', 'Yes. It is a free online Halloween game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark graveyard look, eerie sounds and a jump scare when the patch overflows. It may be too scary for young children.'],
        ['Is it the same game as Pumpkin Patch Merge?', 'Yes. The merges, orders and 20 levels are the same; only the look and the sound change.'],
        ['Is my progress saved?', 'Yes. Your levels, coins and farm are saved in your browser on this device.'],
      ],
    },
  },

  'tractor-haul': {
    howTo: [
      'Drive your tractor and its trailer of loose pumpkins from the start to the barn.',
      'Pumpkins roll and bounce in the trailer. A hard, fast hit cracks a pumpkin, and a cracked pumpkin no longer counts.',
      'Deliver at least the number of pumpkins the level needs, or the run is lost.',
      'Roads have hills, ramps, sharp bumps, dips and wobbly plank bridges. Slow down before bumps and brake on the way down.',
      'Stars: 1 for finishing, more for delivering every pumpkin, and one for beating the target time.',
    ],
    controls: [
      ['Right arrow or D', 'gas'],
      ['Left arrow or A', 'brake / reverse'],
      ['Touch', 'gas and brake pedals on screen'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Tractor Haul – Free Tractor Driving Physics Game',
      intro: [
        'Tractor Haul is a free tractor driving game you play in your browser. Drive your tractor and trailer over bumpy hills and shaky bridges to the barn, but go too fast and the pumpkins crack: deliver them whole! No download, no sign-up, on phone or PC.',
        'It is a 2D physics driving game, like a hill climb game with cargo: every pumpkin rolls and bounces for real, so you balance speed and care on every slope. 20 farm levels of tractor trolley driving, from gentle fields to steep hills and wobbly plank bridges.',
      ],
      versions:
        'Tractor Haul comes in two versions. The classic game is a sunny farm. Tractor Haul Horror is the same drive at night through a haunted farm, with a rusty tractor, glowing jack-o\'-lanterns and a jump scare when you lose your load.',
      faq: [
        ['Is Tractor Haul free?', 'Yes. It is a free online tractor game. There is nothing to download and no account to create.'],
        ['Can I play Tractor Haul on my phone?', 'Yes. On a touch screen you get gas and brake pedals.'],
        ['Why do my pumpkins keep cracking?', 'A pumpkin cracks on a hit that is both fast and hard. Slow down before bumps, brake gently going downhill and cross bridges slowly.'],
        ['How do I get 3 stars?', 'Deliver every pumpkin and reach the barn within the target time.'],
        ['Is my progress saved?', 'Yes. Your stars and best times are saved in your browser on this device.'],
        ['Is there a scary version of Tractor Haul?', 'Yes. Tractor Haul Horror is the same haul through a haunted farm at night, with a jump scare when you lose.'],
      ],
    },
    horror: {
      h1: 'Tractor Haul Horror – Free Scary Driving Game',
      intro: [
        'Tractor Haul Horror is a free scary driving game: the same pumpkin haul at night, through a haunted farm. Drive a rusty tractor, keep your glowing jack-o\'-lanterns whole and reach the barn. Lose them, and something comes for you… Play it free in your browser on phone or PC, no download.',
        'It is a Halloween horror game built on a physics driving game, so every bump in the dark counts: one careless jump and your load is gone.',
      ],
      effects: [
        'A night farm under the moon, with fog, bats and flickering light.',
        'A rusty tractor hauling glowing jack-o\'-lanterns, with tombstones on the level select.',
        'Night sounds: wind, a low beating drone, crows and creaks, a heavier rattling engine and a wet crack when a pumpkin breaks.',
        'The jump scare: after a crash or a spill, an evil jack-o\'-lantern face lunges at the screen with a scream, a red flash and a hard shake.',
      ],
      versions:
        'Prefer daylight? The classic Tractor Haul has the same 20 levels and physics on a sunny farm, with no scares.',
      faq: [
        ['Is Tractor Haul Horror free?', 'Yes. It is a free online horror game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark night farm, creepy sounds and a jump scare when you lose a run. It may be too scary for young children.'],
        ['Is it the same game as Tractor Haul?', 'Yes. The roads, physics and 20 levels are the same; only the look and the sound change.'],
        ['Can I play it on my phone?', 'Yes. Gas and brake pedals show up on touch screens.'],
      ],
    },
  },

  'spice-belt': {
    howTo: [
      'Spice jars drop from chutes onto a conveyor belt: haldi, mirchi, dhaniya, jeera and namak.',
      'Flip the switches to send every jar to the box of its own spice. A switch locks once a jar reaches its middle, so flip in time.',
      'Cracked jars go to the kachra bin.',
      'A jar in the wrong box, or one that falls off the end of a belt, breaks. A 4th broken jar fails the level.',
      'The belt speeds up as you play, and shaky switches flip back by themselves.',
      'Stars: no broken jars = 3 stars, 1 broken = 2 stars, 2 or 3 broken = 1 star.',
    ],
    controls: [
      ['Mouse / touch', 'tap a switch to flip it'],
      ['1 – 9', 'flip switch 1 to 9'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Spice Belt – Free Conveyor Sorting Puzzle Game',
      intro: [
        'Spice Belt is a free sorting game you play in your browser. Spice jars ride the conveyor belt: flip the switches and send every jar of haldi, mirchi, dhaniya, jeera and namak to the right box before the belt speeds up! No download, no sign-up, on phone or PC.',
        'It is a quick-thinking conveyor belt puzzle with an Indian kitchen twist, like switching railway tracks for spice jars. 20 levels add more chutes, crossings, merging belts and shaky switches, so it turns into a real brain game for fast fingers.',
      ],
      faq: [
        ['Is Spice Belt free?', 'Yes. It is a free online puzzle game. There is nothing to download and no account to create.'],
        ['Can I play Spice Belt on my phone?', 'Yes. Tap the switches with your finger on a phone or tablet, or click them on a computer.'],
        ['What are haldi, mirchi, dhaniya and jeera?', 'They are Hindi names of everyday Indian spices: turmeric, chilli, coriander and cumin. Namak is salt.'],
        ['How do I get 3 stars?', 'Do not break a single jar. Watch the next jar from each chute and set the switches early, before the belt speeds up.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
      ],
    },
  },

  'trap-temple': {
    howTo: [
      'Run and jump through the temple and reach the real door to clear the room.',
      'Nothing is what it seems: fake doors burst into spikes, doors run away, floors fall, hidden spikes pop up, stones crush you from above and boulders roll at you.',
      'Some blocks are invisible until you bump into them.',
      'When you die, the room resets and you try again at once. Learn each trap and outsmart it.',
      'Clear all 15 rooms with as few deaths as you can.',
    ],
    controls: [
      ['Left / right arrows or A / D', 'run'],
      ['Space, up arrow or W', 'jump'],
      ['Touch', 'buttons on screen'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Trap Temple – Free Troll Platformer Game',
      intro: [
        'Trap Temple is a free troll platformer you play in your browser. It is a temple where nothing is what it seems: fake doors, falling floors and sneaky spikes. Can you clear all 15 rooms? No download, no sign-up, on phone or PC.',
        'If you like hard platformers, trap games and funny rage games, this one is for you. Every room tricks you once, then you know the trick and the fun is getting past it. Short rooms and instant restarts make it a perfect game to play when you are bored.',
      ],
      faq: [
        ['Is Trap Temple free?', 'Yes. It is a free online platformer. There is nothing to download and no account to create.'],
        ['What is a troll platformer?', 'A platform game that tricks you on purpose: the floor falls, the door runs away, the spikes hide. You learn each trap by falling for it once.'],
        ['Can I play Trap Temple on my phone?', 'Yes. Touch buttons show up on phones and tablets.'],
        ['How many levels are there?', '15 rooms, each with its own traps.'],
        ['Is my progress saved?', 'Yes. The room you reached and your deaths are saved in your browser on this device.'],
      ],
    },
  },

  'rickshaw-jam': {
    howTo: [
      'The street is jammed with auto-rickshaws. Each one faces a way and can only drive straight ahead.',
      'Tap an auto-rickshaw to drive it out of the grid.',
      'If another rickshaw is in the way, they crash and you lose a heart. You have 3 hearts.',
      'Pick the right order and clear every rickshaw to win.',
      'Stars = hearts left: clear a level with no crash for 3 stars.',
    ],
    controls: [['Mouse / touch', 'tap an auto-rickshaw to drive it out']],
    normal: {
      h1: 'Rickshaw Jam – Free Traffic Jam Puzzle Game',
      intro: [
        'Rickshaw Jam is a free traffic jam puzzle you play in your browser. Clear the traffic jam! Tap each auto-rickshaw to drive it out, but pick the order well: a crash costs you a heart. No download, no sign-up, on phone or PC.',
        'It is a car escape puzzle, like a parking jam game, set on a busy Indian street full of tuk-tuks. 30 levels go from a few rickshaws to packed jams where one wrong tap means a crash. Easy to learn, a quick brain game for any break.',
      ],
      faq: [
        ['Is Rickshaw Jam free?', 'Yes. It is a free online puzzle game. There is nothing to download and no account to create.'],
        ['Can I play Rickshaw Jam on my phone?', 'Yes. Just tap the rickshaws with your finger, or click them on a computer.'],
        ['How do I know which rickshaw to move first?', 'Look for a rickshaw with a clear road ahead of it to the edge. Moving it often frees the next one.'],
        ['How many levels are there?', '30 levels, from easy to tricky.'],
        ['Is my progress saved?', 'Yes. Your stars and the level you reached are saved in your browser on this device.'],
      ],
    },
  },
};
