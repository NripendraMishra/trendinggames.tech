// A sound for everything that happens in the fight, heard from where it happens.
const SAME_SOUND_GAP = 0.05; // seconds: two blasts in one step must not double up
const SOFTEST = { bump: 2.5, wall: 4, landing: 3 }; // m/s

export function createFightSounds(mixer, { tone, noise }, player) {
  const lastAt = new Map(); // sound → when it last started

  const thrown = {
    tyre(out) {
      tone(out, { wave: 'triangle', from: 170, to: 420, time: 0.16, volume: 0.5 });
      noise(out, { filter: 'bandpass', from: 500, to: 1900, time: 0.22, volume: 0.5 });
    },
    magnet(out) {
      tone(out, { wave: 'sawtooth', from: 180, to: 900, time: 0.25, volume: 0.22 });
      tone(out, { wave: 'square', from: 90, to: 450, time: 0.25, volume: 0.12 });
    },
    paint(out) {
      tone(out, { from: 520, to: 260, time: 0.18, volume: 0.45 });
      noise(out, { filter: 'bandpass', from: 900, to: 1800, time: 0.16, volume: 0.3 });
    },
  };

  function whoosh(out) {
    noise(out, { filter: 'bandpass', from: 500, to: 3400, q: 0.7, time: 0.55, volume: 0.9, attack: 0.02 });
    noise(out, { from: 700, to: 120, time: 0.35, volume: 0.7 });
    tone(out, { wave: 'sawtooth', from: 140, to: 620, time: 0.4, volume: 0.2 });
  }

  const used = {
    nitro(out) {
      noise(out, { filter: 'bandpass', from: 300, to: 3200, q: 0.6, time: 0.65, volume: 0.9, attack: 0.04 });
      tone(out, { wave: 'sawtooth', from: 90, to: 360, time: 0.5, volume: 0.3 });
    },
    shield(out) {
      [392, 587, 784].forEach((from, i) => tone(out, { wave: 'triangle', from, to: from * 1.02, time: 0.5, volume: 0.3, after: i * 0.05 }));
    },
    repair(out) {
      [523, 659, 784, 1047].forEach((from, i) => tone(out, { from, time: 0.32, volume: 0.35, after: i * 0.12 }));
    },
  };

  function thump(out) {
    tone(out, { from: 210, to: 45, time: 0.25, volume: 0.9 });
    noise(out, { from: 2200, to: 250, time: 0.2, volume: 0.9 });
  }

  const hits = {
    tyre(out) {
      tone(out, { wave: 'triangle', from: 260, to: 70, time: 0.22, volume: 0.9 });
      noise(out, { from: 1800, to: 300, time: 0.16, volume: 0.9 });
      tone(out, { wave: 'sine', from: 420, to: 190, time: 0.3, volume: 0.35, after: 0.02 }); // rubber boing
    },
    magnet(out) {
      tone(out, { wave: 'square', from: 1200, to: 240, time: 0.3, volume: 0.16 });
      tone(out, { wave: 'sawtooth', from: 110, to: 140, time: 0.9, volume: 0.22, attack: 0.05 }); // the pull
    },
    sky(out) {
      thump(out);
      tone(out, { from: 260, to: 1500, time: 0.7, volume: 0.4 }); // up it goes
    },
    flip(out) {
      thump(out);
      [0, 0.18, 0.36].forEach((after, i) => tone(out, { wave: 'triangle', from: 300 + i * 90, to: 620 + i * 90, time: 0.17, volume: 0.4, after }));
    },
    turbo(out) {
      thump(out);
      tone(out, { wave: 'sawtooth', from: 80, to: 900, time: 0.6, volume: 0.3 }); // an engine gone mad
      noise(out, { filter: 'bandpass', from: 400, to: 3800, q: 0.6, time: 0.6, volume: 0.8, attack: 0.05 });
    },
  };

  function blast(out, size) {
    noise(out, { from: 2600, to: 90, time: 0.9 * size, volume: 1 });
    tone(out, { from: 130, to: 32, time: 0.75 * size, volume: 1 });
    noise(out, { filter: 'highpass', from: 2500, to: 5000, time: 0.12, volume: 0.45 });
  }

  function metal(out, strength) {
    const force = Math.min(1, 0.25 + strength / 22);
    noise(out, { from: 900 + strength * 130, to: 200, time: 0.12 + force * 0.16, volume: force });
    tone(out, { wave: 'triangle', from: 150, to: 55, time: 0.16, volume: force * 0.9 });
    [317, 611, 1030].forEach((from) => tone(out, { wave: 'square', from, to: from * 0.97, time: 0.1 + force * 0.2, volume: force * 0.07 }));
  }

  const sounds = {
    throw: ({ item }, out) => (thrown[item] ?? whoosh)(out),
    use: ({ item }, out) => used[item](out),
    hit: ({ item }, out) => hits[item]?.(out), // what is lobbed is heard in its burst
    burst({ item }, out) {
      if (item === 'boom') return blast(out, 1);
      noise(out, { from: 1500, to: 260, q: 3, time: 0.28, volume: 0.9 });
      return tone(out, { from: 480, to: 110, time: 0.2, volume: 0.6 });
    },
    wreck(event, out) {
      blast(out, 1.5);
      [240, 367, 530].forEach((from, i) => tone(out, { wave: 'square', from, to: from * 0.6, time: 0.5, volume: 0.07, after: 0.1 + i * 0.09 })); // falling parts
    },
    crash(event, out) {
      blast(out, 0.6);
      metal(out, 24);
    },
    bounce: (event, out) => tone(out, { from: 330, to: 130, time: 0.14, volume: 0.5 }),
    gone: (event, out) => noise(out, { filter: 'bandpass', from: 1400, to: 500, time: 0.12, volume: 0.3 }),
    block(event, out) {
      [880, 1318, 2217].forEach((from) => tone(out, { wave: 'triangle', from, to: from * 0.98, time: 0.55, volume: 0.28 }));
      noise(out, { filter: 'highpass', from: 3000, time: 0.08, volume: 0.4 });
    },
    pickup({ box }, out) {
      const notes = box.item === 'jackpot' ? [523, 659, 784, 1047, 1318] : [659, 988];
      notes.forEach((from, i) => tone(out, { wave: 'triangle', from, time: 0.16, volume: 0.4, after: i * 0.07 }));
    },
    return: (event, out) => tone(out, { wave: 'triangle', from: 260, to: 780, time: 0.35, volume: 0.4 }),
    refuse: (event, out) => [0, 0.11].forEach((after) => tone(out, { wave: 'square', from: 150, time: 0.08, volume: 0.15, after })),
    bump: ({ strength }, out) => metal(out, strength),
  };

  /** Where an event is, and whether the player should hear it at all. */
  function spotOf({ type, x, y, z, fighter, fighters, box }) {
    if (type === 'refuse' && fighter !== player) return null;
    return x === undefined ? (box ?? (fighter ?? fighters[0]).car) : { x, y, z };
  }

  function play(name, spot, start) {
    const now = mixer.context.currentTime;
    if (now - (lastAt.get(name) ?? -1) < SAME_SOUND_GAP) return;
    const out = mixer.inputAt(spot);
    if (!out) return;
    lastAt.set(name, now);
    start(out);
  }

  return {
    /** After every simulation step. */
    notice(events, fighters) {
      for (const event of events) {
        if (event.type === 'bump' && event.strength < SOFTEST.bump) continue;
        const spot = spotOf(event);
        if (spot && sounds[event.type]) play(event.type + (event.item ?? ''), spot, (out) => sounds[event.type](event, out));
      }
      for (const { car } of fighters) {
        if (car.hit?.strength > SOFTEST.wall) play('wall', car, (out) => metal(out, car.hit.strength * 0.8));
        if (car.landing > SOFTEST.landing) play('landing', car, (out) => tone(out, { from: 120, to: 45, time: 0.2, volume: Math.min(1, car.landing / 12) }));
      }
    },
  };
}
