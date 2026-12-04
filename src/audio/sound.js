const patterns = [
  [[48, 55, 60, 64, 67, 64, 60, 55], [45, 52, 57, 60, 64, 60, 57, 52]],
  [[50, 57, 62, 65, 69, 65, 62, 57], [46, 53, 58, 62, 65, 62, 58, 53]],
  [[43, 55, 59, 62, 67, 62, 59, 55], [48, 55, 60, 64, 67, 64, 60, 55]],
  [[47, 54, 59, 62, 66, 62, 59, 54], [50, 57, 62, 66, 69, 66, 62, 57]],
];
const notes = { navigate: [67], unlock: [64, 71, 76], color: [72, 76, 79], victory: [60, 67, 72, 76, 79, 84] };

export function soundStudio(settings) {
  let context;
  let master;
  let musicBus;
  let timer;
  let track = 0;
  let index = 0;
  let at = 0;
  let fill = 0;
  function note(midi, time, length, volume, bus, type = 'sine') {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + Math.min(.09, length / 4));
    gain.gain.exponentialRampToValueAtTime(.0001, time + length);
    oscillator.connect(gain).connect(bus);
    oscillator.start(time);
    oscillator.stop(time + length + .01);
  }
  function tick() {
    if (!context || context.state !== 'running' || document.hidden || !settings().music) return;
    if (at < context.currentTime) at = context.currentTime + .055;
    const chords = patterns[track];
    while (at < context.currentTime + .28) {
      const chord = chords[Math.floor(index / 8) % chords.length];
      note(chord[index % 8] + 12, at, 1.55, .058, musicBus);
      if (index % 8 === 0) note(chord[0], at, 3.6, .055, musicBus, 'triangle');
      index = (index + 1) % (chords.length * 8);
      at += .55;
    }
  }
  async function wake() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio || document.hidden || (!settings().sound && !settings().music)) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      musicBus = context.createGain();
      musicBus.connect(master).connect(context.destination);
    }
    if (context.state !== 'running') await context.resume().catch(() => {});
    apply();
    if (!timer) timer = setInterval(tick, 160);
  }
  function apply() {
    if (!context) return;
    master.gain.setTargetAtTime(settings().volume, context.currentTime, .045);
    musicBus.gain.setTargetAtTime(settings().music ? 1 : 0, context.currentTime, .055);
  }
  function suspend() {
    clearInterval(timer);
    timer = null;
    if (context?.state === 'running') void context.suspend().catch(() => {});
  }
  document.addEventListener('visibilitychange', () => document.hidden ? suspend() : void wake());
  window.addEventListener('pagehide', suspend);
  document.addEventListener('pointerdown', () => { void wake(); }, { passive: true });
  document.addEventListener('keydown', () => { void wake(); });
  return {
    apply,
    setTrack(value) {
      if (track !== value) {
        track = value;
        index = 0;
      }
    },
    play(name) {
      if (!context || context.state !== 'running' || !settings().sound || document.hidden) return;
      const pitches = name === 'fill' ? [[74, 81], [72, 79], [76, 83], [69, 76]][fill++ % 4] : notes[name];
      if (!pitches) return;
      pitches.forEach((value, i) => note(value, context.currentTime + .014 + i * (name === 'victory' ? .105 : .051),
        name === 'victory' ? .78 : .42, name === 'navigate' ? .047 : .087, master));
    },
  };
}
