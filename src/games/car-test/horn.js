/** A two-note car horn, made in code. Nothing plays until the button is held. */
export class Horn {
  set(on) {
    if (on === this.on) return;
    this.on = on;
    if (on && !this.audio) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      this.audio = new Audio();
      this.volume = this.audio.createGain();
      this.volume.gain.value = 0;
      const soften = this.audio.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 1900;
      this.volume.connect(soften).connect(this.audio.destination);
      for (const pitch of [392, 494]) {
        const note = this.audio.createOscillator();
        note.type = 'sawtooth';
        note.frequency.value = pitch;
        note.connect(this.volume);
        note.start();
      }
    }
    if (!this.audio) return;
    this.audio.resume();
    this.volume.gain.setTargetAtTime(on ? 0.16 : 0, this.audio.currentTime, 0.015);
  }

  destroy() {
    this.audio?.close();
  }
}
