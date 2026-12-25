/**
 * Procedural Web Audio API sound effects (zero external audio files, works offline & mobile)
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepTime = 0;
    this.jawsNextAt = 0;
    this.jawsStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.14, slideTo = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playClick() {
    this.unlock();
    this.tone(580, 0.06, 'triangle', 0.1, 420);
  }

  playFootstep() {
    const now = performance.now();
    if (now - this.lastStepTime < 340) return;
    this.lastStepTime = now;
    this.tone(115 + Math.random() * 25, 0.055, 'triangle', 0.05, 65);
  }

  playTaskComplete() {
    this.unlock();
    this.tone(523.25, 0.12, 'sine', 0.14, null, 0);
    this.tone(659.25, 0.12, 'sine', 0.14, null, 0.09);
    this.tone(783.99, 0.24, 'sine', 0.16, null, 0.18);
  }

  playKill() {
    this.unlock();
    this.tone(190, 0.14, 'sawtooth', 0.2, 55, 0);
    this.tone(120, 0.28, 'square', 0.16, 40, 0.06);
  }

  playVent() {
    this.unlock();
    this.tone(240, 0.16, 'sawtooth', 0.1, 120, 0);
    this.tone(360, 0.12, 'triangle', 0.08, 180, 0.08);
  }

  playDoorSlam() {
    this.unlock();
    this.tone(130, 0.18, 'sawtooth', 0.22, 48, 0);
    this.tone(85, 0.24, 'square', 0.18, 36, 0.04);
  }

  playMeeting() {
    this.unlock();
    this.tone(440, 0.18, 'sawtooth', 0.18, null, 0);
    this.tone(330, 0.2, 'sawtooth', 0.18, null, 0.18);
    this.tone(440, 0.18, 'sawtooth', 0.18, null, 0.38);
    this.tone(293.66, 0.42, 'sawtooth', 0.2, 220, 0.56);
  }

  playSabotageAlarm() {
    this.unlock();
    this.tone(620, 0.22, 'sawtooth', 0.14, 480, 0);
    this.tone(620, 0.22, 'sawtooth', 0.14, 480, 0.32);
  }

  playHeartbeat(intensity = 0.5) {
    this.unlock();
    const vol = Math.min(0.24, 0.08 + intensity * 0.15);
    this.tone(72, 0.11, 'sine', vol, 40, 0);
    this.tone(60, 0.14, 'sine', vol * 0.85, 34, 0.13);
  }

  // Procedural Bowed Contrabass/Cello Note for Jaws-style Rising Chase BGM (works clearly on mobile & PC!)
  playJawsBassNote(freq, dur, vol, cutoff = 360) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.45, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.55), now + dur);
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.022);
    gain.gain.setValueAtTime(vol * 0.88, now + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    // Layer fundamental (E2/F2 audible on phone speakers) + deep cello sub-octave + gritty bow harmonic
    const oscMain = this.ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.setValueAtTime(freq, now);

    const oscSub = this.ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(freq * 0.5, now);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.7;

    oscMain.connect(filter);
    oscSub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    oscMain.start(now);
    oscSub.start(now);
    oscMain.stop(now + dur + 0.03);
    oscSub.stop(now + dur + 0.03);
  }

  // Jaws-style Semitone Chase Ostinato ("두-둠... 두-둠... 두둠두둠두둠!!") that accelerates as Seeker gets closer!
  tickJawsBGM(intensity, nowMs) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    if (nowMs < this.jawsNextAt) return;

    const clamped = Math.max(0, Math.min(1, intensity));
    const isSecond = (this.jawsStep % 2) === 1;
    // Iconic E2 (82.41Hz) -> F2 (87.31Hz) half-step suspense ostinato!
    const freq = isSecond ? 87.31 : 82.41;

    // Tempo accelerates dramatically from creeping dread to frantic chase!
    const shortGap = Math.round(390 - clamped * 260); // 390ms far -> 130ms right behind you!
    const longGap = clamped > 0.72
      ? shortGap // Continuous frantic "두둠두둠두둠!" when Seeker is right on top of you!
      : Math.round(860 - clamped * 680); // 860ms ominous pause far -> 180ms tense!

    const dur = Math.min(0.36, (isSecond ? longGap : shortGap) * 0.00085 + 0.06);
    const vol = 0.11 + clamped * 0.19 + (isSecond ? 0.03 : 0);
    const cutoff = 260 + clamped * 520;

    this.playJawsBassNote(freq, dur, vol, cutoff);

    // High suspense orchestral dissonant stab when Seeker is super close (> 0.68)!
    if (clamped > 0.68 && (this.jawsStep % 4 === 1)) {
      const stabVol = (clamped - 0.65) * 0.16;
      this.tone(329.63, 0.14, 'sawtooth', stabVol, 318, 0); // E4
      this.tone(349.23, 0.14, 'sawtooth', stabVol, 340, 0); // F4 minor-2nd clash!
    }

    this.jawsNextAt = nowMs + (isSecond ? longGap : shortGap);
    this.jawsStep++;
  }

  resetJawsBGM() {
    this.jawsStep = 0;
    this.jawsNextAt = 0;
  }

  playRoleReveal(isImpostor) {
    this.unlock();
    if (isImpostor) {
      this.tone(180, 0.4, 'sawtooth', 0.18, 95, 0);
      this.tone(130, 0.5, 'sawtooth', 0.18, 70, 0.32);
    } else {
      this.tone(392, 0.2, 'sine', 0.14, null, 0);
      this.tone(523.25, 0.35, 'sine', 0.15, null, 0.16);
    }
  }

  playVictory(won) {
    this.unlock();
    if (won) {
      this.tone(523, 0.16, 'triangle', 0.15, null, 0);
      this.tone(659, 0.16, 'triangle', 0.15, null, 0.15);
      this.tone(784, 0.18, 'triangle', 0.16, null, 0.3);
      this.tone(1046, 0.45, 'triangle', 0.18, null, 0.48);
    } else {
      this.tone(311, 0.22, 'sawtooth', 0.14, 277, 0);
      this.tone(261, 0.25, 'sawtooth', 0.14, 220, 0.24);
      this.tone(185, 0.55, 'sawtooth', 0.15, 130, 0.5);
    }
  }
}
