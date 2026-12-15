// The two raw sounds everything else is built from: a gliding tone and a burst of filtered noise.

/** context: an AudioContext, or an OfflineAudioContext in a check. */
export function createSynth(context) {
  const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** A quick rise to the volume, then a fall to silence. */
  function shapeVolume(out, start, { volume, attack, time }) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(time, attack + 0.01));
    gain.connect(out);
    return gain;
  }

  function makeNoise() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    return source;
  }

  return {
    makeNoise,
    /** Glides from one pitch to another, in Hz. after: seconds from now; at: the exact time, for music. */
    tone(out, { wave = 'sine', from, to = from, time, volume, attack = 0.005, after = 0, at = context.currentTime + after }) {
      const source = context.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(from, at);
      source.frequency.exponentialRampToValueAtTime(to, at + time);
      source.connect(shapeVolume(out, at, { volume, attack, time }));
      source.start(at);
      source.stop(at + time + 0.05);
    },
    /** Noise through a filter ('lowpass', 'bandpass', 'highpass') that glides too. */
    noise(out, { filter = 'lowpass', from, to = from, q = 0.8, time, volume, attack = 0.003, after = 0, at = context.currentTime + after }) {
      const source = makeNoise();
      const shape = context.createBiquadFilter();
      shape.type = filter;
      shape.Q.value = q;
      shape.frequency.setValueAtTime(from, at);
      shape.frequency.exponentialRampToValueAtTime(to, at + time);
      source.connect(shape).connect(shapeVolume(out, at, { volume, attack, time }));
      source.start(at, Math.random());
      source.stop(at + time + 0.05);
    },
  };
}
