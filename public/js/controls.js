/**
 * Unified PC (WASD + PointerLock / Mouse Drag) & Mobile Multi-Touch (Virtual Joystick + Simultaneous Touch Look)
 * Fixed multi-touch tracking so moving with left thumb & turning camera with right thumb works smoothly 100% of the time.
 */
export class PlayerControls {
  constructor(canvas, joystickBase, joystickKnob, callbacks = {}) {
    this.canvas = canvas;
    this.joystickBase = joystickBase;
    this.joystickKnob = joystickKnob;
    this.callbacks = callbacks;

    this.enabled = false;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = Number(localStorage.getItem('starship_sens')) || 1.1;

    // Virtual joystick state
    this.joyTouchId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyVec = { x: 0, y: 0 };
    this.joyMaxR = 46;

    // Touch look state (independent touch identifier!)
    this.lookTouchId = null;
    this.lastLookPos = { x: 0, y: 0 };

    // Mouse drag fallback
    this.mouseDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.pointerLocked = false;

    this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.bindEvents();
  }

  setSensitivity(val) {
    this.sensitivity = Math.max(0.3, Math.min(2.5, Number(val) || 1.1));
    localStorage.setItem('starship_sens', String(this.sensitivity));
  }

  setAngles(yaw, pitch = 0) {
    this.yaw = yaw || 0;
    this.pitch = Math.max(-0.85, Math.min(0.85, pitch || 0));
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.keys.clear();
      this.resetJoystick();
      this.lookTouchId = null;
      this.mouseDragging = false;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
  }

  resetJoystick() {
    this.joyTouchId = null;
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    if (this.joystickKnob) {
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  isInteractiveUI(target) {
    if (!target || !target.closest) return false;
    return Boolean(target.closest('button, input, select, .hud-minimap-wrap, .modal, .sabotage-card, .full-overlay, .cctv-overlay, .vent-nav-bar'));
  }

  isInJoystickArea(target, clientX, clientY) {
    if (this.joystickBase && target && target.closest && target.closest('#joystickZone')) {
      return true;
    }
    // Generous bottom-left touch capture if joystick is visible!
    const zone = document.getElementById('joystickZone');
    if (zone && !zone.classList.contains('hidden') && this.joystickBase) {
      const rect = this.joystickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (Math.hypot(clientX - cx, clientY - cy) <= rect.width * 0.85) {
        return true;
      }
    }
    return false;
  }

  bindEvents() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'KeyE') this.callbacks.onUse?.();
      else if (code === 'KeyQ') this.callbacks.onKill?.();
      else if (code === 'KeyR') this.callbacks.onReport?.();
      else if (code === 'KeyV') this.callbacks.onVent?.();
      else if (code === 'KeyF') this.callbacks.onSabotage?.();
      else if (code === 'Tab' || code === 'KeyM') {
        e.preventDefault();
        this.callbacks.onToggleMap?.();
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        this.callbacks.onVentSwitch?.(-1);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.callbacks.onVentSwitch?.(1);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDragging = false;
      this.lookTouchId = null;
      this.resetJoystick();
    });

    // PC Pointer Lock + Mouse Drag
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.callbacks.onPointerLockChange?.(this.pointerLocked);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouchDevice) return;
      if (e.button === 0) {
        if (!this.pointerLocked && this.canvas.requestPointerLock) {
          this.canvas.requestPointerLock();
        }
        this.mouseDragging = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.pointerLocked) {
        this.applyLookDelta(e.movementX, e.movementY, 0.0026, 0.0022);
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.applyLookDelta(dx, dy, 0.0048, 0.0038);
      }
    });

    // Unified Window-Level Multi-Touch Handler on #screenGame
    // Guarantees simultaneous Left-Thumb Joystick + Right-Thumb Camera Look with zero stuck touches!
    const gameScreen = document.getElementById('screenGame') || this.canvas;

    gameScreen.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (this.isInteractiveUI(t.target)) continue;

        if (this.joyTouchId === null && this.isInJoystickArea(t.target, t.clientX, t.clientY)) {
          e.preventDefault();
          this.joyTouchId = t.identifier;
          const rect = this.joystickBase.getBoundingClientRect();
          this.joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          this.updateJoystick(t.clientX, t.clientY);
        } else if (this.lookTouchId === null && t.identifier !== this.joyTouchId) {
          e.preventDefault();
          this.lookTouchId = t.identifier;
          this.lastLookPos = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    gameScreen.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      let handled = false;
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          handled = true;
          this.updateJoystick(t.clientX, t.clientY);
        } else if (t.identifier === this.lookTouchId) {
          handled = true;
          const dx = t.clientX - this.lastLookPos.x;
          const dy = t.clientY - this.lastLookPos.y;
          this.lastLookPos = { x: t.clientX, y: t.clientY };
          // Smooth responsive horizontal + comfortable vertical turn while walking!
          this.applyLookDelta(dx, dy, 0.0082, 0.0056);
        }
      }
      if (handled) e.preventDefault();
    }, { passive: false });

    const syncActiveTouches = (e) => {
      // Release ended touches AND verify remaining e.touches so IDs never get stuck!
      const activeIds = new Set();
      for (const t of e.touches) activeIds.add(t.identifier);

      if (this.joyTouchId !== null && !activeIds.has(this.joyTouchId)) {
        this.resetJoystick();
      }
      if (this.lookTouchId !== null && !activeIds.has(this.lookTouchId)) {
        this.lookTouchId = null;
      }
    };

    gameScreen.addEventListener('touchend', syncActiveTouches, { passive: true });
    gameScreen.addEventListener('touchcancel', syncActiveTouches, { passive: true });
  }

  updateJoystick(cx, cy) {
    let dx = cx - this.joyOrigin.x;
    let dy = cy - this.joyOrigin.y;
    const maxR = Math.max(26, (this.joystickBase?.offsetWidth || 116) * 0.39);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.joyVec.x = dx / maxR;
    this.joyVec.y = -dy / maxR;
    if (this.joystickKnob) {
      this.joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }
  }

  applyLookDelta(dx, dy, yawFactor, pitchFactor = yawFactor) {
    this.yaw -= dx * yawFactor * this.sensitivity;
    this.pitch = Math.max(-0.78, Math.min(0.78, this.pitch - dy * pitchFactor * this.sensitivity));
  }

  getMovementInput() {
    if (!this.enabled) return { moveX: 0, moveZ: 0, moving: false };

    let forward = 0;
    let strafe = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    if (Math.abs(this.joyVec.y) > 0.06) forward += this.joyVec.y;
    if (Math.abs(this.joyVec.x) > 0.06) strafe += this.joyVec.x;

    const mag = Math.hypot(forward, strafe);
    if (mag < 0.05) return { moveX: 0, moveZ: 0, moving: false };

    const clampMag = Math.min(1, mag);
    const nf = (forward / mag) * clampMag;
    const ns = (strafe / mag) * clampMag;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    const moveX = (-sinY * nf) + (cosY * ns);
    const moveZ = (-cosY * nf) + (-sinY * ns);

    return { moveX, moveZ, moving: true };
  }
}
