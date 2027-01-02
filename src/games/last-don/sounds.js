/** Every sound is made in code: rain, sea, shots with their echo, the reload and wet footsteps. */
export class Sounds {
  constructor() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    this.audio = new Audio();
    this.out = this.audio.createDynamicsCompressor();
    this.out.threshold.value = -14;
    this.out.ratio.value = 5;
    this.out.connect(this.audio.destination);
    const { sampleRate } = this.audio;
    this.noise = this.audio.createBuffer(1, sampleRate * 3, sampleRate);
    const wave = this.noise.getChannelData(0);
    for (let i = 0; i < wave.length; i += 1) wave[i] = Math.random() * 2 - 1;
    // The echo of stone walls and open water.
    this.echo = this.audio.createConvolver();
    const tail = this.audio.createBuffer(2, sampleRate * 1.7, sampleRate);
    for (let side = 0; side < 2; side += 1) {
      const data = tail.getChannelData(side);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleRate) * 4.2);
      for (const [at, strength] of [[0.061, 0.7], [0.118, 0.5], [0.23, 0.4]]) {
        const start = Math.floor((at + side * 0.011) * sampleRate);
        for (let i = 0; i < 260; i += 1) data[start + i] += (Math.random() * 2 - 1) * strength;
      }
    }
    this.echo.buffer = tail;
    const echoLevel = this.audio.createGain();
    echoLevel.gain.value = 0.16;
    this.echo.connect(echoLevel).connect(this.out);
    this.weather();
  }

  filter(type, frequency, q = 0.7) {
    const filter = this.audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  }

  weather() {
    const loop = (type, frequency, q, level, rate) => {
      const source = this.audio.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      source.playbackRate.value = rate;
      const gain = this.audio.createGain();
      gain.gain.value = level;
      source.connect(this.filter(type, frequency, q)).connect(gain).connect(this.out);
      source.start(0, Math.random() * 2);
      return gain;
    };
    loop('highpass', 2600, 0.5, 0.030, 1);
    loop('bandpass', 900, 0.6, 0.045, 0.83);
    const waves = loop('lowpass', 260, 0.8, 0.10, 0.6);
    const swell = this.audio.createOscillator();
    const depth = this.audio.createGain();
    swell.frequency.value = 0.13;
    depth.gain.value = 0.06;
    swell.connect(depth).connect(waves.gain);
    swell.start();
  }

  burst({ type, frequency, to = frequency, level, length, q = 0.7, echo = false, delay = 0 }) {
    if (!this.audio) return;
    const now = this.audio.currentTime + delay;
    const source = this.audio.createBufferSource();
    source.buffer = this.noise;
    const filter = this.filter(type, frequency, q);
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + length);
    const gain = this.audio.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + length);
    source.connect(filter).connect(gain);
    gain.connect(this.out);
    if (echo) gain.connect(this.echo);
    source.start(now, Math.random() * 2, length + 0.02);
  }

  thump(frequency, to, level, length) {
    if (!this.audio) return;
    const now = this.audio.currentTime;
    const note = this.audio.createOscillator();
    const gain = this.audio.createGain();
    note.frequency.setValueAtTime(frequency, now);
    note.frequency.exponentialRampToValueAtTime(to, now + length);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    note.connect(gain).connect(this.out);
    note.start(now);
    note.stop(now + length);
  }

  shot() {
    this.burst({ type: 'highpass', frequency: 1500, level: 0.5, length: 0.045 });
    this.burst({ type: 'lowpass', frequency: 3400, to: 320, level: 0.95, length: 0.17, echo: true });
    this.thump(150, 42, 0.8, 0.13);
  }

  reload() {
    for (const [delay, frequency, level] of [[0.12, 1900, 0.16], [0.16, 700, 0.14], [0.85, 1500, 0.2], [0.89, 480, 0.2], [1.32, 2600, 0.16], [1.42, 1700, 0.2]]) this.burst({ type: 'bandpass', frequency, level, length: 0.05, q: 3, delay });
  }

  empty() {
    this.burst({ type: 'bandpass', frequency: 2400, level: 0.14, length: 0.03, q: 5 });
  }

  step(running) {
    this.burst({ type: 'bandpass', frequency: 320, to: 180, level: running ? 0.34 : 0.2, length: 0.09 });
    this.burst({ type: 'highpass', frequency: 3200, level: running ? 0.07 : 0.04, length: 0.11, delay: 0.02 });
  }

  resume() {
    if (this.audio?.state === 'suspended') this.audio.resume();
  }

  pause() {
    this.audio?.suspend();
  }

  destroy() {
    this.audio?.close();
  }
}
