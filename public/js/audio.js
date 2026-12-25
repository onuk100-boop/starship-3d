/**
 * Procedural Web Audio API sound effects (zero external audio files, works offline & mobile)
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepTime = 0;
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
