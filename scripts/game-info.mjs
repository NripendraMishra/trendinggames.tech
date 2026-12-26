// The text shown under each game (and read by Google and AI tools): quick facts, what the game is, how to play, FAQ.
// Content only; scripts/info-section.mjs turns it into HTML. howTo / controls are shared by the classic and
// horror page of a game (with horror pages adding atmosphere-specific survival tips); each page has its own
// h1, facts, intro and FAQ so the two pages are not duplicates.
//   intro    — paragraphs; the first one carries the page's main keywords
//   facts    — [[label, value]] Quick Facts table for players, Google snippets and AI tools
//   versions — (games with a horror version) a short "classic or horror?" paragraph, linked to the other page
//   related  — the part before or after this game: { heading, text, name, url }
//   effects  — (horror pages) what makes it scary: the look, the sound and the jump scare
// Facts here must match the game's real rules (read them from the game's sim / levels, not from memory).
// Keywords: written for players' searches (free online games, no download, scary / jump scare games, and each
// genre's high-volume global terms), always as natural sentences, never as keyword lists.

// the same rules told two ways: Snake Mela starts with friends on one screen, Soul Serpent with the graveyard
const SNAKE_MELA_HOW_TO = [
  'With friends on one screen: 2 to 4 of you share one keyboard, gamepads or a single phone, with 4 computer snakes in the ring. A round lasts 2 minutes, and the last player alive takes it; if time runs out, the longest one does. Win 2 rounds and the match is yours.',
  'Play Online: type a name and you are in a fair ground of 12 snakes with real players. There is no clock, so grow for as long as you like and climb the top-10 list. If you crash, start again in the same room.',
  'Solo: 3 minutes and one life against 11 computer snakes. Be among the 3 longest at the end to win.',
  'Eat the sweets on the ground. Each one adds length, and a snake that crashes leaves a long line of them behind.',
  'Do not touch another snake\'s body or the edge of the ring with your head. Crossing your own body is fine. When two heads meet, the longer snake survives.',
  'Boost for a short sprint. You pay for it in length, so save it for a snake you are about to cut off.',
];

const SOUL_SERPENT_HOW_TO = [
  'Move through the graveyard and swallow the glowing souls between the stones. The more you take, the longer your serpent grows.',
  'Fog and darkness hide what is coming, so use your ears: the heartbeat speeds up when another serpent\'s head is near you.',
  'One touch is the end. Your skull against another serpent\'s body, or against the spiked fence, kills you. In a skull to skull crash the shorter one dies, and equal ones both do.',
  'To kill, cross in front of a serpent so that it runs into your side. Its body breaks up into souls: get there before the others do.',
  'Hold boost to escape or to strike. It burns your own length and drops souls behind you, and a serpent that is too short cannot do it at all.',
  'Choose your night: an online room of 12 serpents that never closes, 3 minutes alone against 11 computer serpents where only the top 3 win, or a party for 2 to 4 on one screen.',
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

const PAINTBALL_BRAWL_HOW_TO = [
  'Ten players start in a yard full of shipping containers, each in a colour of their own. Shoot paint at the others to bring them into your team.',
  'Every ball that hits covers 10% of a body with your colour. The one who covers all 100% gets the player, who then fights on in that colour. Five balls leave the gun every second.',
  'A body can carry several colours at once. Each new hit takes its paint from the other colours on it, so nobody can steal a player with one lucky last shot.',
  'Are you being painted? Get behind a container and find a green medicine pack: it cleans off half a body of paint. It helps only as long as you still have your own colour. There are 12 packs, in tunnels and on roofs, and a new one comes 20 seconds after one is taken.',
  'Whoever joins a new team starts clean and cannot be hit for 2 seconds. Team mates cannot hurt each other.',
  'Use the heights: ramps and crates lead onto the containers, and the gaps between the roofs are made for jumping.',
  'The match ends when everybody wears one colour, or after 8 minutes. Then the biggest team wins; if two are equally big, the one with more paint on all bodies.',
  'You get 10 points for a hit and 50 for every player you bring into your team.',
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

const CRICKET_DUEL_HOW_TO = [
  'Both sides bat once and bowl once. You have as many wickets as overs, and the side with more runs wins.',
  'Batting, before the ball: look at the little map of the field, choose the off side or the on side, and pick a shot.',
  'Batting, while the ball comes: a yellow ring closes on a white one where the ball will land. Press any arrow at the moment they meet. The better your timing, the harder you hit it.',
  'Match the shot to the ball: drive, loft and sweep for balls that land near you, cut and pull for short ones. Up is the front foot and down the back foot; with left and right the game picks the foot for you.',
  'Bowling, before each over: pick your bowler (fast, medium pace, off-spin or leg-spin) and one of five fields.',
  'Bowling, before each ball: choose the line and the length on the grid, then the movement and the speed. An over may have two short balls and two yorkers at most.',
  'Stop the meter in the green and the ball lands right where you aimed. Yellow makes it stray a little, and red is a no-ball: one run, and a free hit for the batter.',
  'You can be bowled, caught or out leg before wicket (LBW). Runs and fielding go by themselves, so it is only you against the other player.',
];

export const GAME_INFO = {
  'paintball-brawl': {
    howTo: PAINTBALL_BRAWL_HOW_TO,
    controls: [
      ['WASD or arrow keys', 'run'],
      ['Mouse', 'look and aim'],
      ['Left click', 'shoot; hold it to keep firing'],
      ['Right click', 'hold it to zoom in and aim at rivals far away'],
      ['Space', 'jump'],
      ['Touch', 'left thumb runs; swipe on the right to aim, hold FIRE to shoot; JUMP and ZOOM buttons'],
      ['Esc', 'let go of the mouse: pause against bots; an online match goes on'],
      ['M', 'sound on / off'],
    ],
    normal: {
      h1: 'Paintball Brawl – Multiplayer 3D Paintball Shooting Game',
      facts: [
        ['Genre', '3D Paintball, Third-Person Shooter, Gun Game'],
        ['Match', '10 players, 10 colours, up to 8 minutes; one colour for all, or the biggest team, wins'],
        ['Multiplayer', 'Online, up to 10 players: quick match, or a friends’ room with a link and a 4-letter code'],
        ['Single player', 'Against 9 bots'],
        ['Weapon', 'A paint gun: 10% of a body per hit, 5 shots a second, no reloading'],
        ['Healing', '12 medicine packs, each cleans off 50%'],
        ['Controls', 'WASD or arrows and the mouse; touch buttons on a phone or tablet'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet'],
        ['Price & Account', '100% Free, no download, no sign-up'],
      ],
      intro: [
        'Paintball Brawl is a free multiplayer 3D shooting game you play online in your browser, with friends, with other players or against bots. Ten players start in ten colours, and everybody has a paint gun. Cover a rival in your colour from head to toe and they fight on in your team, until the whole yard is one colour or the clock runs out. No download and no sign-up.',
        'It is a gun game without blood: nobody is knocked out of the match. Get painted over and you change sides, and you can still win with your new team. Between the containers of a colourful harbour yard you hide behind crates, jump from roof to roof, run for medicine before the last of your colour is gone, and watch the biggest team grow. Every colour also has its own sign, such as a star, a heart or a bolt, so you can tell the teams apart without relying on colour.',
      ],
      faq: [
        ['Is Paintball Brawl free?', 'Yes. It is a free online shooting game. There is nothing to download and no account to create.'],
        ['Is Paintball Brawl multiplayer?', 'Yes. Up to ten players fight online in one match, each on their own computer, phone or tablet. A quick match starts after 10 seconds at most, and bots take the places nobody has. You can also play alone against nine bots.'],
        ['How do I play with my friends?', 'Press PLAY ONLINE and then WITH FRIENDS. Send your friends the link, or tell them the 4-letter code, and press START when everybody is there.'],
        ['Can I play it on my phone?', 'Yes. Hold the phone sideways: the left thumb runs, the right thumb aims and shoots. The game helps you a little with aiming, and phones and computers play in the same online match.'],
        ['Is it a gun game?', 'Yes, with paint instead of bullets. You aim and shoot as in other 3D gun games, but there is no blood and nobody dies: a player who is covered in paint joins the team that painted them.'],
        ['How do I bring a player into my team?', 'Your colour has to cover the whole body. A clean player takes ten hits. If others have already painted that player too, your hits replace their paint as well, so the one who keeps hitting gets the player, not the one who happens to shoot last.'],
        ['Can I get my old colour back?', 'Not with medicine: once another colour covers you completely, you belong to that team. But you can be painted over again and change sides once more.'],
        ['What does the medicine do?', 'A pack gives you back half a body of your own colour. Take it while you are only partly painted. A green marker shows the nearest pack when you need one.'],
        ['How long is a match?', 'Eight minutes at most. It ends as soon as everybody wears one colour; against bots that often takes only one to two minutes.'],
        ['Who wins the match?', 'The colour everybody wears, or the biggest team after 8 minutes. You see YOU WIN! when the colour you started with wins and you are still wearing it.'],
        ['What happens if my connection breaks during a match?', 'The game connects again by itself. Your place is kept for a minute, and a bot plays for you in the meantime.'],
      ],
    },
  },
  'cricket-duel': {
    howTo: CRICKET_DUEL_HOW_TO,
    controls: [
      ['Left / right arrow', 'before the ball: bat to the on side or the off side'],
      ['1 to 5', 'before the ball: pick the shot'],
      ['Any arrow key', 'while the ball comes: play the shot (this press is your timing)'],
      ['Mouse', 'click any button instead: shots, where to bowl, movement, speed, field'],
      ['Space', 'bowling: start the meter, press again to stop it and bowl'],
      ['Touch', 'shots under the left thumb, four big arrows under the right; to bowl, tap where the ball should land, then Bowl'],
      ['Esc', 'menu: pause against the computer; an online match goes on'],
    ],
    normal: {
      h1: 'Cricket Duel – 3D Cricket Game Online for 1 or 2 Players',
      facts: [
        ['Genre', '3D Cricket, Sports Game, 2 Player Game'],
        ['Match', 'Both sides bat and bowl: 2, 3 or 5 overs each, with as many wickets as overs'],
        ['2 players', 'Online, each on their own phone or computer: a friend by link or 4-letter code, or a quick match with anyone (2 overs)'],
        ['1 player', 'Against the computer: Easy, Medium or Hard'],
        ['Batting', 'Defence, drive, cut, pull, sweep and loft, off the front or the back foot'],
        ['Bowling', 'Fast, medium pace, off-spin and leg-spin: line, length, swing or turn, and speed'],
        ['Fields', '5 ready-made fields; the fielders run, catch and throw by themselves'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones held sideways)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
      ],
      intro: [
        'Cricket Duel is a free 3D cricket game you play online in your browser, against a friend or against the computer. One of you bats, the other one bowls, and then you swap: whoever makes more runs wins. It runs on a computer and on a phone, with no download and no sign-up.',
        'It is a real contest between bat and ball. The bowler decides where the ball lands, whether it swings or turns, how fast it comes and where the fielders stand. The batter reads the field, picks a shot and has to time it. You play in a full 3D stadium by day or under floodlights, with a crowd that roars for every six, an umpire, LBW decisions with a replay, free hits and a scorecard for both sides at the end.',
      ],
      faq: [
        ['Is Cricket Duel free?', 'Yes. It is a free online cricket game. There is nothing to download and no account to create.'],
        ['Can I play cricket online with a friend?', 'Yes. Press Play a friend and then Open a room, and send your friend the link or the 4-letter code. Each of you plays on your own phone or computer: one bats, the other bowls, and then you swap.'],
        ['Is it real PvP, player against player?', 'Yes. Online, two people play every ball at the same time, each on their own phone or computer: one chooses and times the ball, the other chooses and times the shot. Then you swap. You only meet the computer if you choose it.'],
        ['Can I play alone?', 'Yes. Press Play the computer, choose 2, 3 or 5 overs and Easy, Medium or Hard. The computer bats and bowls by the same rules as you.'],
        ['Does it work on my phone?', 'Yes. Hold the phone sideways. The shots are under your left thumb and four big arrows under the right one. Players on phones and on computers can play each other.'],
        ['How do I hit a six?', 'Pick the loft for a full ball, or the pull for a short one, and press an arrow just when the yellow ring closes on the white one. With perfect timing the ball can fly over the rope; too early or too late, and it may be caught.'],
        ['Which shot goes with which ball?', 'Drive, loft and sweep are for balls that land near you, and the sweep only for spin. Cut and pull are for short balls. The defence keeps out almost anything that is straight, but brings few runs.'],
        ['How does bowling work?', 'Pick a bowler and a field before each over. Before each ball, choose where it should land, how it moves and how fast it is. Then a meter runs: stop it in the green and the ball lands where you aimed, in the red and it is a no-ball and the next ball is a free hit.'],
        ['Do I have to run or move the fielders?', 'No. The batters take the runs that are safe, and the fielders run, catch and throw by themselves. You decide on the shot, the timing, the ball and the field.'],
        ['How long is a match?', 'As long as you like: 2, 3 or 5 overs for each side, 6 balls an over. A quick match is always 2 overs.'],
        ['What if nobody is there for a quick match?', 'After 20 seconds the game offers you a match against the computer. You can also keep waiting.'],
        ['What happens if my connection breaks?', 'The match waits 30 seconds for you and goes on where it stopped. If you do not come back, the other player wins.'],
      ],
    },
  },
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
  'basti-se-bhaago-2': {
    howTo: [
      'Your car drives forward on its own. Steer it along a mountain road full of bends, brake before the sharp ones, and keep away from open edges: past them the car falls into the gorge.',
      'Naina comes after your car. Braking, crashing or slowing down lets her catch up, so keep moving. She cannot grab you while you reverse off a wall.',
      'Find her 5 things: a payal (anklet), a chunri (scarf), a bus ticket, a chitthi (letter) and a photo. One lies glowing on the road in each of Levels 1 to 5. Drive over it to take it; a board on the screen tells you when it is near and on which side.',
      'Bring all 5 home. Reach the end without them and the driver does not survive the night. You can go back to any open level for a thing you missed, and what you find stays found.',
      'Crashes, animals and falling rocks damage the car. At full damage the engine dies, and a car that stands still belongs to Naina.',
      'In Level 4 the road forks, and one way ends at a broken bridge. Look at the wet footprints before each fork, and remember that Naina\'s feet are on backwards.',
      'In Level 5 the tank is nearly empty. Reach the only petrol pump before it runs dry: steer into its bay and the car pulls up by itself.',
      'In Level 6 the brakes fail on the way down. Scrape along the hillside and plough through the heaps of gravel to lose speed before the bends.',
    ],
    controls: [
      ['A / D or Left / Right arrows', 'steer'],
      ['W or Up arrow', 'go faster'],
      ['S or Down arrow', 'brake'],
      ['R (hold)', 'reverse'],
      ['L', 'headlights on / off'],
      ['Mouse drag', 'look around inside the car; double-click to look ahead again'],
      ['Space or Esc', 'pause'],
      ['Space', 'in the ending: give Naina one of her things'],
      ['Enter', 'skip an ending'],
      ['On a phone', '◀ ▶ on the left steer; on the right TEZ goes faster, BRAKE slows down, PEECHE (hold) reverses and LIGHT is for the headlights'],
      ['Drag a finger', 'look around inside the car; let go to look at the road again'],
    ],
    related: {
      heading: 'The first game',
      text: 'Pahadi Raasta begins where Basti Se Bhaago ended, with the driver out of the village and on the way home. You do not need to know the first game to play this one. It has a retro PS1 look and a day version without gore.',
      name: 'Basti Se Bhaago',
      url: '/basti-se-bhaago/',
    },
    horror: {
      h1: 'Basti Se Bhaago 2: Pahadi Raasta – Free Hindi Horror Driving Game',
      warning: ['16+ only.', 'This game has blood, death and loud, sudden jump scares. It is not for children.'],
      facts: [
        ['Genre', 'First-person 3D Horror Driving, Chase, Survival'],
        ['Levels', '6: mountain road, deodar forest, old tunnel, broken bridges, deserted hill station, the last descent'],
        ['Length', 'About 15 to 20 minutes if you never lose'],
        ['Endings', '2, depending on whether you bring back all 5 of Naina\'s things'],
        ['Language', 'Hindi voices; menus and subtitles in Hindi written in English letters. Also in English and in Spanish, each on its own page'],
        ['Controls', 'Keyboard: A / D or arrows to steer, W faster, S brake, R reverse, L headlights; or touch buttons on phones'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones held sideways)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Age', '16+: blood, death and jump scares'],
      ],
      intro: [
        'Basti Se Bhaago 2: Pahadi Raasta is a free horror driving game you play online in your browser. It is 2 am on a closed mountain road, home is on the other side, and the radio has one piece of advice: do not give anyone a lift. Then your headlights find a woman by the road. Her name is Naina, and her feet are on backwards — no download or sign-up.',
        'You see it all in first person, from the driver\'s seat: bends above a deep gorge, a black deodar forest, a tunnel that was shut years ago, and a hill station that everybody has left. A Pichal Peri from Indian ghost stories is after your car, and she does not always stay behind it. The picture is clear and moonlit this time, with spoken Hindi voices.',
        'There is a price for getting home. Naina\'s 5 lost things lie along the road, and a driver who arrives without them does not live to see the morning. Find them all to learn what happened to her on that rainy night.',
      ],
      effects: [
        'Nights so dark that you see only what your headlights reach: haze between the trees, a moonlit gorge, failing lamps in an old tunnel.',
        'Naina: at the side of the road, in the rear mirror, and in places where you do not expect her.',
        'Animals that burst out of the dark in front of the car, and rocks that come down the hillside.',
        'Sound made for headphones: whispers, crying, a bell, a payal that rings nearer, and her voice on the car radio.',
        'Scares spread over every level, with blood, red flashes and loud screams.',
        'Every way of losing ends with her: caught, out of petrol, or with a dead engine.',
      ],
      faq: [
        ['Is Basti Se Bhaago 2 free?', 'Yes. It is a free online horror game you play in your browser, with nothing to download and no account to create.'],
        ['How scary is it?', 'Very. It has sudden jump scares, loud screams, blood and death, so it is for players aged 16 and over. There is no version of this game without the scares.'],
        ['Can I play it on my phone?', 'Yes. Hold the phone sideways: your left thumb steers with ◀ and ▶, and your right has TEZ (faster), BRAKE, PEECHE (reverse) and LIGHT. On most phones the game fills the whole screen; on an iPhone it plays inside the browser page. If a call comes in, the game pauses.'],
        ['Do I need to know Hindi?', 'Not if you pick another language. This page has the Hindi game: Hindi voices, with menus and subtitles in Hindi written in English letters. The game also comes in English, with English voices, and in Spanish, with Spanish text. Choose the language at the top of the menu; your levels and the things you have found go with you.'],
        ['Do I have to play the first game before this one?', 'No. The story starts fresh on the mountain road. The first Basti Se Bhaago is a separate game, set in a village.'],
        ['Why did the driver die after I reached home?', 'You arrived without all 5 of Naina\'s things. Open the level list in the menu, go back for the ones you missed, and then finish Level 6 again.'],
        ['Which road is right at the forks in Level 4?', 'Look at the wet footprints that cross the road before the fork. Naina\'s feet are on backwards, so the safe road is the one her toes point away from. Her voice calls from the wrong one.'],
        ['How do I slow down when the brakes fail?', 'In Level 6, steer into the heaps of gravel at the side of the road, or scrape along the hillside. Scraping damages the car, so do it in short touches.'],
        ['Do I have to start from the beginning when I lose?', 'No. You can go on from a little further back, or start the level again. Finished levels and the things you have found are saved in your browser on this device.'],
      ],
    },
  },

  // the same game in other languages: see LANGUAGE_PAGES in build-site.mjs
  'basti-se-bhaago-2/en': {
    howTo: [
      'The car keeps moving on its own. You steer, and you decide how fast: brake before the sharp bends, because past an open edge there is only the gorge.',
      'Stay ahead of Naina. Every crash and every second at low speed brings her closer. While you reverse off a wall she cannot grab you.',
      'Pick up her 5 lost things by driving over them: an anklet, a scarf, a bus ticket, a letter and a photo. There is one in each of Levels 1 to 5, glowing on the road, and a board on the screen says when it is near and on which side.',
      'Take all 5 home. With even one missing, the driver dies at the end of the night. Missed one? Choose its level in the menu and go back; what you already found stays yours.',
      'Keep the car alive. Crashes, animals and falling rocks damage it, and once the engine dies she comes for you.',
      'Level 4: the road forks and one side ends at a broken bridge. Read the wet footprints before each fork, and remember that her feet are on backwards.',
      'Level 5: you are almost out of petrol. Find the one working pump in the empty town and steer into its bay.',
      'Level 6: the brakes give out. Scrape the hillside and hit the heaps of gravel to slow down before the bends.',
    ],
    controls: [
      ['A / D or Left / Right arrows', 'steer'],
      ['W or Up arrow', 'go faster'],
      ['S or Down arrow', 'brake'],
      ['R (hold)', 'reverse'],
      ['L', 'headlights on / off'],
      ['Mouse drag', 'look around inside the car; double-click to look ahead again'],
      ['Space or Esc', 'pause'],
      ['Space', 'in the ending: give Naina one of her things'],
      ['Enter', 'skip an ending'],
      ['On a phone', '◀ ▶ on the left steer; on the right FAST goes faster, BRAKE slows down, BACK (hold) reverses and LIGHT is for the headlights'],
      ['Drag a finger', 'look around inside the car; let go to look at the road again'],
    ],
    related: {
      heading: 'The first game',
      text: 'The first Basti Se Bhaago is the start of the same night, in the village the driver escapes from. It is a separate game with a retro PS1 look, and it also has a day version without gore.',
      name: 'Basti Se Bhaago',
      url: '/basti-se-bhaago/',
    },
    horror: {
      h1: 'Basti Se Bhaago 2 in English – 3D Horror Driving Game',
      warning: ['16+ only.', 'This game has blood, death and loud, sudden jump scares. It is not for children.'],
      facts: [
        ['Genre', 'First-person 3D Horror Driving, Chase, Survival'],
        ['Language', 'English voices, menus and subtitles. Also in Hindi and in Spanish, each on its own page'],
        ['Name', 'Basti Se Bhaago is Hindi for "run from the village"; Pahadi Raasta means "mountain road"'],
        ['Levels', '6: into the mountains, the cedar forest, the old tunnel, the broken bridge, the empty hill station, the last descent'],
        ['Length', 'About 15 to 20 minutes if you never lose'],
        ['Endings', '2, depending on whether you bring back all 5 of Naina\'s things'],
        ['Platforms', 'Web browser on PC, laptop, Chromebook, phone or tablet (phones held sideways)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Age', '16+: blood, death and jump scares'],
      ],
      intro: [
        'Play Basti Se Bhaago 2 in English: a free 3D horror driving game in your browser, with English voices and nothing to download. You are alone in an old red car, high in the Indian mountains, and the radio has just told you that the road is closed at night. Then your headlights find a woman at the roadside, and her feet point the wrong way.',
        'Her name is Naina. One rainy night a car hit her on this road and nobody stopped. Now she follows every car that comes through: in the mirror, among the cedars, and on a radio that you know is switched off. In Indian ghost stories a woman with backward feet is called a Pichal Peri.',
        'You can outrun her and still lose. Her 5 lost things are scattered along the road, and only a driver who brings all of them home lives to see the morning and finds out whose car this was.',
      ],
      effects: [
        'You see only what the headlights reach: fog between the cedars, a moonlit gorge, lamps that go out one by one in a tunnel.',
        'Naina at the roadside, in the rear mirror, and in places where you do not expect her.',
        'Animals that burst out of the dark in front of the car, and rocks that come down the hillside.',
        'Sound made for headphones: whispers, crying, a bell, an anklet that rings nearer, and her voice on the car radio.',
        'Scares spread over every level, with blood, red flashes and loud screams.',
        'Every way of losing ends with her: caught, out of petrol, or with a dead engine.',
      ],
      faq: [
        ['Is the whole game in English?', 'Yes: the voices, the menus, the subtitles, and the poster, newspaper and letters you find on the way. Only the painted road signs are still in Hindi.'],
        ['Is it free, and do I have to download anything?', 'It is free and runs in your browser. There is nothing to download and no account to create.'],
        ['How scary is this game?', 'Very. It has sudden jump scares, loud screams, blood and death, so it is for players aged 16 and over. There is no version of this game without the scares.'],
        ['Can I play it on a phone?', 'Yes. Hold the phone sideways: your left thumb steers with ◀ and ▶, and your right has FAST, BRAKE, BACK and LIGHT. On most phones the game fills the whole screen; on an iPhone it plays inside the browser page.'],
        ['I reached home. Why did the driver die?', 'You arrived without all 5 of Naina\'s things. Choose a level in the menu to go back for the ones you missed, and then finish Level 6 again.'],
        ['Which way do I turn at the forks in Level 4?', 'Look at the wet footprints that cross the road before the fork. Naina\'s feet are on backwards, so the safe road is the one her toes point away from. Her voice calls from the wrong one.'],
        ['Do I need to play the first game?', 'No. The story starts fresh on the mountain road, and everything you need to know is told on the way.'],
        ['Is my progress saved?', 'Yes, in your browser on this device: the levels you finished and the things you found. It stays the same when you switch to the Hindi or the Spanish game.'],
      ],
    },
  },

  'basti-se-bhaago-2/es': {
    howTo: [
      'El auto avanza solo. Tú lo guías por un camino de montaña lleno de curvas: frena antes de las más cerradas y aléjate de los bordes abiertos, porque detrás está el barranco.',
      'Naina persigue tu auto. Si frenas, chocas o vas lento, se acerca. Mientras vas hacia atrás para separarte de una pared, no puede atraparte.',
      'Encuentra sus 5 cosas: una tobillera, un pañuelo, un boleto de autobús, una carta y una foto. Hay una en cada nivel del 1 al 5, brillando en el camino. Pásale por encima para recogerla; un cartel en la pantalla avisa cuando está cerca y de qué lado.',
      'Llévalas todas a casa. Si falta una sola, el conductor no sobrevive a la noche. Puedes volver a cualquier nivel abierto a buscar lo que te falta, y lo que ya encontraste queda guardado.',
      'Los choques, los animales y las rocas que caen dañan el auto. Cuando el motor muere, ella viene por ti.',
      'En el Nivel 4 el camino se divide y un lado termina en un puente roto. Mira las huellas mojadas antes de cada división y recuerda que Naina tiene los pies al revés.',
      'En el Nivel 5 casi no queda gasolina. Llega a la única gasolinera antes de que se acabe: entra en su carril y el auto se detiene solo.',
      'En el Nivel 6 fallan los frenos en la bajada. Raspa el auto contra el cerro y pasa por los montones de grava para bajar la velocidad antes de las curvas.',
    ],
    controls: [
      ['A / D o flechas izquierda / derecha', 'girar'],
      ['W o flecha arriba', 'ir más rápido'],
      ['S o flecha abajo', 'frenar'],
      ['R (mantener)', 'ir hacia atrás'],
      ['L', 'encender / apagar las luces'],
      ['Arrastrar el mouse', 'mirar alrededor dentro del auto; doble clic para volver a mirar al frente'],
      ['Espacio o Esc', 'pausa'],
      ['Espacio', 'en el final: darle a Naina una de sus cosas'],
      ['Enter', 'saltar un final'],
      ['En el teléfono', '◀ ▶ a la izquierda para girar; a la derecha, RÁPIDO acelera, FRENO frena, ATRÁS (mantener) va hacia atrás y LUCES enciende los faros'],
      ['Deslizar un dedo', 'mirar alrededor dentro del auto; suelta para volver a mirar el camino'],
    ],
    related: {
      heading: 'El primer juego',
      text: 'El primer Basti Se Bhaago cuenta cómo el conductor escapa del pueblo. Es un juego aparte, en hindi, con gráficos retro al estilo de PS1. No hace falta jugarlo antes de este.',
      name: 'Basti Se Bhaago',
      url: '/basti-se-bhaago/',
    },
    horror: {
      h1: 'Basti Se Bhaago 2 en español – Juego de terror y manejo gratis',
      warning: ['Solo para mayores de 16 años.', 'Este juego tiene sangre, muerte y sustos fuertes y repentinos. No es para niños.'],
      facts: [
        ['Género', 'Terror 3D en primera persona, manejo, persecución, supervivencia'],
        ['Idioma', 'Menús y subtítulos en español. Las líneas de la historia se leen: no tienen voces en español. También está en inglés y en hindi, cada uno en su página'],
        ['Nombre', 'Basti Se Bhaago significa "huye del pueblo" en hindi; Pahadi Raasta, "camino de montaña"'],
        ['Niveles', '6: hacia las montañas, el bosque de cedros, el túnel viejo, el puente roto, el pueblo vacío, la última bajada'],
        ['Duración', 'Entre 15 y 20 minutos si nunca pierdes'],
        ['Finales', '2, según si devuelves o no las 5 cosas de Naina'],
        ['Plataformas', 'Navegador web en PC, laptop, Chromebook, teléfono o tablet (el teléfono, de lado)'],
        ['Precio y cuenta', '100% gratis, sin descargar y sin registrarse'],
        ['Edad', 'Mayores de 16: sangre, muerte y sustos repentinos'],
      ],
      intro: [
        'Basti Se Bhaago 2: Pahadi Raasta es un juego de terror gratis que se juega en el navegador, en español y sin descargar nada. Son las 2 de la mañana, el camino de montaña está cerrado y tu casa está del otro lado. La radio da un solo consejo: no recoja a nadie. Entonces tus luces encuentran a una mujer junto al camino. Se llama Naina, y tiene los pies al revés.',
        'Todo se ve en primera persona, desde el asiento del conductor: curvas sobre un barranco, un bosque negro, un túnel cerrado hace años y un pueblo donde ya no queda nadie. Naina viene de las leyendas de la India, donde a la mujer de los pies al revés la llaman Pichal Peri, y no siempre se queda detrás del auto.',
        'Llegar a casa tiene un precio. Las 5 cosas que Naina perdió están en el camino, y quien llega sin ellas no ve la mañana. Encuéntralas todas para saber qué le pasó aquella noche de lluvia.',
      ],
      effects: [
        'Noches tan oscuras que solo ves lo que alcanzan las luces: niebla entre los árboles, un barranco bajo la luna, lámparas que se apagan en un túnel viejo.',
        'Naina: junto al camino, en el espejo y en lugares donde no la esperas.',
        'Animales que salen de la oscuridad frente al auto y rocas que caen del cerro.',
        'Sonido pensado para audífonos: susurros, llanto, una campana y una tobillera que suena cada vez más cerca.',
        'Sustos en todos los niveles, con sangre, destellos rojos y gritos.',
        'Todas las formas de perder terminan con ella: atrapado, sin gasolina o con el motor muerto.',
      ],
      faq: [
        ['¿Basti Se Bhaago 2 es gratis?', 'Sí. Es un juego de terror gratis que se juega en el navegador. No hay que descargar nada ni crear una cuenta.'],
        ['¿Está todo en español?', 'Los menús, los subtítulos, el cartel, el periódico y la carta que encuentras están en español. La historia se lee: en español no hay voces, pero sí gritos, susurros y todos los demás sonidos. Los letreros pintados del camino siguen en hindi.'],
        ['¿Da mucho miedo?', 'Mucho. Tiene sustos repentinos, gritos fuertes, sangre y muerte, así que es para mayores de 16 años. No hay una versión de este juego sin sustos.'],
        ['¿Puedo jugar en el teléfono?', 'Sí. Pon el teléfono de lado: con el pulgar izquierdo giras con ◀ y ▶, y a la derecha tienes RÁPIDO, FRENO, ATRÁS y LUCES. En la mayoría de los teléfonos el juego ocupa toda la pantalla; en un iPhone se juega dentro de la página del navegador.'],
        ['¿Por qué murió el conductor si llegué a casa?', 'Llegaste sin las 5 cosas de Naina. Elige un nivel en el menú, vuelve por las que te faltan y termina otra vez el Nivel 6.'],
        ['¿Qué camino tomo en el Nivel 4?', 'Mira las huellas mojadas que cruzan el camino antes de que se divida. Naina tiene los pies al revés, así que el camino seguro es el contrario al que apuntan los dedos. Su voz llama desde el camino equivocado.'],
        ['¿Cómo bajo la velocidad cuando fallan los frenos?', 'En el Nivel 6, pasa por los montones de grava a los lados del camino o raspa el auto contra el cerro. Raspar lo daña, así que hazlo en toques cortos.'],
        ['¿Se guarda mi avance?', 'Sí, en el navegador de este dispositivo: los niveles terminados y las cosas encontradas. Si pierdes, puedes seguir desde un poco antes.'],
      ],
    },
  },

  'basti-se-bhaago': {
    howTo: BASTI_HOW_TO,
    related: {
      heading: 'Part 2 is here',
      text: 'The driver gets away from the village, but the night is not over. In Basti Se Bhaago 2: Pahadi Raasta the way home is a haunted mountain road, with a clear, moonlit picture, Hindi or English voices and a new ghost. It is a horror game for players aged 16 and over.',
      name: 'Basti Se Bhaago 2',
      url: '/basti-se-bhaago-2/',
    },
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
    howTo: SOUL_SERPENT_HOW_TO,
    controls: SNAKE_CONTROLS,
    horror: {
      h1: 'Soul Serpent .io – Horror Snake .io Game Online',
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
        'It plays like the slither-style games you know, with one difference: here you are afraid of the dark. Lightning shows you the arena for a moment, then the fog closes again, and something with a skull for a head is moving beside you. Go in alone, or meet real players from anywhere in an online graveyard.',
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
        ['When does the jump scare come?', 'When you die, alone or online. In a party it comes at the end of every round. Stay alive for the whole 3 minutes of a solo match and you get through without one.'],
        ['What does the heartbeat mean?', 'It is your warning. The closer another serpent\'s head is to you, the faster it beats. It also speeds up in the last seconds of a solo match. Play with headphones or with the sound turned up.'],
        ['How scary is it?', 'It has a dark graveyard, whispers, thunder, dripping blood on the LOST screen and a sudden scare with a loud sound. It may be too much for young children.'],
        ['Can I play without the scares?', 'Not in this game, but Snake Mela .io has the same rules on a bright fair ground, with no jump scares.'],
        ['Are the other serpents real people?', 'In an online room, some of them are. Computer serpents fill the empty places, and one leaves whenever a real player arrives. Alone and in a party, all your rivals outside the group are computer serpents.'],
        ['Does it cost anything?', 'No. It is a free online horror game that runs in the browser of your phone, Chromebook or PC, without a download or an account.'],
      ],
    },
  },

  // the classic version of Soul Serpent .io, at its own URL (built from the same game)
  'snake-mela-io': {
    howTo: SNAKE_MELA_HOW_TO,
    controls: SNAKE_CONTROLS,
    normal: {
      h1: 'Snake Mela .io – Snake Game for 1 to 4 Players, Online or on One Screen',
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
        'A mela is a village fair, and this one is made for company. Sit down with up to three friends at one keyboard or around one phone, or play online in a ring of 12 snakes with people from anywhere. On your own there is a quick 3-minute match, good for a short break.',
      ],
      versions:
        'Snake Mela .io also comes as a scary horror game: Soul Serpent .io is the same snake .io game in a graveyard at night, with skull-headed serpents, fog, lightning and a jump scare when you die.',
      faq: [
        ['How do 4 players share one keyboard?', 'Everybody gets three keys. Player 1 turns with A and D and boosts with W, player 2 uses the arrow keys, player 3 has J, L and I, and player 4 has 4, 6 and 8 on the number pad. You can plug in gamepads instead, one for each player.'],
        ['How do we split one phone screen?', 'Two players get half the screen each, and three or four get a corner each. Put the phone flat between you: the top places are turned to face the other side. Touch the left or right of your own place to turn, and both at once to boost.'],
        ['Can I meet my friends online?', 'Usually, yes. Press Play Online at the same time: new players are sent to the busiest room first, so you will most likely land together. There are no private rooms.'],
        ['Is it good for children?', 'Yes. The fair ground is bright, the food is sweets, and there is no blood and no jump scare. Solo and one-screen matches need no contact with strangers. The horror version, Soul Serpent .io, is a separate game.'],
        ['How do I grow quickly?', 'Follow the big fights. A snake that crashes turns into a line of sweets, so wait at the side and eat when it happens. To cause a crash yourself, cut across in front of a longer snake.'],
        ['Do I need to download or pay for anything?', 'No. Snake Mela .io is free and opens in the browser on phones, tablets, Chromebooks and PCs. You do not need an account, and your best length is kept on your device.'],
      ],
    },
  },

  // horror only: one page, so its text is under "horror" and there is no "normal" or "versions"
  'the-witchs-list': {
    howTo: [
      'Take the candle from the witch. It is your only light and your clock: it burns for 15 minutes. Blow it out to save it, but every new flame costs a match, and you start with 8.',
      'Find the four things on her list: the diary, the comb, the doll and the ring of the dead mistress. Read what you find, for each thing tells you where the next one may be.',
      'Look for keys. The library, the attic, the cellar and the main door are locked.',
      'Listen for the mistress. She hears running, doors and a full bag. When she comes, get out of her sight and hide in a cupboard, under a table or under a bed.',
      'If she catches you, she throws you back into the hall: your candle is shorter and your bag stays where she caught you. The third time, the night is lost.',
      'Fill your bag with gold, silver and pearls on the way. They are your score, but a heavy bag is heard far away. Throw something to send her to the wrong place.',
      'With all four things, unlock the main door. The witch is waiting outside, and you have to decide what becomes of them.',
    ],
    controls: [
      ['W A S D or arrows', 'walk'],
      ['Mouse', 'look round'],
      ['Shift', 'run (she hears it)'],
      ['E or click', 'open, take, hide, come out'],
      ['F', 'blow out the candle, strike a match'],
      ['G', 'throw the last thing you took'],
      ['Esc', 'pause'],
      ['Touch', 'left thumb: walk and turn; push it to the rim to run. Swipe anywhere else to look, and use the buttons for hand, candle and throwing (hold the phone sideways)'],
    ],
    horror: {
      h1: "The Witch's List – First-Person Haunted House Horror Game",
      facts: [
        ['Genre', 'First-Person Horror, Stealth, Escape'],
        ['You are', 'A thief with one candle'],
        ['The house', '12 rooms, from the cellar to the attic'],
        ['Length', 'About 10 to 20 minutes a night'],
        ['Endings', '5: two alive, three not'],
        ['Languages', 'English, Hinglish, Spanish (voices in English)'],
        ['Platforms', 'Web browser (PC, Phone, Tablet)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
      ],
      intro: [
        "The Witch's List is a free first-person horror game that you play in your browser. You are a thief. A witch lets you into a haunted house at night, gives you one candle and a list of four things to steal: a diary, a comb, a doll and a ring. Bring her all four before the candle has burned down, or she will come for you.",
        'You are not alone in there. The mistress of the house is dead, but she still walks through its rooms, and she wants her things back. Every theft makes her worse. Search the house, find the keys, hide when you hear her dress, and try to escape the haunted house before it keeps you.',
      ],
      effects: [
        'Two enemies: the dead mistress inside the house and the witch who waits outside.',
        'She changes with every theft. She hears better, walks faster and shuts doors behind her. After the fourth she knows where you are.',
        'One small flame in 12 dark rooms. It flickers when she is near.',
        'You hear her before you see her, and the house has noises of its own.',
        'Loud jump scares when she catches you and when you lose. There is no gore.',
      ],
      faq: [
        ["Is The Witch's List free?", 'Yes. The whole game is free. There is nothing to download and no account to create.'],
        ['Can I play it on my phone?', 'Yes. It plays in the browser on phones, tablets and computers. On a phone hold it sideways: there is a stick to walk and there are buttons for the rest. A computer with headphones is the scariest way to play.'],
        ['Is it a game like Granny?', 'If you like Granny, you will feel at home: a locked house, keys to find, places to hide, and somebody who hears every noise. Here you are the thief, your light is also your time, your enemy gets worse with every theft, and in the end you have a choice to make. It is our own game and has nothing to do with the makers of Granny.'],
        ['How long is the game?', 'A night takes about 10 to 20 minutes if you get out alive. The first few times you probably will not.'],
        ['How many endings are there?', 'Five. In two of them you leave the house alive, in three you do not. The last card shows how many you have found.'],
        ['Are there jump scares?', 'Yes, when she catches you and when you lose. They are sudden and loud. The game is not for young children.'],
        ['Is every night the same?', 'The way through the house stays the same, but the valuables and the matches lie in new places every night, and she never walks the same way.'],
        ['Is my progress saved?', 'Yes, in your browser on this device, after each of the four things you take. You can close the page and go on later. If you die, the night begins anew.'],
        ['What is the best way to survive?', 'Walk, do not run. Learn where the hiding places are before you need them, and never hide while she is looking. Blow the candle out when you wait, because the time stands still in the dark.'],
      ],
    },
  },

  'she-moves-in-the-dark': {
    howTo: [
      'Look around the room and remember it. You have 10 seconds before the first power cut.',
      'The light goes out for a few seconds. When it is back, tap the thing that changed.',
      'Sometimes nothing has changed. Then tap "Nothing changed".',
      'A wrong tap, a wrong "Nothing changed" or running out of time is a mistake. Tapping a bare wall is not.',
      'With every mistake she comes closer: first to the window, then to the door. The third mistake lets her into the room, and the night is lost.',
      'Get through 9 power cuts to survive the night and open the next room.',
      'You have 15 seconds to answer on the first night and only 11 on the last, and the changes get harder to see.',
    ],
    controls: [
      ['Touch', 'tap the thing that changed (hold the phone sideways)'],
      ['Mouse', 'click the thing that changed'],
      ['Space', '"Nothing changed"'],
      ['Esc', 'pause'],
    ],
    horror: {
      h1: 'She Moves in the Dark – Horror Spot the Difference Game',
      facts: [
        ['Genre', 'Horror, Spot the Difference, Anomaly Game'],
        ['Length', '5 nights in 5 rooms, about 2 to 3 minutes a night'],
        ['Changes to find', '60, 12 in each room'],
        ['Controls', 'Tap or click'],
        ['Languages', 'English, Hinglish, Spanish'],
        ['Platforms', 'Web browser (Phone, Tablet, PC)'],
        ['Price & Account', '100% Free, no download, no sign-up'],
        ['Scares', 'Dark rooms, a veiled woman, a jump scare when you lose'],
      ],
      intro: [
        'She Moves in the Dark is a free horror spot the difference game for your browser. You sit in a room of an old bungalow at midnight. The power goes out for a few seconds, and when the light comes back, something may have changed. Find it before your time is up.',
        'There are no two pictures to compare: you have only your memory. If you like anomaly games, you know the feeling. A chair has turned, a photo has slipped, or nothing has changed at all and you only think so. Every mistake brings her closer.',
      ],
      effects: [
        'An old bungalow at night: a sitting room, a bedroom, a kitchen, a study and an attic, each lit by one swinging bulb.',
        'The dead mistress of the house, in a black veil. She only moves while it is dark.',
        'Noises in the dark. Some give the change away, and some lie to you.',
        'The rooms turn colder and your heartbeat gets faster with every mistake.',
        'A loud jump scare with her face when you lose. There is no blood.',
      ],
      faq: [
        ['Is She Moves in the Dark free?', 'Yes. There is nothing to download and no account to create.'],
        ['Can I play it on my phone?', 'Yes. It plays in the browser on phones, tablets and computers. Hold the phone sideways.'],
        ['What is an anomaly game?', 'A game where you watch a place you know and spot what is wrong with it. Here the change always happens while the lights are out.'],
        ['Are there jump scares?', 'Yes, one, each time you lose a night. It is sudden and loud. The game is not for young children.'],
        ['How do I get better at it?', 'Go round the room in the same order each time, and remember where things stand and which way they face. Listen in the dark, but trust your eyes more than your ears.'],
        ['How long is the game?', 'Five nights of 2 to 3 minutes each, so about 10 to 15 minutes if you never lose. The changes are picked anew every night.'],
        ['Is my progress saved?', 'Yes, in your browser on this device. You can go on with the next night later or replay one you have survived.'],
        ['Can I turn the sound off?', 'Yes, in the menu and on the pause screen. But the noises are part of the game, so headphones are best.'],
      ],
    },
  },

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
      h1: 'Trap Temple – Hard Troll Platformer Game, Play Free',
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
