/**
 * Interactive Touch & Mouse Friendly Task + 3-Type Authentic Skeld Sabotage Mini-Games
 */
export class TaskMiniGame {
  constructor(modalEl, titleEl, bodyEl, onComplete, onCancel, sound, onReactorHold, onScanState) {
    this.modalEl = modalEl;
    this.titleEl = titleEl;
    this.bodyEl = bodyEl;
    this.onComplete = onComplete;
    this.onCancel = onCancel;
    this.sound = sound;
    this.onReactorHold = onReactorHold;
    this.onScanState = onScanState;
    this.activeTimer = null;
    this.activeReactorPanelId = null;
    this.isScanning = false;
  }

  close() {
    if (this.activeTimer) {
      clearInterval(this.activeTimer);
      this.activeTimer = null;
    }
    if (this.activeReactorPanelId) {
      this.onReactorHold?.(this.activeReactorPanelId, false);
      this.activeReactorPanelId = null;
    }
    if (this.isScanning) {
      this.isScanning = false;
      this.onScanState?.(false);
    }
    this.modalEl.classList.add('hidden');
    this.bodyEl.innerHTML = '';
  }

  openTask(taskDef, visualTasksEnabled = true) {
    this.close();
    this.titleEl.textContent = taskDef.title;
    this.modalEl.classList.remove('hidden');

    const finish = () => {
      this.sound?.playTaskComplete();
      this.bodyEl.innerHTML = `<div class="task-done-banner">✅ 미션 완료!</div>`;
      setTimeout(() => {
        this.close();
        this.onComplete(taskDef.id, false);
      }, 600);
    };

    if (taskDef.type === 'wiring') this.renderWiring(finish);
    else if (taskDef.type === 'card') this.renderCardSwipe(finish);
    else if (taskDef.type === 'sequence') this.renderSequence(finish);
    else if (taskDef.type === 'scan') this.renderMedScan(finish, visualTasksEnabled);
    else this.renderDownload(finish);
  }

  openSabotageFix(sabotageType, panelDef) {
    this.close();
    const MAP = window.MAP_DATA;
    const def = MAP.SABOTAGES[sabotageType];
    this.titleEl.textContent = `🚨 ${panelDef ? panelDef.label : (def ? def.name : '긴급 수리')}`;
    this.modalEl.classList.remove('hidden');

    const finish = () => {
      this.sound?.playTaskComplete();
      this.bodyEl.innerHTML = `<div class="task-done-banner">⚡ 복구 완료!</div>`;
      setTimeout(() => {
        this.close();
        this.onComplete(panelDef ? panelDef.id : sabotageType, true);
      }, 450);
    };

    if (sabotageType === 'lights') {
      this.renderLightsFix(finish);
    } else if (sabotageType === 'o2') {
      this.renderO2Keypad(finish);
    } else if (sabotageType === 'reactor') {
      this.renderReactorHandScan(panelDef.id);
    } else if (sabotageType === 'comms') {
      this.renderCommsFix(finish);
    }
  }

  // Update live 2-pad reactor scan status while modal is open
  updateReactorStatus(sabotage) {
    if (!this.activeReactorPanelId) return;
    if (!sabotage || sabotage.type !== 'reactor') {
      this.sound?.playTaskComplete();
      this.activeReactorPanelId = null;
      this.bodyEl.innerHTML = `<div class="task-done-banner">✅ 원자로 안정화 완료!</div>`;
      setTimeout(() => {
        this.close();
        this.onCancel?.();
      }, 650);
      return;
    }
    const holds = sabotage.reactorHolds || {};
    const topEl = this.bodyEl.querySelector('#reactTopState');
    const botEl = this.bodyEl.querySelector('#reactBotState');
    if (topEl) topEl.textContent = holds.reactor_top > 0 ? '🟢 상단 스캔 중!' : '⚪ 상단 대기 중';
    if (botEl) botEl.textContent = holds.reactor_bot > 0 ? '🟢 하단 스캔 중!' : '⚪ 하단 대기 중';
  }

  renderReactorHandScan(panelId) {
    this.activeReactorPanelId = panelId;
    this.onReactorHold?.(panelId, true);

    this.bodyEl.innerHTML = `
      <p class="task-hint">손바닥 스캔 유지 중! 다른 플레이어가 반대편 원자로 스캐너를 동시에 누르면 즉시 해제됩니다.</p>
      <div class="reactor-hand-box">
        <div class="hand-icon">🖐️</div>
        <div class="hand-pulse-text">스캔 유지 중... (창을 닫지 마세요!)</div>
      </div>
      <div class="reactor-status-row">
        <span id="reactTopState">${panelId === 'reactor_top' ? '🟢 상단 스캔 중!' : '⚪ 상단 대기 중'}</span>
        <span id="reactBotState">${panelId === 'reactor_bot' ? '🟢 하단 스캔 중!' : '⚪ 하단 대기 중'}</span>
      </div>
    `;
  }

  // 1. Fix Wiring
  renderWiring(finish) {
    const colors = [
      { id: 'red', label: '빨강', hex: '#ef4444' },
      { id: 'blue', label: '파랑', hex: '#3b82f6' },
      { id: 'yellow', label: '노랑', hex: '#eab308' },
      { id: 'pink', label: '분홍', hex: '#ec4899' }
    ];
    const leftOrder = [...colors].sort(() => Math.random() - 0.5);
    const rightOrder = [...colors].sort(() => Math.random() - 0.5);
    let selectedLeft = null;
    const matched = new Set();

    this.bodyEl.innerHTML = `
      <p class="task-hint">왼쪽 전선과 같은 색의 오른쪽 단자를 차례로 누르세요!</p>
      <div class="wire-grid">
        <div class="wire-col" id="wireLeft"></div>
        <div class="wire-col" id="wireRight"></div>
      </div>
    `;
    const leftEl = this.bodyEl.querySelector('#wireLeft');
    const rightEl = this.bodyEl.querySelector('#wireRight');

    const redraw = () => {
      leftEl.innerHTML = '';
      rightEl.innerHTML = '';
      leftOrder.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'wire-btn' + (selectedLeft === c.id ? ' selected' : '') + (matched.has(c.id) ? ' matched' : '');
        btn.style.background = c.hex;
        btn.textContent = matched.has(c.id) ? '✓ 연결됨' : c.label;
        btn.disabled = matched.has(c.id);
        btn.onclick = () => {
          this.sound?.playClick();
          selectedLeft = c.id;
          redraw();
        };
        leftEl.appendChild(btn);
      });
      rightOrder.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'wire-btn' + (matched.has(c.id) ? ' matched' : '');
        btn.style.background = c.hex;
        btn.textContent = matched.has(c.id) ? '✓ 연결됨' : c.label;
        btn.disabled = matched.has(c.id);
        btn.onclick = () => {
          this.sound?.playClick();
          if (selectedLeft === c.id) {
            matched.add(c.id);
            selectedLeft = null;
            redraw();
            if (matched.size === colors.length) finish();
          } else {
            selectedLeft = null;
            redraw();
          }
        };
        rightEl.appendChild(btn);
      });
    };
    redraw();
  }

  // 2. Swipe Card
  renderCardSwipe(finish) {
    let startTime = 0;
    this.bodyEl.innerHTML = `
      <p class="task-hint">카드를 왼쪽에서 오른쪽 끝까지 적당한 속도로 밀어주세요!</p>
      <div class="card-reader">
        <div class="card-status" id="cardStatus">대기 중...</div>
        <input type="range" id="cardSlider" min="0" max="100" value="0" class="card-slider" />
      </div>
    `;
    const slider = this.bodyEl.querySelector('#cardSlider');
    const status = this.bodyEl.querySelector('#cardStatus');

    slider.addEventListener('input', () => {
      const val = Number(slider.value);
      if (val > 5 && !startTime) startTime = performance.now();
      if (val >= 98) {
        const elapsed = performance.now() - startTime;
        if (elapsed < 180) {
          status.textContent = '❌ 너무 빠릅니다! 다시 천천히 밀어주세요.';
          status.style.color = '#f87171';
          slider.value = 0;
          startTime = 0;
        } else if (elapsed > 2600) {
          status.textContent = '❌ 너무 느립니다! 조금 더 빠르게 밀어주세요.';
          status.style.color = '#f87171';
          slider.value = 0;
          startTime = 0;
        } else {
          status.textContent = '✅ 인식 성공!';
          status.style.color = '#4ade80';
          slider.disabled = true;
          finish();
        }
      }
    });
  }

  // 3. Number Sequence (1 to 6)
  renderSequence(finish) {
    const nums = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
    let nextExpected = 1;

    this.bodyEl.innerHTML = `
      <p class="task-hint">숫자 1부터 6까지 순서대로 누르세요!</p>
      <div class="seq-grid" id="seqGrid"></div>
    `;
    const grid = this.bodyEl.querySelector('#seqGrid');

    const redraw = () => {
      grid.innerHTML = '';
      nums.forEach(n => {
        const btn = document.createElement('button');
        const done = n < nextExpected;
        btn.className = 'seq-btn' + (done ? ' done' : '');
        btn.textContent = String(n);
        btn.disabled = done;
        btn.onclick = () => {
          this.sound?.playClick();
          if (n === nextExpected) {
            nextExpected++;
            redraw();
            if (nextExpected > 6) finish();
          } else {
            nextExpected = 1;
            redraw();
          }
        };
        grid.appendChild(btn);
      });
    };
    redraw();
  }

  // 4. MedBay Scan (Exact 10-second Visual Task — broadcasts 3D green scan hologram when visualTasks is ON!)
  renderMedScan(finish, visualTasksEnabled = true) {
    const DURATION_MS = 10000; // 정확히 10초
    const startMs = performance.now();
    if (visualTasksEnabled) {
      this.isScanning = true;
      this.onScanState?.(true);
    }
    const hintText = visualTasksEnabled
      ? '생체 스캔 진행 중 (10초)... 주변 플레이어에게 초록 레이저가 보입니다! (확시 ON)'
      : '생체 스캔 진행 중 (10초)... (확시 OFF: 다른 플레이어에게 이펙트가 보이지 않습니다)';
    this.bodyEl.innerHTML = `
      <p class="task-hint">${hintText}</p>
      <div class="scan-box">
        <div class="scan-beam"></div>
        <div class="scan-text" id="scanPct">스캔 준비 중... 0% (남은 시간 10.0초)</div>
      </div>
      <div class="progress-bar"><div class="progress-fill" id="scanFill" style="width:0%"></div></div>
    `;
    const pctEl = this.bodyEl.querySelector('#scanPct');
    const fillEl = this.bodyEl.querySelector('#scanFill');

    this.activeTimer = setInterval(() => {
      const elapsed = performance.now() - startMs;
      const ratio = Math.min(1, elapsed / DURATION_MS);
      const pct = Math.floor(ratio * 100);
      const remainSec = Math.max(0, (DURATION_MS - elapsed) / 1000).toFixed(1);

      if (ratio >= 1) {
        clearInterval(this.activeTimer);
        this.activeTimer = null;
        pctEl.textContent = '생체 확인 완료! (크루원 인증)';
        fillEl.style.width = '100%';
        finish();
      } else {
        const phase = pct < 33 ? '신체 측정 중' : (pct < 66 ? '혈액형 분석 중' : '생체 신호 확인 중');
        pctEl.textContent = `${phase}... ${pct}% (남은 시간 ${remainSec}초)`;
        fillEl.style.width = `${(ratio * 100).toFixed(1)}%`;
      }
    }, 50);
  }

  // 5. Fuel / Download Transfer (Exact 15-second transfer!)
  renderDownload(finish) {
    const DURATION_MS = 15000; // 정확히 15초
    let started = false;
    this.bodyEl.innerHTML = `
      <p class="task-hint">버튼을 눌러 데이터/연료 전송을 시작하세요! (총 15초 소요)</p>
      <div class="progress-bar"><div class="progress-fill" id="dlFill" style="width:0%"></div></div>
      <div class="scan-text" id="dlText">대기 중 (0% · 15.0초)</div>
      <button class="btn primary full" id="dlBtn">전송 시작</button>
    `;
    const fill = this.bodyEl.querySelector('#dlFill');
    const text = this.bodyEl.querySelector('#dlText');
    const btn = this.bodyEl.querySelector('#dlBtn');

    btn.onclick = () => {
      if (started) return;
      started = true;
      const startMs = performance.now();
      this.sound?.playClick();
      btn.disabled = true;
      btn.textContent = '전송 중... (창을 닫으면 취소됩니다)';

      this.activeTimer = setInterval(() => {
        const elapsed = performance.now() - startMs;
        const ratio = Math.min(1, elapsed / DURATION_MS);
        const pct = Math.floor(ratio * 100);
        const remainSec = Math.max(0, (DURATION_MS - elapsed) / 1000).toFixed(1);

        if (ratio >= 1) {
          clearInterval(this.activeTimer);
          this.activeTimer = null;
          fill.style.width = '100%';
          text.textContent = '전송 완료! (100%)';
          finish();
        } else {
          fill.style.width = `${(ratio * 100).toFixed(1)}%`;
          text.textContent = `전송 중... ${pct}% (남은 시간 ${remainSec}초)`;
        }
      }, 50);
    };
  }

  // Sabotage Fix: Lights breakers
  renderLightsFix(finish) {
    const switches = [false, true, false, false, true].sort(() => Math.random() - 0.5);
    if (switches.every(Boolean)) switches[0] = false;

    this.bodyEl.innerHTML = `
      <p class="task-hint">꺼진 차단기 스위치를 모두 켜서(초록불) 전력을 복구하세요!</p>
      <div class="breaker-row" id="breakerRow"></div>
    `;
    const row = this.bodyEl.querySelector('#breakerRow');

    const redraw = () => {
      row.innerHTML = '';
      switches.forEach((on, idx) => {
        const btn = document.createElement('button');
        btn.className = 'breaker-btn ' + (on ? 'on' : 'off');
        btn.innerHTML = `<span class="led"></span><span>${on ? 'ON' : 'OFF'}</span>`;
        btn.onclick = () => {
          this.sound?.playClick();
          switches[idx] = !switches[idx];
          redraw();
          if (switches.every(Boolean)) finish();
        };
        row.appendChild(btn);
      });
    };
    redraw();
  }

  // Sabotage Fix: O2 keypad
  renderO2Keypad(finish) {
    const code = String(Math.floor(10000 + Math.random() * 90000));
    let entered = '';

    this.bodyEl.innerHTML = `
      <p class="task-hint">산소 복구 코드 <strong>${code}</strong> 를 입력하세요!</p>
      <div class="keypad-display" id="kpDisp">_____</div>
      <div class="keypad-grid" id="kpGrid"></div>
    `;
    const disp = this.bodyEl.querySelector('#kpDisp');
    const grid = this.bodyEl.querySelector('#kpGrid');

    const updateDisp = () => {
      disp.textContent = entered.padEnd(5, '_');
    };

    const keys = ['1','2','3','4','5','6','7','8','9','C','0','✓'];
    keys.forEach(k => {
      const btn = document.createElement('button');
      btn.className = 'kp-btn';
      btn.textContent = k;
      btn.onclick = () => {
        this.sound?.playClick();
        if (k === 'C') {
          entered = '';
          updateDisp();
        } else if (k === '✓') {
          if (entered === code) finish();
          else {
            entered = '';
            disp.textContent = '오류! 다시 입력';
            setTimeout(updateDisp, 500);
          }
        } else if (entered.length < 5) {
          entered += k;
          updateDisp();
          if (entered === code) finish();
        }
      };
      grid.appendChild(btn);
    });
  }

  // Sabotage Fix: Communications Radio Frequency Tuner (Authentic Skeld Wave Matching!)
  renderCommsFix(finish) {
    const targetFreq = 18 + Math.floor(Math.random() * 64); // 18..81
    let currentFreq = targetFreq < 50 ? 85 : 15;
    let matchedSince = 0;
    let done = false;

    this.bodyEl.innerHTML = `
      <p class="task-hint">다이얼을 좌우로 움직여 <strong>초록색 목표 주파수 파형</strong>에 맞추세요!</p>
      <div style="background:#020617;border:2px solid #334155;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;">
        <canvas id="commsWaveCanvas" width="320" height="96" style="width:100%;height:96px;border-radius:8px;background:#031510;"></canvas>
        <div id="commsStatusText" style="text-align:center;font-size:13px;font-weight:800;color:#fca5a5;">📡 신호 불일치 — 다이얼을 돌려주세요</div>
        <input id="commsDial" type="range" min="0" max="100" value="${currentFreq}" class="card-slider" />
      </div>
    `;

    const canvas = this.bodyEl.querySelector('#commsWaveCanvas');
    const ctx = canvas.getContext('2d');
    const statusEl = this.bodyEl.querySelector('#commsStatusText');
    const dial = this.bodyEl.querySelector('#commsDial');

    dial.oninput = () => {
      currentFreq = Number(dial.value);
    };

    const drawWaves = () => {
      if (done) return;
      const now = performance.now();
      const diff = Math.abs(currentFreq - targetFreq);
      const isClose = diff <= 4;

      ctx.fillStyle = '#031510';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid lines
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 1;
      for (let y = 16; y < canvas.height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Target wave (bright emerald)
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const tFreq = 0.03 + (targetFreq / 100) * 0.07;
      for (let x = 0; x <= canvas.width; x += 3) {
        const y = 48 + Math.sin(x * tFreq + now * 0.005) * 28;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Player tuning wave (red -> yellow -> bright green when aligned!)
      ctx.strokeStyle = isClose ? '#4ade80' : (diff <= 14 ? '#facc15' : '#ef4444');
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const cFreq = 0.03 + (currentFreq / 100) * 0.07;
      const noise = isClose ? 0 : Math.min(14, diff * 0.35);
      for (let x = 0; x <= canvas.width; x += 3) {
        const y = 48 + Math.sin(x * cFreq + now * 0.005) * 28 + (Math.random() - 0.5) * noise;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (isClose) {
        if (!matchedSince) matchedSince = now;
        const holdMs = now - matchedSince;
        const pct = Math.min(100, Math.round((holdMs / 650) * 100));
        statusEl.style.color = '#4ade80';
        statusEl.textContent = `🟢 신호 일치! 동기화 중... ${pct}%`;
        if (holdMs >= 650) {
          done = true;
          clearInterval(this.activeTimer);
          this.activeTimer = null;
          finish();
        }
      } else {
        matchedSince = 0;
        statusEl.style.color = diff <= 14 ? '#facc15' : '#fca5a5';
        statusEl.textContent = diff <= 14 ? '🟡 거의 맞았습니다! 조금만 더 미세 조정!' : '📡 신호 불일치 — 다이얼을 돌려주세요';
      }
    };

    drawWaves();
    this.activeTimer = setInterval(drawWaves, 50);
  }
}
