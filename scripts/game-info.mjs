// The text shown under each game (and read by Google and AI tools): quick facts, what the game is, how to play, FAQ.
// Content only; scripts/info-section.mjs turns it into HTML. howTo / controls are shared by the classic and
// horror page of a game (with horror pages adding atmosphere-specific survival tips); each page has its own
// h1, facts, intro and FAQ so the two pages are not duplicates.
//   intro    — paragraphs; the first one carries the page's main keywords
//   facts    — [[label, value]] Quick Facts table for players, Google snippets and AI tools
//   versions — (games with a horror version) a short "classic or horror?" paragraph, linked to the other page
//   effects  — (horror pages) what makes it scary: the look, the sound and the jump scare
// Facts here must match the game's real rules (read them from the game's sim / levels, not from memory).
// Keywords: written for players' searches (free online games, no download, scary / jump scare games, and each
// genre's high-volume global terms), always as natural sentences, never as keyword lists.

const SNAKE_HOW_TO = [
  'Steer your snake round a round arena and eat the food lying about: every bite makes you longer. Snakes that die turn into a trail of food, so big kills mean big meals.',
  'Run your head into another snake\'s body, or into the edge of the arena, and you die. Your own body is safe. Head to head, the shorter snake dies; the same length, both do.',
  'Boost to go faster. It costs length: you leave a trail of crumbs behind you while you boost, and a very short snake cannot boost at all.',
  'Online: pick a name and join a room of 12 snakes with real players from anywhere. Computer snakes fill the empty places and step aside the moment a player arrives. There is no clock: grow as long as you can, climb the top-10 list, and when you die, play again in the same room.',
  'Solo: one life, 3 minutes, against 11 computer snakes. Die and you lose. Alive when the clock runs out and you are ranked by length: finish in the top 3 to win.',
  'Party: 2 to 4 players on one screen, plus 4 computer snakes. Each round lasts 2 minutes and goes to the last player alive, or to the longest player when time runs out. The first to win 2 rounds wins the match.',
];

const SNAKE_CONTROLS = [
  ['Mouse', 'the snake heads toward the pointer; hold the button to boost (solo)'],
  ['A D or ← →, Space', 'turn, and boost (solo)'],
  ['Touch', 'drag anywhere to steer, hold BOOST to speed up (solo)'],
  ['Party keys', 'P1: A D turn, W boost · P2: ← → and ↑ · P3: J L and I · P4: Numpad 4 6 and 8'],
  ['Party on a phone', 'each player gets half the screen (2 players) or a corner (3 or 4): touch the left or right of yours to turn, both to boost'],
  ['Gamepads', 'one per player: the stick steers, A or the right trigger boosts'],
  ['P or Esc', 'pause (solo and party; an online room never stops)'],
  ['M', 'sound on / off'],
];

const SAND_POUR_HOW_TO = [
  'Tap or click a bottle to pick it up, then tap another bottle to pour into it.',
  'Sand only pours into an empty bottle or onto the same colour. Each bottle holds 4 layers.',
  'The whole top band of one colour pours at once, as much as fits.',
  'A bottle filled with a single colour gets a cork. Cork every colour to clear the level.',
  'Every level has a move budget. Use fewer moves for up to 3 stars. Run out of moves and the level is lost. Earn at least 1 star to unlock the next level.',
];

const BOXYARD_HOW_TO = [
  'A match lasts 3 minutes: five cars in a harbour yard full of containers, with real players online or four computer-driven rivals. Wreck the most cars to win. If two cars share the lead when time runs out, sudden death goes on until one of them is ahead.',
  'To play online, press PLAY ONLINE. QUICK MATCH puts you with whoever is there; WITH FRIENDS opens a room with a link and a 4-letter code to share. Up to five players; computer-driven cars take the free seats.',
  'Drive into a box to pick up what is inside. You can carry two items and swap between them; a box is full again a few seconds later.',
  'Fire rockets: every throw leaves straight ahead of your car, and a rocket then chases the car with the ring round it. A rocket box holds one of four kinds: Boom blows up, Sky shoots a car into the air, Flip lays it on its roof, and Turbo makes it race off at three times its top speed and crash.',
  'Throw tyres (they roll fast and bounce off walls), magnets (they pull a car to you) and paint bombs (they fly over containers and cover a windscreen).',
  'When a rocket is after you, turn hard, get behind a container or use a shield.',
  'Use nitro for a burst of speed and ram someone with it, or a shield that blocks hits for 5 seconds.',
  'Every car has 100 health. A repair kit heals 50 over 3 seconds, but a hit stops it, so hide behind a container first. A wrecked car is back after 3 seconds.',
  'Hold a long drift for a free boost when you let go. The yellow ramps lead to a jackpot box on a container roof: a rocket and a magnet at once.',
  'Win matches against the computer for stars: 1 on Easy, 2 on Normal and 3 on Hard. Stars open new car colours in the garage.',
];

const KART_CLASH_HOW_TO = [
  'Every match is 3 minutes in an arena with 8 karts: you and 7 rival karts.',
  'Ram other karts to damage them. The kart that pushes into the other deals the damage, and a boosting ram hits harder. At 0 HP a kart is knocked out.',
  'Every knockout scores a point. A knocked-out kart comes back a few seconds later as a see-through ghost before it rejoins the fight.',
  'Drift through turns to charge a boost (two levels), and let go to fire it.',
  'Drive through item boxes for power-ups: boost, shield, oil slick (spins out whoever drives over it) or shockwave.',
  'Finish in the top 3 to win the arena and unlock the next one. Spend the coins you earn on paint jobs and decals in the garage.',
];

const PUMPKIN_MERGE_HOW_TO = [
  'Drag a plant onto the same plant to merge them: seed → sprout → vine → blossom → pumpkin → prize pumpkin.',
  'Tap the seed bag to drop a new seed (sometimes a sprout or a weed) into an empty spot.',
  'Fill the orders: drag the plant an order asks for onto its card. Fill every order to win the level.',
  'Pull two weeds together and both vanish. Rocks never move and take up space.',
  'On later levels seeds rain down by themselves, a little faster each time. If a seed falls and the patch is full, you lose.',
  'Earn coins and buy decorations for your farm. They earn coins every hour, even while the game is closed: tap Collect to take them.',
];

const TRACTOR_HAUL_HOW_TO = [
  'Drive your tractor and its trailer of loose pumpkins from the start to the barn.',
  'Pumpkins roll and bounce in the trailer. A hard, fast hit cracks a pumpkin, and a cracked pumpkin no longer counts.',
  'Deliver at least the number of pumpkins the level needs, or the run is lost.',
  'Roads have hills, ramps, sharp bumps, dips and wobbly plank bridges. Slow down before bumps and brake on the way down.',
  'Stars: 1 for finishing, more for delivering every pumpkin, and one for beating the target time.',
];

const BASTI_HOW_TO = [
  'Your car drives forward on its own. Steer it through the village lanes, and brake or boost to keep ahead of whoever is following you in the rear mirror.',
  'Escape through 6 levels in one run: the basti (village), the khet (fields), the shamshaan (cremation ground), the riverbank, the bridge and the highway. Reach the end of the highway to win.',
  'She catches you if she gets right behind your car. Every crash into walls, trees or animals damages the car and slows it down; at full damage the engine dies.',
  'Some village lanes are dead ends. Hold R to reverse out of a wrong lane or off a wall: she cannot catch you while you reverse.',
  'In the shamshaan the engine stalls a few times. Tap Space 3 times to start it again, fast.',
  'The bridge has broken railings. Drive off the deck where the railing is gone and the car falls into the river.',
  'The fear needle on the dashboard moves only while she can be seen behind you: the nearer she is, the higher it goes.',
  'Lost? Press Enter to try again from the level you were in, or N to start from the beginning.',
];

export const GAME_INFO = {
  'boxyard-brawl': {
    howTo: BOXYARD_HOW_TO,
    controls: [
      ['WASD or arrow keys', 'drive'],
      ['Space', 'hold in a turn to drift'],
      ['Click', 'throw straight ahead, or use an item'],
      ['Mouse up or down', 'how far a paint bomb goes'],
      ['Q or right click', 'swap your two items'],
      ['R', 'reset the car when it is stuck'],
      ['Touch', 'left thumb drives; THROW (it picks the target for you), SWAP and DRIFT buttons on the right'],
      ['Esc or P', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Boxyard Brawl – Multiplayer Car Crash & Derby Game',
      facts: [
        ['Genre', '3D Car Crash, Car Battle, Demolition Derby'],
        ['Match', '3 minutes, 5 cars; the most wrecks wins'],
        ['Multiplayer', 'Online, up to 5 players: quick match, or a friends’ room with a link and a 4-letter code'],
        ['Single player', 'Against 4 computer-driven cars'],
        ['Levels', 'Easy, Normal and Hard'],
        ['Power-ups', '10: four rockets (Boom, Sky, Flip, Turbo), tyre, magnet, paint bomb, nitro, shield, repair kit'],
        ['Controls', 'WASD or arrows and the mouse, or touch stick and buttons'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones held sideways)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
      ],
      intro: [
        'Boxyard Brawl is a free multiplayer 3D car crash game you play online in your browser, with friends, with other players or against the computer. Ram your rivals until their cars fall apart, or race between the shipping containers of a colourful harbour yard, hide round a corner, grab a rocket, and blow up the car that comes looking for you. No download and no sign-up, on PC, Chromebook or phone.',
        'It is a cartoon car battle with the crashes of a demolition derby and the tricks of a game of hide and seek. Up to five players share the yard online, and computer-driven cars take the free seats. Each of those drives its own way: Boomer is always on the attack, Shadow hits and hides, Hawk throws from afar and Tank simply drives into you. Cars dent, smoke and fall apart, and three minutes later there is one winner.',
      ],
      faq: [
        ['Is Boxyard Brawl free?', 'Yes. It is a free online car game. There is nothing to download and no account to create.'],
        ['Is Boxyard Brawl multiplayer?', 'Yes. Up to five players fight online in one match, each on their own phone or computer. A quick match starts after 10 seconds at most, and computer-driven cars take the seats nobody has. You can also play alone against four of them.'],
        ['How do I play with my friends?', 'Press PLAY ONLINE and then WITH FRIENDS. Send your friends the link, or tell them the 4-letter code, and press START when everybody is there. Whoever comes later waits in the room and is in the next match.'],
        ['What happens if my connection breaks during a match?', 'The game connects again by itself. Your seat is kept for a minute, and a computer driver steers your car in the meantime, so you come back to the same car and the same score.'],
        ['Can I play it on my phone?', 'Yes. Hold the phone sideways: your left thumb drives, and the THROW, SWAP and DRIFT buttons are under your right. A throw aims itself at the car with the ring round it.'],
        ['Is it a car crash game?', 'Yes. Hard crashes cost the other car health, dent it and make it smoke, and at zero it blows up. The style is colourful and cartoon-like: it is a fight, not a realistic crash simulator.'],
        ['Is it a demolition derby game?', 'Much like one: you win by wrecking the other cars, and ramming them works. But you also fire rockets, throw tyres, magnets and paint bombs, and you can hide and repair your car.'],
        ['How do I heal my car?', 'Pick up a repair kit; the boxes are in the four corners of the yard. It heals 50 health over 3 seconds. Use it out of sight, because being hit stops the repair.'],
        ['What are the stars for?', 'They open new car colours in the garage. You win them in matches against the computer; online matches give no stars. The colours change only the look, not how the car drives.'],
        ['Does the game save my progress?', 'Yes. Your stars, car colour, best results and settings are saved in your browser on that device.'],
      ],
    },
  },
  'basti-se-bhaago': {
    howTo: BASTI_HOW_TO,
    controls: [
      ['A / D or Left / Right arrows', 'steer'],
      ['W or Up arrow', 'boost'],
      ['S or Down arrow', 'brake'],
      ['R (hold)', 'reverse'],
      ['L', 'headlights on / off (night version)'],
      ['Space x 3', 'restart a stalled engine'],
      ['Enter / N', 'start; after losing, retry the level / start over'],
    ],
    normal: {
      h1: 'Basti Se Bhaago: Village Escape – Free 3D Car Escape Game',
      facts: [
        ['Genre', 'First-person 3D Car Escape, Chase, Driving'],
        ['Levels', '6 levels in one run: village, fields, cremation ground, riverbank, bridge, highway'],
        ['Controls', 'Keyboard: A / D or arrows to steer, W boost, S brake, R reverse; or touch buttons on phones'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones in landscape)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Light: a woman in a red saree follows your car by day, with no blood or gore'],
      ],
      intro: [
        'Basti Se Bhaago: Village Escape is a free first-person 3D car escape game you play online in your browser. You are in the driver\'s seat of an old car on a sunny day in an Indian village, and a woman in a red saree is following you in the rear mirror. Get out of the basti, across the fields and the bridge, and onto the highway — no download or sign-up.',
        'The car drives forward by itself, so every second is about steering: narrow lanes and dead ends in the village, goats, dogs and buffaloes running across the road, an engine that stalls in the cremation ground and a bridge with broken railings. Crashes slow the car down, and she never stops coming. The low-poly retro look is made in the style of old PS1 games.',
      ],
      versions:
        'Basti Se Bhaago comes in two versions. Village Escape is the day version: the same road with a woman in a red saree following you and no gore. Haunted Village Escape is the night version for older players (16+), with a chudail, headlights on a dying battery, blood and jump scares.',
      faq: [
        ['Is Basti Se Bhaago free?', 'Yes. It is a free online car game. There is nothing to download and no account to create.'],
        ['How do I win?', 'Drive through all 6 levels without being caught or falling off the bridge, and reach the end of the highway. The win screen shows your time.'],
        ['What happens when I take a wrong lane?', 'Some village lanes are dead ends. Hold R to reverse out quickly: she cannot catch you while you are reversing.'],
        ['Why did my car stop in the cremation ground?', 'The engine stalls there a few times. Tap Space 3 times to start it again.'],
        ['Do I have to start from the beginning when I lose?', 'No. Press Enter to try again from the level you lost in, or N to start the whole run again.'],
        ['Can I play it on my phone?', 'Yes. Turn the phone sideways: steer with the ◀ and ▶ buttons in the bottom corners, with BRAKE above ◀ and BOOST above ▶.'],
        ['Is there a scarier version?', 'Yes. Basti Se Bhaago: Haunted Village Escape is the night version, with a chudail, gore and jump scares. It is for players aged 16 and over.'],
      ],
    },
    horror: {
      h1: 'Basti Se Bhaago: Haunted Village Escape – Scary Horror Car Game',
      warning: ['16+ only.', 'This version has blood, gore and loud jump scares. It is not for children: younger players should play the day version, Village Escape, instead.'],
      howTo: [
        ...BASTI_HOW_TO,
        'At night your headlights run on a battery that drains while they are on, twice as fast while you boost. Pick up the spare batteries lying on the road to recharge, or press L to save power — and drive in the dark.',
      ],
      facts: [
        ['Genre', 'First-person Horror Car Escape, Chase, Survival Driving'],
        ['Levels', '6 night levels in one run: village, fields, cremation ground, riverbank, bridge, highway'],
        ['Controls', 'Keyboard: A / D or arrows to steer, W boost, S brake, R reverse, L headlights; or touch buttons on phones'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones in landscape)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Age', '16+: blood, gore and jump scares'],
        ['Scares', 'A chudail in the rear mirror, gore by the road, jump scares, a scream when you are caught'],
      ],
      intro: [
        'Basti Se Bhaago: Haunted Village Escape is a free horror car game you play online in your browser. It is night in a haunted Indian village, the power keeps failing, and a chudail is coming after your car. Drive out through the fog, the fields, a burning shamshaan and a broken bridge before she reaches you — no download or sign-up.',
        'You see everything from the driver\'s seat: the road only as far as your headlights reach, her shape growing in the rear mirror, and the fear needle climbing on the dashboard. The headlight battery runs down, the engine stalls among the pyres, and she does not always stay behind the car. Made in a retro PS1 horror style for players who love scary chase games.',
      ],
      effects: [
        'Night in a haunted village: thick fog, flickering windows, ash falling over the burning pyres, a pale moon and drifting mist in the fields.',
        'Only your headlights light the road, and their battery runs out. With the lights off you drive in near darkness.',
        'A chudail chases your car: you see her in the rear mirror, and sometimes she is suddenly on the road, at the windscreen, at your window or in the back seat.',
        'Gore: bodies and blood by the road, and blood on the glass after she hits the car.',
        'Night sounds: wind, dogs howling far off, your heartbeat and her payal (anklet bells) ringing faster as she nears, whispers, creaking wood and screams.',
        'The jump scare: when she catches you or you fall from the bridge, her face flies at the screen with a scream.',
      ],
      versions:
        'Too scary? Basti Se Bhaago: Village Escape is the same road by day, with a woman in a red saree following your car and no blood, gore or jump scares.',
      faq: [
        ['Is Basti Se Bhaago: Haunted Village Escape free?', 'Yes. It is a free online horror car game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'Very. It has blood, gore and loud jump scares, so it is for players aged 16 and over. Children should play the day version, Village Escape.'],
        ['What does the battery on the dashboard do?', 'It powers your headlights. It drains while they are on, faster while you boost, and spare batteries on the road give some of it back. When it is empty the lights go out until you pick up the next one.'],
        ['How do I win?', 'Survive all 6 levels without being caught or falling off the bridge, and reach the end of the highway.'],
        ['Is it the same game as Village Escape?', 'The road, the levels and the rules are the same. The night version adds the headlight battery, the chudail\'s scares, gore and the jump scare when you lose.'],
        ['Can I play it on my phone?', 'Yes. Turn the phone sideways: steer with the ◀ and ▶ buttons in the bottom corners, with BRAKE above ◀ and BOOST above ▶.'],
      ],
    },
  },
  // a horror game whose classic version has its own name and page (Snake Mela .io, below); build-site TWINS
  'soul-serpent-io': {
    howTo: [
      ...SNAKE_HOW_TO,
      'Listen for the heartbeat audio cue in the dark graveyard: it speeds up whenever another serpent closes in through the fog.',
    ],
    controls: SNAKE_CONTROLS,
    horror: {
      h1: 'Soul Serpent .io – Free Snake Game Online & Worm .io',
      facts: [
        ['Genre', 'Horror Snake .io, Multiplayer Arena'],
        ['Modes', 'Online Multiplayer (12-snake rooms), Solo (3 min), Local Party (2–4 players)'],
        ['Controls', 'Mouse, Keyboard (WASD / Arrows), Touch, Gamepads'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Dark graveyard, lightning, creeping heartbeat, jump scare on death'],
      ],
      intro: [
        'Soul Serpent .io is a free horror snake .io game you play online in your browser on phone, Chromebook, or PC. Your skull-headed serpent hunts glowing souls in a graveyard at night among gravestones, crosses, bones, and flickering candles. Eat, grow long, and cut off rival serpents before their coils trap you — no download or sign-up.',
        'If you enjoy classic slither-style .io arena games with a scary twist, fog drifts over the graves while lightning lights up the spiked arena fence. Play online multiplayer against real players worldwide, 3-minute solo matches against 11 computer serpents, or 2 to 4 player local party mode on one keyboard or one phone.',
      ],
      effects: [
        'A graveyard at night: gravestones, crosses, bones and flickering candles, dead trees and tombs outside a spiked iron fence.',
        'Serpents with skull heads and glowing ghostly bodies, hunting souls and soul flames.',
        'Fog drifting over the graves, and lightning that lights up the whole graveyard, followed by thunder.',
        'Haunted sounds: wind, a low drone, whispers from left and right, a far bell, and a heartbeat that speeds up when another serpent gets close.',
        'The jump scare: when you die, a rotting viper lunges at the screen with its fangs dripping venom, and LOST drips down in blood. In party mode it strikes at the end of every round.',
      ],
      versions:
        'Prefer it bright without scares? Snake Mela .io is the same snake .io game set on a colourful village fair ground with sweets to eat and no jump scares.',
      faq: [
        ['Is Soul Serpent .io free?', 'Yes. It is a free online horror snake .io game. There is nothing to download and no account to create.'],
        ['Is Soul Serpent .io online multiplayer?', 'Yes. Play Online puts you in a room of 12 serpents with real players from anywhere, under the name you pick. When few people are online, computer serpents fill the room, and each one leaves as soon as a real player joins.'],
        ['Can I play with friends?', 'Yes, two ways. Press Play Online at the same time and you usually land in the same room, because new players are sent to the busiest room first. Or play party mode: 2 to 4 players on one keyboard, with gamepads, or on one phone.'],
        ['Can I play it on my phone or Chromebook?', 'Yes. On phones drag anywhere to steer and hold the BOOST button to speed up; in party mode each player gets a part of the screen. On Chromebook and PC you can use the mouse, keyboard, or gamepads. Turn the sound up for the full effect.'],
        ['How scary is it?', 'It has a dark graveyard, creepy sounds and a jump scare when you die. It may be too scary for young children.'],
        ['How do I get long fast?', 'Cut in front of a bigger snake so its head hits your body: it dies and turns into a trail of food for you. Boost only when it wins you something, because boosting costs length.'],
        ['Is my best length saved?', 'Yes. Your best length, matches played and top 3 finishes are saved in your browser on this device.'],
      ],
    },
  },

  // the classic version of Soul Serpent .io, at its own URL (built from the same game)
  'snake-mela-io': {
    howTo: SNAKE_HOW_TO,
    controls: SNAKE_CONTROLS,
    normal: {
      h1: 'Snake Mela .io – Free Multiplayer Snake .io Game',
      facts: [
        ['Genre', 'Snake .io, Multiplayer Arena'],
        ['Modes', 'Online Multiplayer (12-snake rooms), Solo (3 min), Local Party (2–4 players)'],
        ['Controls', 'Mouse, Keyboard (WASD / Arrows), Touch, Gamepads'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None (family-friendly classic version)'],
      ],
      intro: [
        'Snake Mela .io is a free multiplayer snake .io game you play online right in your browser on phone, Chromebook, or PC. Slither across a colourful village fair ground, eat sweets, grow long, and cut off rival snakes so they crash into you — no download or login.',
        'Built for fans of fast slither-style snake games and quick games to play when bored, Snake Mela .io offers three ways to play: 12-snake online multiplayer rooms against real players, 3-minute solo matches against 11 bots, or local 2 to 4 player party mode on one keyboard, gamepads, or one shared touch screen.',
      ],
      versions:
        'Snake Mela .io also comes as a scary horror game: Soul Serpent .io is the same snake .io game in a graveyard at night, with skull-headed serpents, fog, lightning and a jump scare when you die.',
      faq: [
        ['Is Snake Mela .io free?', 'Yes. It is a free online snake .io game. There is nothing to download and no account to create.'],
        ['Is Snake Mela .io online multiplayer?', 'Yes. Play Online puts you in a room of 12 snakes with real players from anywhere, under the name you pick. When few people are online, computer snakes fill the room, and each one leaves as soon as a real player joins.'],
        ['Can I play with friends on one keyboard or online?', 'Yes, two ways. Press Play Online at the same time and you usually land in the same room, because new players are sent to the busiest room first. Or play party mode: 2 to 4 players on one keyboard, with gamepads, or on one phone.'],
        ['Can I play Snake Mela on my phone or Chromebook?', 'Yes. On touch screens drag anywhere to steer and hold BOOST to speed up, or split the screen for 2 to 4 players. On Chromebook and desktop you can play with mouse, keyboard, or gamepads.'],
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
      h1: 'Midnight Wicket – Online Cricket Games & Horror Batting',
      facts: [
        ['Genre', 'Cricket Batting, 2 Player Online, Horror Sports'],
        ['Modes', 'Solo (10-over run chase) & 2 Player Online (3-over bat & bowl duel)'],
        ['Controls', 'One-tap / click / Space to bat; 1–5 + F/G/S to bowl in 2P'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Cremation ground at midnight, wicket scares, gory finale jump scare'],
      ],
      intro: [
        'Midnight Wicket is a free online cricket game with a supernatural horror twist, built for instant play in your browser on phone, Chromebook, or PC. Step onto a midnight cremation ground where burning pyres light the pitch and five ghost bowlers set you a 10-over target. Time every ball with one tap before the dead take your wickets — no download or sign-up.',
        'More than a standard batting game, Midnight Wicket turns every over into a mind game: ghosts bowl late reverse swing, vanishing deliveries, balls that freeze mid-air, twin illusions, and clay hands rising from the pitch.',
        'Prefer competing against people? Open 2 Player online cricket to play Quick match or invite a friend by room link or 4-letter code: one bats, the other bowls the ghosts and chooses every trick and ball length, then swap after 3 overs.',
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
        ['Can I play this cricket game on my phone or Chromebook?', 'Yes. It plays in any modern browser on phones, tablets, Chromebooks, and PCs, upright or sideways. Tap anywhere on the screen or press Space to swing. Turn the sound up for the full effect.'],
        ['How do I hit a six?', 'Timing. Tap just as the ball reaches the bat. A tap a little early or late still scores 1, 2 or 4 runs; far off, you edge it or get caught.'],
        ['How scary is it?', 'Quite. It has a dark cremation-ground setting, creepy sounds, a scare for every wicket and a gory jump scare with blood when you lose. It is not for young children.'],
        ['How long is a match?', 'A solo match is 10 overs of 6 balls, so about ten minutes. A 2 Player online match is 3 overs per innings, then roles swap.'],
        ['Is my score saved?', 'Yes. Your highest score, matches survived, and 2P online wins are saved in your browser on this device.'],
        ['Can I play 2 player cricket online with a friend?', 'Yes. Press 2 Player online and then Play a friend, and send your friend the link or the 4-letter room code. Each of you plays on your own phone or computer: one bats, one bowls, and after 3 overs you swap.'],
        ['What if nobody is online?', 'Quick match finds a random opponent. If nobody comes within 20 seconds, you can play the computer ghost instead, or invite a friend.'],
        ['What happens if a player leaves a 2 Player match?', 'The player who stays wins, and the one who left loses the match.'],
      ],
    },
  },

  'sand-pour': {
    howTo: SAND_POUR_HOW_TO,
    controls: [
      ['Mouse / touch', 'tap a bottle, then the bottle to pour into'],
      ['1 – 9, 0', 'pick bottles 1 to 10'],
      ['Z, U or Backspace', 'undo the last pour'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Sand Pour – Free Sand Sort & Color Sort Puzzle',
      facts: [
        ['Genre', 'Sand Sort, Color Sort Puzzle, ASMR Casual'],
        ['Levels', '20 handcrafted levels with 3-star move budgets'],
        ['Controls', 'Tap / click bottles, keys 1–0, Z/U to undo'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no timer, no download, no sign-up'],
        ['Scares', 'None (calm classic version; optional Horror edition available)'],
      ],
      intro: [
        'Sand Pour is a free sand sort and color sort puzzle game you play online in your browser on phone, Chromebook, or PC. Pour streams of colored (coloured) sand from bottle to bottle until each bottle holds a single color — no download, no login, and no timer.',
        'Built for fans of water sort, ball sort, and relaxing ASMR puzzle games, Sand Pour simulates flowing grains of sand with soft pouring audio. Work through 20 brain-teasing levels from an easy 3-move warm-up to tight sorting challenges with a single spare bottle — ideal as a calm game to play when bored.',
      ],
      versions:
        'Sand Pour comes in two versions. The classic game is bright, calm and cosy. Sand Pour Horror is the same color sort puzzle in a haunted crypt by candlelight, with cursed sand, creepy sounds and a jump scare when you run out of moves.',
      faq: [
        ['Is Sand Pour free to play?', 'Yes. Sand Pour is a free online color sort puzzle game. There is nothing to download and no account to create.'],
        ['Can I play Sand Pour on my phone or Chromebook?', 'Yes. It plays on phones, tablets, Chromebooks, and computers in any modern browser, with touch, mouse, or keyboard shortcuts (1–0 and Z to undo).'],
        ['How is Sand Pour different from water sort or ball sort puzzles?', 'The core sorting rule is familiar — match colors into separate bottles — but here sand flows grain by grain with ASMR sound effects, and each level has a move budget instead of a countdown timer so you plan ahead.'],
        ['How do I get 3 stars?', 'Solve the level in close to the fewest moves. Keep an empty bottle free for as long as you can, and use Undo to take back a bad pour.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
        ['Is there a scary version of Sand Pour?', 'Yes. Sand Pour Horror is the same puzzle in a candlelit crypt, with a jump scare when you run out of moves.'],
      ],
    },
    horror: {
      h1: 'Sand Pour Horror – Scary Sand Color Sort Puzzle',
      howTo: [
        ...SAND_POUR_HOW_TO,
        'Watch your remaining moves closely in the crypt: using Undo early prevents hitting zero moves and triggering the ghoul jump scare.',
      ],
      facts: [
        ['Genre', 'Horror Puzzle, Scary Color Sort'],
        ['Levels', '20 crypt levels with move budgets'],
        ['Controls', 'Tap / click bottles, keys 1–0, Z/U to undo'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Candlelit crypt, rattling bottles, ghoul jump scare when out of moves'],
      ],
      intro: [
        'Sand Pour Horror is a free scary color sort puzzle: the sand sort game played inside a dark stone crypt by candlelight. Sort cursed sand from bottle to bottle until every bottle holds one colour and seals with wax. Run out of moves, and something comes for you — free in your browser on phone, Chromebook, or PC.',
        'It is a horror puzzle game for players who love tense logic challenges rather than chasing monsters: every move counts as the ambient audio deepens and bottles rattle on your final turn.',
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
        ['Is Sand Pour Horror free?', 'Yes. It is a free online horror puzzle game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark crypt look, creepy sounds and a jump scare when you lose a level: a ghoul lunges at the screen with a shriek. It may be too scary for young children.'],
        ['Is it the same puzzle as Sand Pour?', 'Yes. The rules and the 20 levels are the same; only the look and the sound change.'],
        ['Can I play it on my phone?', 'Yes. It plays on phones, tablets and computers. Turn the sound up for the full effect.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
      ],
    },
  },

  'kart-clash': {
    howTo: KART_CLASH_HOW_TO,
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
      h1: 'Kart Clash .io – Free Car & Racing Games Online',
      facts: [
        ['Genre', 'Kart Racing, Bumper Car Battle Arena, .io'],
        ['Modes', '3-minute 8-kart arena battles across 8 unlockable tracks'],
        ['Controls', 'WASD / Arrows + Space to drift, or touch stick & buttons'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, instant start, no download or login'],
        ['Scares', 'None (sunny classic version; optional Horror edition available)'],
      ],
      intro: [
        'Kart Clash .io is a free kart racing and battle arena game you play online in your browser. Drift around corners, charge boosts, and smash into 7 rival karts in fast 3-minute matches across 8 arenas — no download, no sign-up, and instant play on phone, Chromebook, or PC.',
        'Combining bumper car chaos, arcade kart racing, and .io arena knockouts, each track mixes ice, mud, boost pads, and pinball bumpers. Collect power-ups like shields and oil slicks, finish in the top 3 to unlock new arenas, and customize your ride in the garage.',
      ],
      versions:
        'Kart Clash comes in two versions. The classic game is a sunny, colourful arena. Kart Clash .io Horror is the same kart battle in an abandoned arena at midnight, with a skeleton crowd and a jump scare if you finish outside the top 3.',
      faq: [
        ['Is Kart Clash .io free?', 'Yes. It is a free online kart racing game. There is nothing to download and no account to create.'],
        ['Is Kart Clash .io multiplayer?', 'You battle 7 computer-controlled rival karts, so a match starts instantly with no waiting for other players.'],
        ['Can I play Kart Clash on my phone or Chromebook?', 'Yes. On touch screens you get a stick to steer and buttons to drift and trigger power-ups; on Chromebook and PC use Arrow keys or WASD plus Space to drift.'],
        ['How do I win more knockouts?', 'Charge a drift boost and ram karts while boosting: boosting rams hit harder. Use the shield when you are low on HP and drop oil slicks behind you when you are chased.'],
        ['Do paint jobs change how my kart drives?', 'No. Paint jobs and decals are looks only, so every race is fair.'],
        ['Is there a horror version of Kart Clash?', 'Yes. Kart Clash .io Horror is the same battle in a haunted midnight arena, with a jump scare when you lose.'],
      ],
    },
    horror: {
      h1: 'Kart Clash .io Horror – Scary Kart Racing Battle Game',
      howTo: [
        ...KART_CLASH_HOW_TO,
        'Use your headlights, flickering floodlights, and burning wrecks to spot rivals in the dark and hold a top-3 spot before the final 10-second heartbeat.',
      ],
      facts: [
        ['Genre', 'Horror Kart Racing, Scary Battle Arena, .io'],
        ['Modes', '3-minute midnight matches across 8 haunted arenas'],
        ['Controls', 'WASD / Arrows + Space to drift, or touch controls'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Pitch-dark stadium, skeleton stands, dead-driver jump scare if outside top 3'],
      ],
      intro: [
        'Kart Clash .io Horror is a free scary kart racing game: fast bumper car arena battles set inside an abandoned midnight stadium. Flickering floodlights and headlights cut through the fog while skeletons watch from the stands — finish outside the top 3, and the dead driver lunges at you.',
        'All 8 arenas, drift boosts, and power-ups stay fair and responsive, turning the lights down for horror racing fans playing on phone, Chromebook, or PC with zero downloads.',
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
        ['Is Kart Clash .io Horror free?', 'Yes. It is a free online horror racing game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark haunted arena, creepy sounds and a jump scare when you finish outside the top 3. It may be too scary for young children.'],
        ['Is the gameplay the same as Kart Clash .io?', 'Yes. The karts, power-ups and 8 arenas are the same; only the look and the sound change.'],
        ['Can I play it on my phone?', 'Yes. Touch controls show up as soon as you touch the screen. Use headphones for the full effect.'],
      ],
    },
  },

  'pumpkin-patch-merge': {
    howTo: PUMPKIN_MERGE_HOW_TO,
    controls: [
      ['Mouse / touch', 'drag plants to merge, move or fill orders'],
      ['Space or Enter', 'tap the seed bag'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['F', 'open your farm (title screen)'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Pumpkin Patch Merge – Free Farm Idle Merge Puzzle',
      facts: [
        ['Genre', 'Merge-2 Puzzle, Cozy Farm, Idle Decoration'],
        ['Levels', '20 levels + persistent farm that earns hourly idle coins'],
        ['Controls', 'Drag with mouse or finger; Space / Enter for seed bag'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None (cozy classic version; optional Horror edition available)'],
      ],
      intro: [
        'Pumpkin Patch Merge is a free farm merge puzzle game you play online in your browser on phone, Chromebook, or PC. Merge matching plants from seeds to sprouts, vines, blossoms, and prize pumpkins to fulfill orders before seed rain overflows your garden — no download or sign-up.',
        'Mixing strategic merge-2 board management with relaxing idle farm progression, 20 levels challenge you to clear weeds, work around rocks, and keep empty tiles open while coins you earn buy decorations that generate hourly idle income even while the browser is closed.',
      ],
      versions:
        'Pumpkin Patch Merge comes in two versions. The classic game is a sunny garden. Pumpkin Patch Merge Horror is the same merge puzzle in a graveyard at midnight, with carved glowing pumpkins and a jump scare when the patch overflows.',
      faq: [
        ['Is Pumpkin Patch Merge free?', 'Yes. It is a free online merge game. There is nothing to download and no account to create.'],
        ['Can I play it on my phone or Chromebook?', 'Yes. Drag plants with your finger on a phone or tablet, or with a mouse/trackpad on Chromebook and PC.'],
        ['How do I stop the patch from filling up?', 'Merge often, pull weeds in pairs and keep the order plants coming. Fill orders as soon as you can: every filled order frees a spot.'],
        ['What does the farm do?', 'Decorations you buy with coins earn more coins every hour, even while the game is closed. The farm does not change the levels.'],
        ['Is my progress saved?', 'Yes. Your levels, coins and farm are saved in your browser on this device.'],
        ['Is there a Halloween horror version?', 'Yes. Pumpkin Patch Merge Horror is the same puzzle in a moonlit graveyard, with a jump scare when the patch overflows.'],
      ],
    },
    horror: {
      h1: 'Pumpkin Patch Merge Horror – Scary Halloween Merge Game',
      howTo: [
        ...PUMPKIN_MERGE_HOW_TO,
        'When the heartbeat grows louder on the board, merge weeds in pairs and clear low-tier orders immediately so falling seeds do not fill the last gravestone tile.',
      ],
      facts: [
        ['Genre', 'Halloween Horror Puzzle, Scary Merge-2'],
        ['Levels', '20 graveyard levels + persistent farm'],
        ['Controls', 'Drag with mouse or finger; Space / Enter for seed bag'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Moonlit graveyard, glowing jack-o\'-lanterns, jump scare on overflow'],
      ],
      intro: [
        'Pumpkin Patch Merge Horror is a free Halloween merge game: grow carved, glowing jack-o\'-lanterns between gravestones under a blood moon. Merge matching plants and fill orders before falling seeds overflow the cursed patch — no download, on phone, Chromebook, or PC.',
        'Designed for puzzle fans who enjoy spooky seasonal atmosphere, eerie wind, bats, and a rising heartbeat warn you as space runs out before something lunges from the soil.',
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
        ['Is Pumpkin Patch Merge Horror free?', 'Yes. It is a free online Halloween merge game you play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark graveyard look, eerie sounds and a jump scare when the patch overflows. It may be too scary for young children.'],
        ['Is it the same game as Pumpkin Patch Merge?', 'Yes. The merges, orders and 20 levels are the same; only the look and the sound change.'],
        ['Is my progress saved?', 'Yes. Your levels, coins and farm are saved in your browser on this device.'],
      ],
    },
  },

  'tractor-haul': {
    howTo: TRACTOR_HAUL_HOW_TO,
    controls: [
      ['Right arrow or D', 'gas'],
      ['Left arrow or A', 'brake / reverse'],
      ['Touch', 'gas and brake pedals on screen'],
      ['R', 'restart the level'],
      ['P or Esc', 'pause'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Tractor Haul – Free 2D Tractor & Car Driving Games',
      facts: [
        ['Genre', '2D Physics Driving, Tractor Trolley, Hill Climb Cargo'],
        ['Levels', '20 farm levels (hills, ramps, plank bridges) with 3-star targets'],
        ['Controls', 'A / D or Left / Right arrows, or on-screen pedals'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None (sunny classic version; optional Horror edition available)'],
      ],
      intro: [
        'Tractor Haul is a free 2D tractor driving and physics game you play online in your browser. Hitch up a trolley full of loose pumpkins and drive across bumpy hills, dips, and wobbly plank bridges to the barn — no download or sign-up on phone, Chromebook, or PC.',
        'Built for fans of hill climb driving and Indian tractor trolley games, every pumpkin bounces and rolls independently using real 2D physics. Hit a slope too fast and your cargo cracks, so balance speed and careful braking across 20 farm levels to earn 3 stars.',
      ],
      versions:
        'Tractor Haul comes in two versions. The classic game is a sunny farm. Tractor Haul Horror is the same drive at night through a haunted farm, with a rusty tractor, glowing jack-o\'-lanterns and a jump scare when you lose your load.',
      faq: [
        ['Is Tractor Haul free?', 'Yes. It is a free online tractor driving game. There is nothing to download and no account to create.'],
        ['Can I play Tractor Haul on my phone or Chromebook?', 'Yes. On touch screens you get gas and brake pedals, and on Chromebook or PC you drive with A/D or the Left and Right arrow keys.'],
        ['Why do my pumpkins keep cracking?', 'A pumpkin cracks on a hit that is both fast and hard. Slow down before bumps, brake gently going downhill and cross bridges slowly.'],
        ['How do I get 3 stars?', 'Deliver every pumpkin and reach the barn within the target time.'],
        ['Is my progress saved?', 'Yes. Your stars and best times are saved in your browser on this device.'],
        ['Is there a scary version of Tractor Haul?', 'Yes. Tractor Haul Horror is the same haul through a haunted farm at night, with a jump scare when you lose.'],
      ],
    },
    horror: {
      h1: 'Tractor Haul Horror – Scary Haunted Tractor Driving Game',
      howTo: [
        ...TRACTOR_HAUL_HOW_TO,
        'Take extra care on dark downhill slopes and plank bridges: spilling or cracking too many glowing jack-o\'-lanterns immediately triggers the night scare.',
      ],
      facts: [
        ['Genre', 'Horror Physics Driving, Haunted Tractor Game'],
        ['Levels', '20 night farm levels'],
        ['Controls', 'A / D or Left / Right arrows, or touch pedals'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Moonlit haunted farm, creepy audio, jack-o\'-lantern jump scare on loss'],
      ],
      intro: [
        'Tractor Haul Horror is a free scary driving game: haul glowing jack-o\'-lanterns in a rusty tractor trailer through a haunted farm at night. Every bump, ramp, and shaky bridge in the dark matters because losing your cargo brings a jump scare — play free in your browser on phone, Chromebook, or PC.',
        'It combines real 2D hill-climb cargo physics with spooky Halloween sound design, fog, and bats for players looking for a quick scary driving challenge.',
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
        ['Is Tractor Haul Horror free?', 'Yes. It is a free online horror driving game you play in your browser, with no download and no account.'],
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
      h1: 'Spice Belt – Free Conveyor Color Sorting Puzzle Game',
      facts: [
        ['Genre', 'Color Sorting, Conveyor Belt Puzzle, Fast Reaction'],
        ['Levels', '20 levels with merging belts, crossings, and shaky switches'],
        ['Controls', 'Tap / click switches or press keys 1–9'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None'],
      ],
      intro: [
        'Spice Belt is a free color sorting and conveyor belt puzzle game you play online in your browser on phone, Chromebook, or PC. Flip railway-style track switches to route colorful Indian spice jars — haldi, mirchi, dhaniya, jeera, and namak — into matching boxes before the belt speeds up.',
        'If you enjoy fast factory sorting games and quick brain games to play when bored, 20 handcrafted levels introduce extra chutes, crossings, cracked jars for the kachra bin, and shaky switches that snap back on their own.',
      ],
      faq: [
        ['Is Spice Belt free?', 'Yes. It is a free online color sorting puzzle game. There is nothing to download and no account to create.'],
        ['Can I play Spice Belt on my phone or Chromebook?', 'Yes. Tap switches with your finger on phone or tablet, or click / press number keys 1–9 on Chromebook and PC.'],
        ['What are haldi, mirchi, dhaniya and jeera?', 'They are Hindi names of everyday Indian spices: turmeric, chilli, coriander and cumin. Namak is salt, and the kachra bin is for cracked jars.'],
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
      h1: 'Trap Temple – Free Arcade & Troll Platformer Game',
      facts: [
        ['Genre', 'Troll Platformer, Trap Adventure, Rage Game'],
        ['Levels', '15 sneaky rooms with instant-reset retries'],
        ['Controls', 'WASD / Arrow keys + Space, or on-screen touch buttons'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None (troll traps & surprises, no horror scares)'],
      ],
      intro: [
        'Trap Temple is a free troll platformer and trap game you play online in your browser on phone, Chromebook, or PC. Run and jump through 15 deceptive temple rooms where fake doors sprout spikes, safe floors drop away, and exit doors run away from you — no download or sign-up.',
        'Built for fans of sneaky rage platformers and hard trap adventures, every room resets the instant you die so trial-and-error feels fast, funny, and addictive when you want a quick challenge when bored.',
      ],
      faq: [
        ['Is Trap Temple free?', 'Yes. It is a free online troll platformer. There is nothing to download and no account to create.'],
        ['What is a troll platformer?', 'A trap platformer game that tricks you on purpose: the floor falls, the door runs away, and spikes hide until you step near them. You learn each trap by falling for it once.'],
        ['Can I play Trap Temple on my phone or Chromebook?', 'Yes. On-screen touch buttons appear automatically on phones and tablets, while Chromebook and PC players use WASD or Arrow keys and Space.'],
        ['How many levels are there?', '15 rooms, each with its own traps and surprises.'],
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
      h1: 'Rickshaw Jam – Free Car Parking Game & Traffic Puzzle',
      facts: [
        ['Genre', 'Parking Jam, Car Escape, Traffic Logic Puzzle'],
        ['Levels', '30 street-grid levels with 3-heart star scoring'],
        ['Controls', 'One-tap / click any auto-rickshaw'],
        ['Platforms', 'Web browser (Phone, Tablet, Chromebook, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'None'],
      ],
      intro: [
        'Rickshaw Jam is a free parking jam and car escape puzzle game you play online in your browser on phone, Chromebook, or PC. Untangle a packed street of colourful tuk-tuks (auto-rickshaws) by tapping each vehicle out in the right order — no download or login.',
        'Like classic traffic jam and unblock-car puzzles, each auto-rickshaw can only drive straight ahead in the direction it faces. One crash costs a heart out of 3, turning 30 quick levels into an addictive logic puzzle when you are bored.',
      ],
      faq: [
        ['Is Rickshaw Jam free?', 'Yes. It is a free online parking jam puzzle. There is nothing to download and no account to create.'],
        ['Can I play Rickshaw Jam on my phone or Chromebook?', 'Yes. Tap any tuk-tuk auto-rickshaw with your finger on mobile or click it with a mouse or trackpad on Chromebook and PC.'],
        ['How do I know which rickshaw to move first?', 'Look for a rickshaw with a clear road ahead of it to the edge. Moving it often frees the next one.'],
        ['How many levels are there?', '30 levels, from easy warm-ups to tightly packed traffic jams.'],
        ['Is my progress saved?', 'Yes. Your stars and the level you reached are saved in your browser on this device.'],
      ],
    },
  },
};
