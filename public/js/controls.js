/**
 * Unified PC (WASD + PointerLock / Mouse Drag) & Mobile (Virtual Joystick + Right-Side Touch Look)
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
    this.sensitivity = Number(localStorage.getItem('starship_sens')) || 1.0;

    // Virtual joystick state
    this.joyTouchId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyVec = { x: 0, y: 0 }; // x: right/left [-1..1], y: forward/back [-1..1]
    this.joyMaxR = 48;

    // Touch look state
    this.lookTouchId = null;
    this.lastLookPos = { x: 0, y: 0 };

    // Mouse drag fallback (if pointer lock isn't used)
    this.mouseDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.pointerLocked = false;

    this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

    this.bindEvents();
  }

  setSensitivity(val) {
    this.sensitivity = Math.max(0.3, Math.min(2.5, Number(val) || 1.0));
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
        this.applyLookDelta(e.movementX, e.movementY, 0.0024);
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.applyLookDelta(dx, dy, 0.0042);
      }
    });

    // Touch controls: Joystick zone + Look zone on canvas
    if (this.joystickBase) {
      this.joystickBase.addEventListener('touchstart', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        if (this.joyTouchId === null) {
          this.joyTouchId = t.identifier;
          const rect = this.joystickBase.getBoundingClientRect();
          this.joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          this.updateJoystick(t.clientX, t.clientY);
        }
      }, { passive: false });

      this.joystickBase.addEventListener('touchmove', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this.updateJoystick(t.clientX, t.clientY);
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this.resetJoystick();
          }
        }
      };
      this.joystickBase.addEventListener('touchend', endJoy);
      this.joystickBase.addEventListener('touchcancel', endJoy);
    }

    // Touch-drag anywhere on canvas to look around (left side can also drag if outside joystick)
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (this.lookTouchId === null && t.identifier !== this.joyTouchId) {
          this.lookTouchId = t.identifier;
          this.lastLookPos = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.lastLookPos.x;
          const dy = t.clientY - this.lastLookPos.y;
          this.lastLookPos = { x: t.clientX, y: t.clientY };
          this.applyLookDelta(dx, dy, 0.0055);
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };
    this.canvas.addEventListener('touchend', endLook);
    this.canvas.addEventListener('touchcancel', endLook);
  }

  updateJoystick(cx, cy) {
    let dx = cx - this.joyOrigin.x;
    let dy = cy - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.joyMaxR) {
      dx = (dx / dist) * this.joyMaxR;
      dy = (dy / dist) * this.joyMaxR;
    }
    this.joyVec.x = dx / this.joyMaxR;
    this.joyVec.y = -dy / this.joyMaxR; // up = forward (+1)
    if (this.joystickKnob) {
      this.joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }
  }

  applyLookDelta(dx, dy, baseFactor) {
    const f = baseFactor * this.sensitivity;
    this.yaw -= dx * f;
    this.pitch = Math.max(-0.78, Math.min(0.78, this.pitch - dy * f));
  }

  /**
   * Returns world movement direction vector { moveX, moveZ, moving }
   */
  getMovementInput() {
    if (!this.enabled) return { moveX: 0, moveZ: 0, moving: false };

    let forward = 0;
    let strafe = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    // Combine with virtual joystick
    if (Math.abs(this.joyVec.y) > 0.08) forward += this.joyVec.y;
    if (Math.abs(this.joyVec.x) > 0.08) strafe += this.joyVec.x;

    const mag = Math.hypot(forward, strafe);
    if (mag < 0.05) return { moveX: 0, moveZ: 0, moving: false };

    const clampMag = Math.min(1, mag);
    const nf = (forward / mag) * clampMag;
    const ns = (strafe / mag) * clampMag;

    // Three.js camera forward with rotation.y = yaw (YXZ order) is (-sin(yaw), 0, -cos(yaw))
    // Right vector is (cos(yaw), 0, -sin(yaw))
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    const moveX = (-sinY * nf) + (cosY * ns);
    const moveZ = (-cosY * nf) + (-sinY * ns);

    return { moveX, moveZ, moving: true };
  }
}
