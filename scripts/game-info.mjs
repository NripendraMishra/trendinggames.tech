// The text shown under each game (and read by Google and AI tools): what the game is, how to play, FAQ.
// Content only; scripts/info-section.mjs turns it into HTML. howTo / controls are shared by the normal and
// horror page of a game; each page has its own h1, intro and FAQ so the two pages are not duplicates.
// Facts here must match the game's real rules (read them from the game's sim / levels, not from memory).

export const GAME_INFO = {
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
      intro:
        'Sand Pour is a free sand sort puzzle you play right in your browser, on phone or PC. Pour streams of coloured sand from bottle to bottle until every bottle holds a single colour. 20 levels take you from a 3-move warm-up to tight puzzles with only one spare bottle. No download, no sign-up.',
      faq: [
        ['Is Sand Pour free?', 'Yes. Sand Pour is free to play in your browser. There is nothing to download and no account to create.'],
        ['Can I play Sand Pour on my phone?', 'Yes. It plays on phones, tablets and computers in any modern browser.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
        ['I am stuck on a level. Any tips?', 'Use Undo to take back pours, or restart the level. Keep an empty bottle free for as long as you can: it is the key to the harder levels.'],
        ['Is there a scary version?', 'Yes. Sand Pour Horror is the same puzzle in a candlelit crypt, with cursed sand and a jump scare when you run out of moves.'],
      ],
    },
    horror: {
      h1: 'Sand Pour Horror – Free Scary Sort Puzzle Game',
      intro:
        'Sand Pour Horror is the sand sort puzzle played in a haunted crypt by candlelight. Sort the cursed sand until every bottle holds one colour and is sealed. Run out of moves, and something comes for you… Free in your browser on phone or PC, no download.',
      faq: [
        ['Is Sand Pour Horror free?', 'Yes. It is free to play in your browser, with no download and no account.'],
        ['How scary is it?', 'It has a dark crypt look, creepy sounds and a jump scare when you lose a level: a ghoul lunges at the screen with a shriek. It may be too scary for young children.'],
        ['Is it the same puzzle as Sand Pour?', 'Yes. The rules and the 20 levels are the same; only the look and sound change. Prefer it calm? Play the normal Sand Pour.'],
        ['Is my progress saved?', 'Yes. Your stars and unlocked levels are saved in your browser on this device.'],
      ],
    },
  },
};
