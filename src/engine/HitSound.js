/** The short metallic tick when a shot lands, made in code. */
export class HitSound {
  play() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    this.audio ??= new Audio();
    const { audio } = this;
    audio.resume();
    const now = audio.currentTime;
    for (const [pitch, strength, length] of [[2100, 0.2, 0.05], [1250, 0.14, 0.09]]) {
      const note = audio.createOscillator();
      const volume = audio.createGain();
      note.type = 'triangle';
      note.frequency.setValueAtTime(pitch, now);
      note.frequency.exponentialRampToValueAtTime(pitch * 0.7, now + length);
      volume.gain.setValueAtTime(strength, now);
      volume.gain.exponentialRampToValueAtTime(0.001, now + length);
      note.connect(volume).connect(audio.destination);
      note.start(now);
      note.stop(now + length);
    }
  }

  destroy() {
    this.audio?.close();
  }
}
