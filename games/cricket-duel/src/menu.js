// The menus: what they say and where each button leads. What is done in the end is up to whoever makes them (main.js).
import { howToPlay } from './how-to-play.js';
import { CODE_LENGTH, OVERS, cleanCode } from './protocol.js';
import { LEVELS } from './rival.js';

const TROUBLES = {
  offline: 'The game server cannot be reached. You can still play the computer.',
  full: 'All rooms are taken right now. Try again soon, or play the computer.',
};
const NO_CODE = 'No room with this code is waiting. Check the letters.';
// sample: what is played once a slider is let go
const VOLUMES = [['all', 'Everything', 'bat-hard'], ['crowd', 'Crowd', 'four'], ['middle', 'Bat and ball', 'bat-hard'], ['umpire', 'Umpire', 'wide']];

/** settings: see settings.js; change(newSettings) keeps them and puts them to work. onSample(name): a sound is to be heard.
 *  isTouch: played with fingers. onStart: { computer({ overs, level }), quick(), openRoom(overs), join(code) }. */
export function makeMenu({ panel, settings, change, onSample, onStart, isTouch }) {
  const wish = { overs: 2, level: 'medium' }; // what the player chose last

  const options = (names) => Object.entries(names).map(([value, [name, hint]]) => ({ value, name, hint }));
  const oversRow = () => ({ label: 'Overs', value: wish.overs, options: OVERS.map((value) => ({ value, name: `${value} overs`, hint: `${value} wickets` })), onChange: (value) => { wish.overs = value; } });
  const levelRow = () => ({ label: 'Computer', value: wish.level, options: Object.entries(LEVELS).map(([value, { name, hint }]) => ({ value, name, hint })), onChange: (value) => { wish.level = value; } });
  const backTo = (show) => ({ name: 'Back', key: 'escape', onPress: () => show() });
  const extras = (show) => [
    { name: 'How to play', key: 'h', isSmall: true, onPress: () => showHowTo(show) },
    { name: 'Settings', key: 's', isSmall: true, onPress: () => showSettings(show) },
  ];

  /** trouble: why the player is back here, if not because he wanted to. */
  function showMain(trouble) {
    if (trouble === 'nocode') return askCode(NO_CODE);
    return panel.show({
      head: 'Cricket Duel',
      tone: TROUBLES[trouble] ? 'title trouble' : 'title',
      lines: [TROUBLES[trouble] ?? 'One bats, one bowls. Then you swap.'],
      buttons: [
        { name: 'Play the computer', key: '1', onPress: askComputer },
        { name: 'Play a friend', key: '2', hint: 'With a room code', onPress: askFriend },
        { name: 'Quick match', key: '3', hint: 'Anyone, 2 overs', onPress: onStart.quick },
        ...extras(showMain),
      ],
    });
  }
  function askComputer() {
    panel.show({ head: 'Play the computer', rows: [oversRow(), levelRow()], buttons: [{ name: 'Start', key: ' ', onPress: () => onStart.computer({ ...wish }) }, backTo(showMain)] });
  }
  function askFriend() {
    panel.show({
      head: 'Play a friend',
      lines: ['Each on their own phone or computer. Open a room, or join one.'],
      rows: [oversRow()],
      buttons: [{ name: 'Open a room', key: ' ', onPress: () => onStart.openRoom(wish.overs) }, { name: 'I have a code', key: 'c', onPress: () => askCode() }, backTo(showMain)],
    });
  }
  function askCode(trouble) {
    panel.show({
      head: 'Join a friend',
      lines: [trouble ?? `Type the ${CODE_LENGTH} letters your friend gave you.`],
      field: { label: 'Room code', length: CODE_LENGTH },
      buttons: [{ name: 'Join', key: 'enter', onPress: join }, backTo(showMain)],
    });
  }
  function join(typed) {
    const code = cleanCode(typed);
    if (code) onStart.join(code);
    else askCode(`A code has ${CODE_LENGTH} letters.`);
  }

  function showSettings(leave) {
    const { isMuted, volume, light, view } = settings();
    let isTurnedOn = false; // by moving a slider
    panel.show({
      head: 'Settings',
      tone: 'settings',
      rows: [
        { label: 'Sound', value: isMuted, options: [{ value: false, name: 'On' }, { value: true, name: 'Off' }], onChange: (value) => change({ isMuted: value }) },
        ...VOLUMES.map(([part, label, sample]) => ({
          label,
          percent: volume[part],
          onInput(percent) {
            const { isMuted: wasMuted, volume: now } = settings();
            isTurnedOn ||= wasMuted;
            change({ isMuted: false, volume: { ...now, [part]: percent } }); // whoever moves it wants to hear it
          },
          onChange() {
            onSample(sample);
            if (isTurnedOn) showSettings(leave); // it says "Off" there, and that is no longer so
          },
        })),
        { label: 'Light', value: light, options: options({ day: ['Day'], night: ['Night'] }), onChange: (value) => change({ light: value }) },
        { label: 'Camera', value: view, options: options({ own: ['Your end', 'Behind the batter or the bowler'], batting: ['Batter’s end', 'Also while you bowl'] }), onChange: (value) => change({ view: value }) },
      ],
      buttons: [{ name: 'Done', key: ' ', isBack: true, onPress: () => leave() }],
    });
  }
  const showHowTo = (leave) => panel.show({ head: 'How to play', sections: howToPlay(isTouch), buttons: [{ name: 'Got it', key: ' ', isBack: true, onPress: () => leave() }] });

  /** In the middle of a match. */
  function showPause({ isOnline, onGoOn, onLeave }) {
    const show = () => showPause({ isOnline, onGoOn, onLeave });
    panel.show({
      head: isOnline ? 'Menu' : 'Paused',
      lines: isOnline ? ['The match goes on. If you leave, the other player wins.'] : [],
      buttons: [{ name: 'Keep playing', key: ' ', isBack: true, onPress: onGoOn }, { name: 'Leave the match', key: 'l', onPress: onLeave }, ...extras(show)],
    });
  }

  return { showMain, askComputer, showPause };
}
