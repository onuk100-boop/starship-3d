import { SpaceshipEngine3D } from './engine3d.js?v=20261225u';
import { PlayerControls } from './controls.js?v=20261225p';
import { MinimapRenderer } from './minimap.js?v=20261225r';
import { TaskMiniGame } from './tasks.js?v=20261225q';
import { SoundFX } from './audio.js?v=20261225s';

const MAP = window.MAP_DATA;
const socket = io({ reconnection: true, reconnectionDelay: 800 });
const sound = new SoundFX();

let sessionId = sessionStorage.getItem('starship_sid');
if (!sessionId) {
  sessionId = 's_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  sessionStorage.setItem('starship_sid', sessionId);
}

// Auth & App State
let authToken = localStorage.getItem('starship_token') || '';
let currentUser = null;
let pendingSetupUsername = '';
let myId = null;
let roomState = null;
let myRole = null;
let myTasks = [];
let myKillCooldownEnd = 0;
let myInVent = null;
let myVentUsesLeft = 0;
let myVentExitAt = 0;
let lastHeartbeatAt = 0;
let myPos = { x: MAP.SPAWN_POINTS[0].x, z: MAP.SPAWN_POINTS[0].z, yaw: 0, pitch: 0, moving: false };

function isHideAndSeek() {
  return roomState?.settings?.gameMode === 'hide_and_seek';
}
let selectedVoteTarget = null;
let hasVoted = false;
let serverInfo = null;
let isWatchingCCTV = false;
let currentCCTVCam = 0;
let lastPhase = null;
let lastMoveSend = 0;
let lastSabotageAlarm = 0;
let serverClockOffset = 0;
let latestAdminCounts = {};
let taskListCollapsed = window.innerWidth < 720;

function serverNow() {
  return Date.now() + serverClockOffset;
}

const $ = (id) => document.getElementById(id);

const screens = {
  auth: $('screenAuth'),
  home: $('screenHome'),
  lobby: $('screenLobby'),
  game: $('screenGame')
};

async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const res = await fetch(url, { ...options, headers });
  return res.json();
}

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => el.classList.toggle('active', k === name));
}

function showToast(text, tone = '') {
  const box = $('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

fetch('/api/server-info')
  .then(r => r.json())
  .then(info => { serverInfo = info; })
  .catch(() => {});

function getInviteUrl(code) {
  let base = window.location.origin;
  if ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && serverInfo?.lanUrl) {
    base = serverInfo.lanUrl;
  }
  return `${base}/?room=${encodeURIComponent(code)}`;
}

const savedName = localStorage.getItem('starship_nick') || '';
if (savedName) $('inputNickname').value = savedName;

const urlParams = new URLSearchParams(window.location.search);
const urlRoom = (urlParams.get('room') || '').trim().toUpperCase();
if (urlRoom) $('inputRoomCode').value = urlRoom;

// ================= 3D ENGINE, MINIMAPS, CONTROLS, TASKS =================
const engine = new SpaceshipEngine3D($('gameCanvas'));
const hudMiniMap = new MinimapRenderer($('hudMiniMapCanvas'), true);
const expandedMiniMap = new MinimapRenderer($('minimapCanvas'), false);
const adminMapRenderer = new MinimapRenderer($('adminMapCanvas'), false);

const taskMiniGame = new TaskMiniGame(
  $('modalTask'),
  $('taskModalTitle'),
  $('taskModalBody'),
  (idOrPanelId, isSabotage) => {
    if (isSabotage) {
      socket.emit('fix_sabotage_panel', { panelId: idOrPanelId });
    } else {
      socket.emit('complete_task', { taskId: idOrPanelId });
    }
    updateControlsEnabled();
  },
  () => updateControlsEnabled(),
  sound,
  (panelId, holding) => {
    socket.emit('set_reactor_hold', { panelId, holding });
  },
  (scanning) => {
    socket.emit('set_scanning', { active: scanning });
  }
);

const controls = new PlayerControls(
  $('gameCanvas'),
  $('joystickBase'),
  $('joystickKnob'),
  {
    onUse: () => handleUseAction(),
    onKill: () => handleKillAction(),
    onReport: () => handleReportAction(),
    onVent: () => handleVentAction(),
    onSabotage: () => openSabotageModal(),
    onToggleMap: () => toggleMinimap(),
    onVentSwitch: (dir) => { if (myInVent) switchVent(dir); },
    onPointerLockChange: (locked) => {
      if (!controls.isTouchDevice) {
        $('pcLookHint').classList.toggle('hidden', locked || !isInActive3D());
      }
    }
  }
);

function isInActive3D() {
  if (!roomState || roomState.phase !== 'playing') return false;
  if (!$('modalTask').classList.contains('hidden')) return false;
  if (!$('modalMinimap').classList.contains('hidden')) return false;
  if (!$('modalAdminMap').classList.contains('hidden')) return false;
  if (!$('modalSettings').classList.contains('hidden')) return false;
  // NOTE: #modalSabotage is non-blocking so Impostors can keep walking & turning freely while it is open!
  if (isWatchingCCTV) return false;
  return true;
}

function updateControlsEnabled() {
  const active = isInActive3D();
  controls.setEnabled(active);
  if (!controls.isTouchDevice) {
    $('pcLookHint').classList.toggle('hidden', !active || controls.pointerLocked);
  }
}

const showJoyDefault = controls.isTouchDevice;
$('inputShowJoy').checked = showJoyDefault;
$('joystickZone').classList.toggle('hidden', !showJoyDefault);
$('inputSens').value = String(controls.sensitivity);
$('sensVal').textContent = controls.sensitivity.toFixed(1);

// ================= AUTH, ACCOUNT & ADMIN LOGIC =================
function setAuthMsg(msg, isGood = false) {
  const el = $('authMsg');
  if (!msg) {
    el.classList.add('hidden');
    return;
  }
  el.textContent = msg;
  el.classList.toggle('good', isGood);
  el.classList.remove('hidden');
}

function showAuthTab(tab) {
  setAuthMsg('');
  $('formSetupPw').classList.add('hidden');
  $('authTabs').classList.remove('hidden');
  const isLogin = tab === 'login';
  $('tabLogin').classList.toggle('active', isLogin);
  $('tabRegister').classList.toggle('active', !isLogin);
  $('formLogin').classList.toggle('hidden', !isLogin);
  $('formRegister').classList.toggle('hidden', isLogin);
}

$('tabLogin').onclick = () => showAuthTab('login');
$('tabRegister').onclick = () => showAuthTab('register');
$('btnCancelSetupPw').onclick = () => {
  pendingSetupUsername = '';
  showAuthTab('login');
};

function enterLoggedInHome(user, pendingCount = 0) {
  currentUser = user;
  $('homeUserNick').textContent = `${user.nickname} (@${user.username})`;
  const isAdmin = user.role === 'admin';
  $('homeUserRoleBadge').textContent = isAdmin ? '👑 관리자' : '승인 회원';
  $('btnOpenAdmin').classList.toggle('hidden', !isAdmin);
  updateAdminBadge(pendingCount);

  if (!$('inputNickname').value.trim()) {
    $('inputNickname').value = user.nickname;
  } else {
    $('inputNickname').value = user.nickname;
  }
  localStorage.setItem('starship_nick', user.nickname);

  showScreen('home');

  // Auto-reconnect into active room if page refreshed mid-game
  const lastRoom = sessionStorage.getItem('starship_last_room');
  if (lastRoom && !roomState && socket.connected) {
    socket.emit('join_room', { code: lastRoom, name: user.nickname, sessionId, authToken }, (res) => {
      if (res?.ok && res.reconnected) {
        myId = res.playerId;
        showToast('연결이 복구되었습니다!', 'good');
      } else if (!res?.ok) {
        sessionStorage.removeItem('starship_last_room');
      }
    });
  }
}

function updateAdminBadge(count) {
  const badge = $('adminPendingBadge');
  if (count > 0) {
    badge.textContent = String(count);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

$('formLogin').onsubmit = async (e) => {
  e.preventDefault();
  sound.unlock();
  sound.playClick();
  setAuthMsg('');
  const username = $('loginUsername').value.trim();
  const password = $('loginPassword').value;
  if (!username) { setAuthMsg('아이디를 입력해 주세요!'); return; }

  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      setAuthMsg(res.error || '로그인에 실패했습니다.');
      return;
    }
    if (res.requirePasswordSetup) {
      pendingSetupUsername = res.username;
      $('authTabs').classList.add('hidden');
      $('formLogin').classList.add('hidden');
      $('formRegister').classList.add('hidden');
      $('formSetupPw').classList.remove('hidden');
      $('setupPwTitle').textContent = res.isAdmin
        ? '🔐 관리자(admin) 최초 비밀번호 설정'
        : `🔐 ${res.username} 새 비밀번호 설정`;
      $('setupPwSub').textContent = res.isAdmin
        ? '초기 암호가 비어 있습니다. 앞으로 사용할 관리자 비밀번호를 지정해 주세요!'
        : '관리자가 비밀번호를 초기화했습니다. 새 비밀번호를 지정해 주세요.';
      $('setupNewPw').value = '';
      $('setupConfirmPw').value = '';
      $('setupNewPw').focus();
      return;
    }
    authToken = res.token;
    localStorage.setItem('starship_token', authToken);
    $('loginPassword').value = '';
    const meRes = await apiFetch('/api/auth/me');
    enterLoggedInHome(res.user, meRes.pendingCount || 0);
    showToast(`${res.user.nickname}님 환영합니다!`, 'good');
  } catch {
    setAuthMsg('서버와 통신할 수 없습니다. 잠시 후 다시 시도해 주세요.');
  }
};

$('formSetupPw').onsubmit = async (e) => {
  e.preventDefault();
  sound.playClick();
  setAuthMsg('');
  const newPassword = $('setupNewPw').value;
  const confirmPw = $('setupConfirmPw').value;
  if (newPassword.length < 4) { setAuthMsg('비밀번호는 4자 이상으로 입력해 주세요.'); return; }
  if (newPassword !== confirmPw) { setAuthMsg('비밀번호 확인이 일치하지 않습니다.'); return; }

  try {
    const res = await apiFetch('/api/auth/setup-password', {
      method: 'POST',
      body: JSON.stringify({ username: pendingSetupUsername, newPassword })
    });
    if (!res.ok) {
      setAuthMsg(res.error || '비밀번호 설정에 실패했습니다.');
      return;
    }
    authToken = res.token;
    localStorage.setItem('starship_token', authToken);
    pendingSetupUsername = '';
    const meRes = await apiFetch('/api/auth/me');
    enterLoggedInHome(res.user, meRes.pendingCount || 0);
    showToast('비밀번호가 설정되었습니다! 로그인 완료!', 'good');
  } catch {
    setAuthMsg('서버 오류가 발생했습니다.');
  }
};

$('formRegister').onsubmit = async (e) => {
  e.preventDefault();
  sound.playClick();
  setAuthMsg('');
  const username = $('regUsername').value.trim();
  const nickname = $('regNickname').value.trim();
  const password = $('regPassword').value;
  const confirmPw = $('regPasswordConfirm').value;

  if (password !== confirmPw) {
    setAuthMsg('비밀번호 확인이 일치하지 않습니다.');
    return;
  }

  try {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, nickname, password })
    });
    if (!res.ok) {
      setAuthMsg(res.error || '회원가입에 실패했습니다.');
      return;
    }
    $('regUsername').value = '';
    $('regNickname').value = '';
    $('regPassword').value = '';
    $('regPasswordConfirm').value = '';
    showAuthTab('login');
    $('loginUsername').value = username;
    setAuthMsg(`✅ ${res.message}`, true);
  } catch {
    setAuthMsg('서버 오류가 발생했습니다.');
  }
};

async function refreshAuthStatus() {
  try {
    const res = await fetch('/api/auth/status').then(r => r.json());
    const needsSetup = Boolean(res?.adminNeedsSetup);
    $('loginPassword').placeholder = needsSetup ? '최초 admin 로그인 시 비워두고 로그인' : '비밀번호 입력';
    $('loginAdminHint').classList.toggle('hidden', !needsSetup);
  } catch {}
}

$('btnLogout').onclick = async () => {
  sound.playClick();
  try { await apiFetch('/api/auth/logout', { method: 'POST' }); } catch {}
  authToken = '';
  currentUser = null;
  localStorage.removeItem('starship_token');
  sessionStorage.removeItem('starship_last_room');
  showAuthTab('login');
  showScreen('auth');
  refreshAuthStatus();
  showToast('로그아웃되었습니다.');
};

// Account (Self-Service Password & Nickname Management)
function setAccountMsg(msg, isGood = false) {
  const el = $('accountMsg');
  if (!msg) { el.classList.add('hidden'); return; }
  el.textContent = msg;
  el.classList.toggle('good', isGood);
  el.classList.remove('hidden');
}

$('btnOpenAccount').onclick = () => {
  if (!currentUser) return;
  sound.playClick();
  setAccountMsg('');
  $('accountMetaInfo').innerHTML = `아이디: <strong>${escapeHtml(currentUser.username)}</strong> · 등급: <strong>${currentUser.role === 'admin' ? '👑 관리자' : '일반 회원'}</strong>`;
  $('curPwInput').value = '';
  $('newPwInput').value = '';
  $('confirmNewPwInput').value = '';
  $('accountNickInput').value = currentUser.nickname;
  $('modalAccount').classList.remove('hidden');
};
$('btnCloseAccount').onclick = () => $('modalAccount').classList.add('hidden');

$('formChangePw').onsubmit = async (e) => {
  e.preventDefault();
  sound.playClick();
  setAccountMsg('');
  const currentPassword = $('curPwInput').value;
  const newPassword = $('newPwInput').value;
  const confirmNew = $('confirmNewPwInput').value;
  if (newPassword.length < 4) { setAccountMsg('새 비밀번호는 4자 이상으로 입력해 주세요.'); return; }
  if (newPassword !== confirmNew) { setAccountMsg('새 비밀번호 확인이 일치하지 않습니다.'); return; }

  const res = await apiFetch('/api/account/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword })
  });
  if (!res.ok) {
    setAccountMsg(res.error || '비밀번호 변경에 실패했습니다.');
  } else {
    $('curPwInput').value = '';
    $('newPwInput').value = '';
    $('confirmNewPwInput').value = '';
    setAccountMsg(`✅ ${res.message}`, true);
  }
};

$('formChangeNick').onsubmit = async (e) => {
  e.preventDefault();
  sound.playClick();
  setAccountMsg('');
  const nickname = $('accountNickInput').value.trim();
  const res = await apiFetch('/api/account/nickname', {
    method: 'POST',
    body: JSON.stringify({ nickname })
  });
  if (!res.ok) {
    setAccountMsg(res.error || '닉네임 변경 실패');
  } else {
    currentUser = res.user;
    $('homeUserNick').textContent = `${res.user.nickname} (@${res.user.username})`;
    $('inputNickname').value = res.user.nickname;
    localStorage.setItem('starship_nick', res.user.nickname);
    setAccountMsg('✅ 기본 닉네임이 변경되었습니다!', true);
  }
};

// Admin Panel (Approve / Reject / Reset Password / Delete / Backup & Restore)
async function loadAdminUsers() {
  const res = await apiFetch('/api/admin/users');
  if (!res.ok) {
    showToast(res.error || '회원 목록을 불러오지 못했습니다.', 'danger');
    return;
  }
  const pending = res.users.filter(u => u.status === 'pending');
  const approved = res.users.filter(u => u.status === 'approved');
  updateAdminBadge(pending.length);
  $('adminPendingCountText').textContent = `${pending.length}명`;
  $('adminApprovedCountText').textContent = `${approved.length}명`;

  const isPg = res.storageMode === 'postgres';
  $('adminStorageBadge').textContent = isPg ? '🟢 클라우드 DB 영구 저장' : '🟡 임시 파일 저장';
  $('adminStorageBadge').style.background = isPg ? '#166534' : '#854d0e';
  $('adminStorageNote').textContent = isPg
    ? 'PostgreSQL DB에 연결되어 서버가 재시작/재배포되어도 관리자 암호와 회원 목록이 영구 보존됩니다.'
    : '현재 임시 파일(users.json) 모드입니다. Render 재배포 시 초기화되지 않게 하려면 Render 환경변수에 DATABASE_URL(무료 Neon/Supabase Postgres)을 추가하거나 아래 백업을 사용해 주세요.';

  const pList = $('adminPendingList');
  pList.innerHTML = '';
  if (pending.length === 0) {
    pList.innerHTML = '<div class="admin-empty">승인 대기 중인 회원이 없습니다.</div>';
  } else {
    pending.forEach(u => {
      const row = document.createElement('div');
      row.className = 'admin-user-row';
      row.innerHTML = `
        <div class="admin-user-info">
          <strong>${escapeHtml(u.nickname)} (@${escapeHtml(u.username)})</strong>
          <span>가입 신청: ${new Date(u.createdAt).toLocaleString('ko-KR')}</span>
        </div>
        <div class="admin-user-btns">
          <button class="btn small primary btn-approve">✅ 승인</button>
          <button class="btn small danger-outline btn-reject">❌ 거절</button>
        </div>
      `;
      row.querySelector('.btn-approve').onclick = async () => {
        sound.playClick();
        const r = await apiFetch('/api/admin/approve', { method: 'POST', body: JSON.stringify({ username: u.username }) });
        if (r.ok) { showToast(`${u.nickname}님 가입 승인 완료!`, 'good'); loadAdminUsers(); }
      };
      row.querySelector('.btn-reject').onclick = async () => {
        sound.playClick();
        if (!window.confirm(`${u.nickname} (@${u.username}) 가입 신청을 거절(삭제)할까요?`)) return;
        const r = await apiFetch('/api/admin/delete', { method: 'POST', body: JSON.stringify({ username: u.username }) });
        if (r.ok) { showToast('가입 신청을 거절했습니다.', 'warn'); loadAdminUsers(); }
      };
      pList.appendChild(row);
    });
  }

  const aList = $('adminApprovedList');
  aList.innerHTML = '';
  approved.forEach(u => {
    const row = document.createElement('div');
    row.className = 'admin-user-row';
    const isAdminRow = u.role === 'admin';
    row.innerHTML = `
      <div class="admin-user-info">
        <strong>${escapeHtml(u.nickname)} (@${escapeHtml(u.username)}) ${isAdminRow ? '👑' : ''}</strong>
        <span>${isAdminRow ? '관리자' : (u.hasPassword ? '승인 회원' : '암호 초기화됨 (재설정 대기)')}</span>
      </div>
      <div class="admin-user-btns">
        ${isAdminRow ? '<span class="badge">관리자</span>' : `
          <button class="btn small secondary btn-resetpw">🔑 암호초기화</button>
          <button class="btn small danger-outline btn-del">🗑️ 삭제</button>
        `}
      </div>
    `;
    if (!isAdminRow) {
      row.querySelector('.btn-resetpw').onclick = async () => {
        sound.playClick();
        if (!window.confirm(`${u.nickname}님의 비밀번호를 초기화할까요?\n다음 로그인 시 새 비밀번호를 직접 설정하게 됩니다.`)) return;
        const r = await apiFetch('/api/admin/reset-password', { method: 'POST', body: JSON.stringify({ username: u.username }) });
        if (r.ok) { showToast(`${u.nickname}님 비밀번호가 초기화되었습니다.`, 'good'); loadAdminUsers(); }
      };
      row.querySelector('.btn-del').onclick = async () => {
        sound.playClick();
        if (!window.confirm(`${u.nickname} (@${u.username}) 계정을 삭제할까요?`)) return;
        const r = await apiFetch('/api/admin/delete', { method: 'POST', body: JSON.stringify({ username: u.username }) });
        if (r.ok) { showToast('회원 계정이 삭제되었습니다.', 'warn'); loadAdminUsers(); }
      };
    }
    aList.appendChild(row);
  });
}

$('btnOpenAdmin').onclick = () => {
  sound.playClick();
  $('modalAdmin').classList.remove('hidden');
  loadAdminUsers();
};
$('btnCloseAdmin').onclick = () => $('modalAdmin').classList.add('hidden');
$('btnRefreshAdmin').onclick = () => { sound.playClick(); loadAdminUsers(); };

$('btnAdminBackup').onclick = async () => {
  sound.playClick();
  const res = await apiFetch('/api/admin/backup');
  if (!res.ok) { showToast(res.error || '백업 실패', 'danger'); return; }
  const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `starship3d-users-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('회원 백업 파일이 저장되었습니다!', 'good');
};

$('btnAdminRestore').onclick = () => {
  sound.playClick();
  $('adminRestoreFile').click();
};

$('adminRestoreFile').onchange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const res = await apiFetch('/api/admin/restore', {
      method: 'POST',
      body: JSON.stringify({ data })
    });
    if (res.ok) {
      showToast('회원 데이터가 성공적으로 복원되었습니다!', 'good');
      loadAdminUsers();
    } else {
      showToast(res.error || '복원에 실패했습니다.', 'danger');
    }
  } catch {
    showToast('올바른 JSON 백업 파일이 아닙니다.', 'danger');
  }
};

// Check saved login session on startup
async function initAuthSession() {
  refreshAuthStatus();
  if (!authToken) {
    showScreen('auth');
    return;
  }
  try {
    const res = await apiFetch('/api/auth/me');
    if (res.ok && res.user) {
      enterLoggedInHome(res.user, res.pendingCount || 0);
    } else {
      authToken = '';
      localStorage.removeItem('starship_token');
      showScreen('auth');
    }
  } catch {
    showScreen('auth');
  }
}
initAuthSession();

// ================= HOME EVENTS =================
function getEnteredName() {
  const n = $('inputNickname').value.trim() || currentUser?.nickname || `시민${Math.floor(Math.random() * 90 + 10)}`;
  localStorage.setItem('starship_nick', n);
  return n;
}

function setHomeError(msg) {
  const el = $('homeError');
  if (!msg) el.classList.add('hidden');
  else { el.textContent = msg; el.classList.remove('hidden'); }
}

$('btnCreateRoom').onclick = () => {
  sound.unlock();
  sound.playClick();
  setHomeError('');
  socket.emit('create_room', { name: getEnteredName(), sessionId, authToken }, (res) => {
    if (res?.ok) {
      myId = res.playerId;
      sessionStorage.setItem('starship_last_room', res.code);
      showScreen('lobby');
    } else {
      if (res?.requireLogin) { showScreen('auth'); setAuthMsg(res.error); return; }
      setHomeError(res?.error || '방 생성에 실패했습니다.');
    }
  });
};

$('btnJoinRoom').onclick = () => {
  sound.unlock();
  sound.playClick();
  setHomeError('');
  const code = $('inputRoomCode').value.trim().toUpperCase();
  if (!code) { setHomeError('방 코드를 입력해 주세요!'); return; }
  socket.emit('join_room', { code, name: getEnteredName(), sessionId, authToken }, (res) => {
    if (res?.ok) {
      myId = res.playerId;
      sessionStorage.setItem('starship_last_room', res.code);
    } else {
      if (res?.requireLogin) { showScreen('auth'); setAuthMsg(res.error); return; }
      setHomeError(res?.error || '방 입장에 실패했습니다.');
    }
  });
};

$('inputRoomCode').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('btnJoinRoom').click();
});

// ================= LOBBY EVENTS =================
$('btnLeaveRoom').onclick = () => {
  sound.playClick();
  socket.emit('leave_room');
  sessionStorage.removeItem('starship_last_room');
  roomState = null;
  showScreen('home');
};

$('btnAddAI').onclick = () => { sound.playClick(); socket.emit('add_ai'); };
$('btnRemoveAI').onclick = () => { sound.playClick(); socket.emit('remove_ai'); };
$('btnCopyLink').onclick = () => copyInviteLink();
$('btnQrCopy').onclick = () => copyInviteLink();

function copyInviteLink() {
  if (!roomState) return;
  const url = getInviteUrl(roomState.code);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('초대 링크가 복사되었습니다! 카톡에 붙여넣으세요', 'good'));
  } else {
    window.prompt('아래 링크를 복사해 친구에게 보내세요:', url);
  }
}

$('btnShowQr').onclick = () => openQrModal();
$('lobbyQrPreview').onclick = () => openQrModal();
$('btnCloseQr').onclick = () => $('modalQr').classList.add('hidden');

function openQrModal() {
  if (!roomState) return;
  const url = getInviteUrl(roomState.code);
  $('qrModalCode').textContent = roomState.code;
  $('qrModalUrl').textContent = url;
  $('qrModalImg').src = `/api/qr?url=${encodeURIComponent(url)}`;
  $('modalQr').classList.remove('hidden');
}

const bindSetting = (id, key, mode = 'number') => {
  $(id).addEventListener('change', (e) => {
    const val = mode === 'checkbox' ? e.target.checked : (mode === 'string' ? e.target.value : Number(e.target.value));
    socket.emit('update_settings', { [key]: val });
  });
};
bindSetting('setGameMode', 'gameMode', 'string');
bindSetting('setHideDuration', 'hideDuration', 'number');
bindSetting('setAiImpostor', 'allowAiImpostor', 'checkbox');
bindSetting('setVisualTasks', 'visualTasks', 'checkbox');
bindSetting('setImpostorCount', 'impostorCount', 'number');
bindSetting('setKillCooldown', 'killCooldown', 'number');
bindSetting('setMoveSpeed', 'moveSpeed', 'number');
bindSetting('setTasksPerCrew', 'tasksPerCrew', 'number');

$('btnStartGame').onclick = () => {
  sound.unlock();
  sound.playClick();
  enterFullscreen();
  socket.emit('start_game', {}, (res) => {
    if (res && !res.ok) showToast(res.error, 'warn');
  });
};

$('btnReturnLobby').onclick = () => {
  sound.playClick();
  socket.emit('return_lobby');
};

// ================= FULLSCREEN (HIDE MOBILE ADDRESS BAR LIKE REAL AMONG US!) =================
let autoFsTried = false;

function isFullscreenActive() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function enterFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
  if (!req || isFullscreenActive()) return false;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return true;
  } catch {
    return false;
  }
}

function exitFullscreen() {
  const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
  if (!ex || !isFullscreenActive()) return;
  try {
    const p = ex.call(document);
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

function toggleFullscreen() {
  sound.playClick();
  if (isFullscreenActive()) {
    exitFullscreen();
    return;
  }
  const ok = enterFullscreen();
  if (!ok) {
    // iOS Safari in-tab fallback guidance
    showToast('아이폰 Safari는 공유(⬆️) → [홈 화면에 추가]로 실행하면 주소창 없이 전체화면으로 플레이됩니다!', 'warn');
  }
}

function updateFullscreenButton() {
  const lbl = $('btnFullscreenLabel');
  if (lbl) lbl.textContent = isFullscreenActive() ? '축소' : '전체화면';
  engine.onResize();
}

document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
window.addEventListener('orientationchange', () => setTimeout(() => engine.onResize(), 180));

// Auto-enter fullscreen & unlock mobile Web Audio on first touch during gameplay!
$('screenGame').addEventListener('touchstart', () => {
  sound.unlock();
  if (!autoFsTried && roomState && roomState.phase === 'playing' && !isFullscreenActive()) {
    autoFsTried = true;
    enterFullscreen();
  }
}, { passive: true });

// ================= MULTI-TOUCH INSTANT TAP HELPER (WALK WHILE KILLING / SABOTAGING!) =================
function bindInstantTap(el, handler) {
  if (!el) return;
  let lastTouchTs = 0;
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    lastTouchTs = Date.now();
    handler(e);
  }, { passive: false });
  el.addEventListener('click', (e) => {
    if (Date.now() - lastTouchTs < 420) return;
    e.stopPropagation();
    handler(e);
  });
}

// ================= IN-GAME UI EVENTS =================
bindInstantTap($('btnToggleTaskList'), () => {
  taskListCollapsed = !taskListCollapsed;
  $('hudTaskList').classList.toggle('hidden', taskListCollapsed);
});

// Direct Interactive Minimap Tap/Click (Impostors—alive OR ghost!—can trigger Sabotage & Lock Doors WHILE WALKING!)
function handleMinimapInteraction(renderer, clientX, clientY, allowExpandFallback) {
  if (!roomState || roomState.phase !== 'playing') return;
  if (myRole === 'impostor') {
    const hit = renderer.hitTest(clientX, clientY);
    if (hit) {
      sound.playClick();
      if (hit.kind === 'sabotage') {
        socket.emit('trigger_sabotage', { type: hit.id });
      } else if (hit.kind === 'door') {
        socket.emit('lock_door', { roomId: hit.id });
      }
      return;
    }
    // For Impostors in Classic mode tapping the compact minimap while running, never pop open a blocking modal on a slight miss!
    if (!isHideAndSeek()) return;
  }
  if (allowExpandFallback) {
    toggleMinimap();
  }
}

{
  let lastMiniTouch = 0;
  $('hudMiniMapCanvas').addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    lastMiniTouch = Date.now();
    const t = e.changedTouches[0];
    if (t) handleMinimapInteraction(hudMiniMap, t.clientX, t.clientY, true);
  }, { passive: false });
  $('hudMiniMapCanvas').addEventListener('click', (e) => {
    if (Date.now() - lastMiniTouch < 420) return;
    e.stopPropagation();
    handleMinimapInteraction(hudMiniMap, e.clientX, e.clientY, true);
  });
}

{
  let lastExpTouch = 0;
  $('minimapCanvas').addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    lastExpTouch = Date.now();
    const t = e.changedTouches[0];
    if (t) handleMinimapInteraction(expandedMiniMap, t.clientX, t.clientY, false);
  }, { passive: false });
  $('minimapCanvas').addEventListener('click', (e) => {
    if (Date.now() - lastExpTouch < 420) return;
    e.stopPropagation();
    handleMinimapInteraction(expandedMiniMap, e.clientX, e.clientY, false);
  });
}

bindInstantTap($('btnExpandMap'), () => toggleMinimap());
bindInstantTap($('btnFullscreen'), () => toggleFullscreen());
$('btnCloseMap').onclick = () => {
  $('modalMinimap').classList.add('hidden');
  updateControlsEnabled();
};
$('btnCloseAdminMap').onclick = () => {
  $('modalAdminMap').classList.add('hidden');
  updateControlsEnabled();
};

function toggleMinimap() {
  if (!roomState || roomState.phase !== 'playing') return;
  sound.playClick();
  $('modalMinimap').classList.toggle('hidden');
  updateControlsEnabled();
}

bindInstantTap($('btnOpenSettings'), () => {
  sound.playClick();
  $('modalSettings').classList.remove('hidden');
  updateControlsEnabled();
});
$('btnCloseSettings').onclick = () => {
  $('modalSettings').classList.add('hidden');
  updateControlsEnabled();
};
$('inputSens').oninput = (e) => {
  const v = Number(e.target.value);
  controls.setSensitivity(v);
  $('sensVal').textContent = v.toFixed(1);
};
$('inputSound').onchange = (e) => { sound.muted = !e.target.checked; };
$('inputShowJoy').onchange = (e) => { $('joystickZone').classList.toggle('hidden', !e.target.checked); };

$('btnCloseTask').onclick = () => {
  taskMiniGame.close();
  updateControlsEnabled();
};

// Action Buttons (Instant Multi-Touch so Impostor can KILL / VENT / SABOTAGE while walking with left thumb!)
bindInstantTap($('btnUse'), () => handleUseAction());
bindInstantTap($('btnReport'), () => handleReportAction());
bindInstantTap($('btnKill'), () => handleKillAction());
bindInstantTap($('btnVent'), () => handleVentAction());
bindInstantTap($('btnSabotage'), () => openSabotageModal());

bindInstantTap($('btnVentPrev'), () => switchVent(-1));
bindInstantTap($('btnVentNext'), () => switchVent(1));
bindInstantTap($('btnVentExit'), () => handleVentAction());

bindInstantTap($('btnCloseSabotage'), () => {
  $('modalSabotage').classList.add('hidden');
});
bindInstantTap($('btnSabLights'), () => triggerSab('lights'));
bindInstantTap($('btnSabReactor'), () => triggerSab('reactor'));
bindInstantTap($('btnSabO2'), () => triggerSab('o2'));
bindInstantTap($('btnSabComms'), () => triggerSab('comms'));

function triggerSab(type) {
  sound.playClick();
  socket.emit('trigger_sabotage', { type });
  $('modalSabotage').classList.add('hidden');
}

// 4-Channel Simultaneous CCTV Monitor + Universal ESC close + Sabotage PC Quick Keys (1-4)!
bindInstantTap($('btnCloseCctv'), () => closeCCTV());
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (isWatchingCCTV && (e.code === 'Escape' || e.code === 'KeyE')) {
    closeCCTV();
    return;
  }
  if (e.code === 'Escape') {
    let closedAny = false;
    if (!$('modalTask').classList.contains('hidden')) { taskMiniGame.close(); closedAny = true; }
    if (!$('modalMinimap').classList.contains('hidden')) { $('modalMinimap').classList.add('hidden'); closedAny = true; }
    if (!$('modalAdminMap').classList.contains('hidden')) { $('modalAdminMap').classList.add('hidden'); closedAny = true; }
    if (!$('modalSettings').classList.contains('hidden')) { $('modalSettings').classList.add('hidden'); closedAny = true; }
    if (!$('modalSabotage').classList.contains('hidden')) { $('modalSabotage').classList.add('hidden'); closedAny = true; }
    if (closedAny) updateControlsEnabled();
    return;
  }
  if (!$('modalSabotage').classList.contains('hidden') && myRole === 'impostor') {
    if (e.code === 'Digit1') triggerSab('lights');
    else if (e.code === 'Digit2') triggerSab('reactor');
    else if (e.code === 'Digit3') triggerSab('o2');
    else if (e.code === 'Digit4') triggerSab('comms');
  }
});

function openCCTV() {
  isWatchingCCTV = true;
  currentCCTVCam = 0;
  engine.setCCTVViewIndex(0);
  $('cctvOverlay').classList.remove('hidden');
  $('screenGame').classList.add('in-cctv');
  socket.emit('set_cctv', { active: true });
  updateControlsEnabled();
}

function closeCCTV() {
  if (!isWatchingCCTV) return;
  isWatchingCCTV = false;
  engine.setCCTVViewIndex(-1);
  $('cctvOverlay').classList.add('hidden');
  $('screenGame').classList.remove('in-cctv');
  socket.emit('set_cctv', { active: false });
  updateControlsEnabled();
}

// Meeting: Host '진행(투표 시작)', Chat (living only!), Skip Vote
$('btnHostStartVote').onclick = () => {
  sound.playClick();
  socket.emit('start_voting');
};

$('chatForm').onsubmit = (e) => {
  e.preventDefault();
  const me = getMe();
  if (!me || !me.alive) return; // Dead players cannot chat!
  const text = $('chatInput').value.trim();
  if (!text) return;
  socket.emit('send_chat', { text });
  $('chatInput').value = '';
};

$('btnSkipVote').onclick = () => {
  if (hasVoted || roomState?.phase !== 'meeting_vote') return;
  const me = getMe();
  if (!me || !me.alive) return;
  sound.playClick();
  hasVoted = true;
  socket.emit('cast_vote', { targetId: 'skip' });
  $('btnSkipVote').disabled = true;
  $('voteStatusMsg').textContent = '스킵에 투표했습니다. 모든 생존자가 투표할 때까지 대기 중...';
};

// ================= PROXIMITY & CONTEXTUAL ACTIONS =================
function getMe() {
  return roomState?.players?.find(p => p.id === myId) || null;
}

function findContextTarget() {
  const me = getMe();
  if (!me || !roomState || roomState.phase !== 'playing' || myInVent) return null;

  // 1. Active Sabotage Repair Panel (alive players only, unfixed panels only)
  if (me.alive && roomState.sabotage && MAP.SABOTAGES[roomState.sabotage.type]) {
    const sDef = MAP.SABOTAGES[roomState.sabotage.type];
    const fixedSet = new Set(roomState.sabotage.fixedPanels || []);
    for (const pn of sDef.panels) {
      if (fixedSet.has(pn.id)) continue;
      if (Math.hypot(pn.pos.x - myPos.x, pn.pos.z - myPos.z) < 2.9) {
        return { kind: 'sabotage', type: roomState.sabotage.type, panelDef: pn, label: '수리' };
      }
    }
  }

  // 2. My uncompleted task (both living crewmates AND crewmate ghosts!)
  if (myRole === 'crewmate') {
    for (const t of myTasks) {
      if (t.completed) continue;
      const def = MAP.TASKS.find(d => d.id === t.id);
      if (def && Math.hypot(def.pos.x - myPos.x, def.pos.z - myPos.z) < 2.7) {
        return { kind: 'task', taskDef: def, label: '미션' };
      }
    }
  }

  // 3. Emergency Button (alive only, Classic mode only — no meetings in Hide & Seek!)
  if (me.alive && !isHideAndSeek() && Math.hypot(MAP.EMERGENCY_BUTTON.x - myPos.x, MAP.EMERGENCY_BUTTON.z - myPos.z) < 2.7) {
    return { kind: 'emergency', label: '긴급회의' };
  }

  // 4. Security CCTV console (alive only)
  const commsDown = roomState.sabotage?.type === 'comms';
  if (me.alive && Math.hypot(MAP.CCTV_CONSOLE.pos.x - myPos.x, MAP.CCTV_CONSOLE.pos.z - myPos.z) < 2.6) {
    return { kind: 'cctv', label: commsDown ? 'CCTV(차단)' : 'CCTV' };
  }

  // 5. Admin Map Table (alive only — anonymous live room occupancy!)
  if (me.alive && MAP.ADMIN_CONSOLE && Math.hypot(MAP.ADMIN_CONSOLE.pos.x - myPos.x, MAP.ADMIN_CONSOLE.pos.z - myPos.z) < 2.6) {
    return { kind: 'admin_map', label: commsDown ? '지도(차단)' : '인원지도' };
  }

  return null;
}

function findReportableBody() {
  const me = getMe();
  if (!me || !me.alive || myInVent || !roomState || isHideAndSeek()) return null;
  for (const b of roomState.deadBodies || []) {
    if (Math.hypot(b.x - myPos.x, b.z - myPos.z) < 4.1 && MAP.hasLineOfSight(myPos.x, myPos.z, b.x, b.z, roomState.lockedDoors)) {
      return b;
    }
  }
  return null;
}

function findKillableTarget() {
  const me = getMe();
  if (!me || !me.alive || myRole !== 'impostor' || myInVent || !roomState) return null;
  if (isHideAndSeek() && serverNow() < (roomState.hideState?.releaseAt || 0)) return null;
  if (serverNow() < myKillCooldownEnd) return null;

  let best = null;
  let bestD = 3.05;
  for (const p of roomState.players) {
    if (p.id === myId || !p.alive || p.inVent || p.role === 'impostor') continue;
    const d = Math.hypot(p.x - myPos.x, p.z - myPos.z);
    if (d < bestD && MAP.hasLineOfSight(myPos.x, myPos.z, p.x, p.z, roomState.lockedDoors)) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function findNearestVent() {
  const me = getMe();
  if (!me || !me.alive) return null;
  if (isHideAndSeek()) {
    if (myRole !== 'crewmate' || (!myInVent && myVentUsesLeft <= 0)) return null;
  } else {
    if (myRole !== 'impostor') return null;
  }
  for (const v of MAP.VENTS) {
    if (Math.hypot(v.pos.x - myPos.x, v.pos.z - myPos.z) < 2.3) return v;
  }
  return null;
}

function handleUseAction() {
  if (!isInActive3D()) return;
  const ctx = findContextTarget();
  if (!ctx) return;
  sound.playClick();
  if (ctx.kind === 'task') {
    taskMiniGame.openTask(ctx.taskDef, Boolean(roomState?.settings?.visualTasks));
    updateControlsEnabled();
  } else if (ctx.kind === 'sabotage') {
    taskMiniGame.openSabotageFix(ctx.type, ctx.panelDef);
    updateControlsEnabled();
  } else if (ctx.kind === 'emergency') {
    socket.emit('report_or_emergency', { mode: 'emergency' });
  } else if (ctx.kind === 'cctv') {
    if (roomState?.sabotage?.type === 'comms') {
      showToast('📡 통신 장애로 CCTV를 사용할 수 없습니다! 통신실에서 복구하세요.', 'warn');
      return;
    }
    openCCTV();
  } else if (ctx.kind === 'admin_map') {
    if (roomState?.sabotage?.type === 'comms') {
      showToast('📡 통신 장애로 인원 지도를 볼 수 없습니다! 통신실에서 복구하세요.', 'warn');
      return;
    }
    $('modalAdminMap').classList.remove('hidden');
    updateControlsEnabled();
  }
}

function handleReportAction() {
  if (!isInActive3D()) return;
  if (!findReportableBody()) return;
  sound.playClick();
  socket.emit('report_or_emergency', { mode: 'report' });
}

function handleKillAction() {
  if (!isInActive3D()) return;
  const target = findKillableTarget();
  if (!target) return;
  // Flush latest walking position to server immediately so sprinting kills never miss due to network lag!
  socket.emit('player_move', {
    x: myPos.x,
    z: myPos.z,
    yaw: myPos.yaw + Math.PI,
    pitch: myPos.pitch
  });
  sound.playKill();
  triggerSlashFlash();
  socket.emit('attempt_kill', { targetId: target.id });
}

function triggerSlashFlash() {
  const el = $('killSlashFlash');
  el.classList.remove('hidden');
  void el.offsetWidth;
  setTimeout(() => el.classList.add('hidden'), 420);
}

function handleVentAction() {
  if (!roomState || roomState.phase !== 'playing') return;
  if (isHideAndSeek()) {
    if (myRole !== 'crewmate') return;
  } else {
    if (myRole !== 'impostor') return;
  }
  if (!myInVent && !findNearestVent()) return;
  sound.playVent();
  socket.emit('vent_action', { action: 'toggle' });
}

function triggerVentTravelFlash() {
  const el = $('ventTravelFlash');
  el.classList.remove('hidden');
  void el.offsetWidth;
  setTimeout(() => el.classList.add('hidden'), 300);
}

function switchVent(dir) {
  if (!myInVent || isHideAndSeek()) return;
  const cur = MAP.VENTS.find(v => v.id === myInVent);
  if (!cur) return;
  const net = MAP.VENTS.filter(v => v.network === cur.network);
  const idx = net.findIndex(v => v.id === cur.id);
  const next = net[(idx + dir + net.length) % net.length];
  if (next) {
    sound.playVent();
    triggerVentTravelFlash();
    socket.emit('vent_action', { action: 'switch', targetVentId: next.id });
  }
}

function getMaxDoorLockEnd() {
  let maxEnd = 0;
  for (const exp of Object.values(roomState?.lockedDoors || {})) {
    if (exp > maxEnd) maxEnd = exp;
  }
  return maxEnd;
}

function openSabotageModal() {
  if (!isInActive3D() || myRole !== 'impostor') return;
  const panel = $('modalSabotage');
  // Toggle closed if already open!
  if (!panel.classList.contains('hidden')) {
    sound.playClick();
    panel.classList.add('hidden');
    return;
  }
  if (roomState.sabotage) {
    showToast('이미 사보타지가 진행 중입니다!', 'warn');
    return;
  }
  const now = serverNow();
  const doorLockEnd = getMaxDoorLockEnd();
  if (now < doorLockEnd) {
    const left = Math.ceil((doorLockEnd - now) / 1000);
    showToast(`문 잠금 중에는 사보타지를 사용할 수 없습니다! (${left}초 후 가능)`, 'warn');
    return;
  }
  if (now < (roomState.sabotageCooldownEnd || 0)) {
    const left = Math.ceil((roomState.sabotageCooldownEnd - now) / 1000);
    showToast(`사보타지 쿨타임: ${left}초 남음`, 'warn');
    return;
  }
  sound.playClick();
  // On PC with Pointer Lock, release mouse cursor so player can click sabotage while keeping WASD walking active!
  if (!controls.isTouchDevice && controls.pointerLocked) {
    document.exitPointerLock?.();
  }
  // Non-blocking floating panel: do NOT disable controls so Impostor keeps walking smoothly!
  panel.classList.remove('hidden');
}

// ================= SOCKET EVENTS =================
socket.on('connect', () => {
  myId = socket.id;
  const lastRoom = sessionStorage.getItem('starship_last_room');
  const savedNick = currentUser?.nickname || localStorage.getItem('starship_nick');
  if (lastRoom && savedNick && authToken && !roomState) {
    socket.emit('join_room', { code: lastRoom, name: savedNick, sessionId, authToken }, (res) => {
      if (res?.ok && res.reconnected) {
        myId = res.playerId;
        showToast('연결이 복구되었습니다!', 'good');
      } else if (!res?.ok) {
        sessionStorage.removeItem('starship_last_room');
      }
    });
  }
});

socket.on('toast', ({ text, tone }) => showToast(text, tone));

socket.on('role_reveal', ({ role, gameMode, impostors, impostorCount, tasks }) => {
  myRole = role;
  myTasks = tasks || [];
  sound.playRoleReveal(role === 'impostor');

  const title = $('revealTitle');
  const sub = $('revealSub');
  const partners = $('revealPartners');

  if (gameMode === 'hide_and_seek') {
    if (role === 'impostor') {
      title.textContent = '🔪 술래 (추격자)';
      title.className = 'reveal-title impostor';
      sub.textContent = '10초 뒤 출발합니다! 제한 시간 안에 모든 생존자를 찾아내세요! (킬 쿨타임 3초)';
      partners.textContent = '🔥 마지막 45초 파이널 하이드 시 속도 증가 + 생존자 레이더 발동!';
    } else {
      title.textContent = '🏃 생존자 (숨기)';
      title.className = 'reveal-title crewmate';
      sub.textContent = '10초 안에 숨으세요! 미션 1개 완료 시 남은 시간 -10초! (벤트 1회 · 최대 8초 숨기 가능)';
      partners.textContent = impostors.length > 0 ? `🔪 술래 정체: ${impostors.map(i => i.name).join(', ')}` : '';
    }
  } else if (role === 'impostor') {
    title.textContent = '임포스터';
    title.className = 'reveal-title impostor';
    sub.textContent = '시민 몰래 모두 처치하거나 사보타지로 우주선을 장악하세요!';
    partners.textContent = impostors.length > 1
      ? `동료 임포스터: ${impostors.map(i => i.name).join(', ')}`
      : '당신은 단독 임포스터입니다.';
  } else {
    title.textContent = '시민 (크루원)';
    title.className = 'reveal-title crewmate';
    sub.textContent = `우주선 안에 임포스터가 ${impostorCount}명 숨어 있습니다. 모든 시민이 미션을 완료하거나 임포스터를 추방하세요!`;
    partners.textContent = '';
  }

  $('overlayRoleReveal').classList.remove('hidden');
});

socket.on('task_completed', ({ tasks }) => {
  myTasks = tasks || [];
  renderTaskListHUD();
  engine.updateTaskBeacons(myTasks, myRole);
});

socket.on('task_progress', (prog) => {
  updateTaskBarHUD(prog);
});

socket.on('kill_confirmed', ({ killCooldownEnd }) => {
  myKillCooldownEnd = killCooldownEnd;
});

// 3D Slice Animation + Bloody Dead Body Spawn for everyone!
socket.on('kill_event', (ev) => {
  if (!roomState) return;
  engine.spawnKillSliceEffect(ev.x, ev.z, ev.victimColor);
  if (ev.body) {
    const exists = (roomState.deadBodies || []).some(b => b.id === ev.body.id);
    if (!exists) {
      roomState.deadBodies = [...(roomState.deadBodies || []), ev.body];
      engine.syncDeadBodies(roomState.deadBodies);
    }
  }
});

// Dramatic Slicing Cutscene + Killer Reveal for the victim!
socket.on('you_died', ({ killerName, killerColor, victimColor }) => {
  sound.playKill();
  sound.resetJawsBGM();
  closeCCTV();
  taskMiniGame.close();
  $('modalMinimap').classList.add('hidden');
  $('modalAdminMap').classList.add('hidden');
  $('modalSabotage').classList.add('hidden');
  $('ventNavBar').classList.add('hidden');
  $('ventPeekOverlay').classList.add('hidden');
  $('hideDangerVignette').classList.add('hidden');
  $('hideDangerMeter').classList.add('hidden');
  $('screenGame').classList.remove('in-vent', 'in-cctv');
  myInVent = null;
  updateControlsEnabled();

  const kCol = (MAP.COLORS.find(c => c.id === killerColor) || MAP.COLORS[0]).hex;
  const vCol = (MAP.COLORS.find(c => c.id === victimColor) || MAP.COLORS[1]).hex;

  $('sliceKillerAvatar').style.background = kCol;
  $('sliceVictimTop').style.background = vCol;
  $('sliceVictimBot').style.background = vCol;
  $('deathKillerText').textContent = isHideAndSeek()
    ? `🔪 술래 ${killerName} 님에게 잡혔습니다!`
    : `🔪 ${killerName} 님에게 살해당했습니다!`;
  const noteEl = $('deathNoteText');
  if (noteEl) {
    noteEl.textContent = isHideAndSeek()
      ? '유령이 되었습니다! 남은 미션을 완료하면 생존자들의 남은 시간을 줄여줄 수 있습니다.'
      : '이제 유령이 됩니다. 임포스터 정체를 확인할 수 있으며 남은 미션을 계속 수행할 수 있습니다.';
  }

  const overlay = $('overlayDeathFlash');
  overlay.classList.remove('hidden');
  setTimeout(() => {
    overlay.classList.add('hidden');
  }, 2600);
});

socket.on('vent_state', ({ inVent, x, z, killCooldownEnd, ventUsesLeft, ventExitAt }) => {
  const wasInVent = Boolean(myInVent);
  myInVent = inVent;
  myPos.x = x;
  myPos.z = z;
  if (killCooldownEnd) myKillCooldownEnd = killCooldownEnd;
  if (ventUsesLeft !== undefined) myVentUsesLeft = ventUsesLeft;
  myVentExitAt = ventExitAt || 0;

  const bar = $('ventNavBar');
  const peek = $('ventPeekOverlay');
  const hideMode = isHideAndSeek();
  $('btnVentPrev').classList.toggle('hidden', hideMode);
  $('btnVentNext').classList.toggle('hidden', hideMode);
  $('screenGame').classList.toggle('in-vent', Boolean(inVent));
  if (inVent) {
    const v = MAP.VENTS.find(item => item.id === inVent);
    $('ventCurrentLabel').textContent = hideMode
      ? `벤트 숨기 중 (남은 횟수: ${myVentUsesLeft}회)`
      : (v ? v.label : '벤트 내부');
    bar.classList.remove('hidden');
    peek.classList.remove('hidden');
    if (!wasInVent) {
      // Gently tilt camera slightly upward to peek out through the floor vent slats!
      controls.setAngles(controls.yaw, 0.22);
    }
  } else {
    bar.classList.add('hidden');
    peek.classList.add('hidden');
    if (wasInVent) {
      controls.setAngles(controls.yaw, 0);
    }
  }
});

socket.on('vent_fx', ({ playerId, ventId, action, color, x, z }) => {
  const isMe = playerId === myId;
  engine.spawnVentAnim(ventId, action, color, isMe);
  if (!isMe && Math.hypot(x - myPos.x, z - myPos.z) < 11) {
    sound.playVent();
  }
});

socket.on('doors_update', ({ lockedDoors, doorCooldowns, justLockedRoom }) => {
  if (!roomState) return;
  roomState.lockedDoors = lockedDoors || {};
  if (doorCooldowns !== undefined) roomState.doorCooldowns = doorCooldowns;
  if (justLockedRoom) {
    // Auto-close sabotage quick panel if a door just slammed shut (sabotage unavailable while door is locked!)
    $('modalSabotage').classList.add('hidden');
    sound.playDoorSlam();
    // Immediately push local player cleanly out of the closing doorway if standing inside it!
    if (!myInVent && MAP.ejectFromDoor) {
      const ej = MAP.ejectFromDoor(myPos.x, myPos.z, justLockedRoom);
      if (ej.ejected) {
        myPos.x = ej.x;
        myPos.z = ej.z;
        socket.emit('player_move', { x: myPos.x, z: myPos.z, yaw: myPos.yaw + Math.PI, pitch: myPos.pitch });
      }
    }
    const dDef = MAP.DOOR_ROOMS[justLockedRoom];
    if (dDef && myRole === 'impostor') {
      showToast(`🚪 ${dDef.name} 문이 10초간 잠겼습니다!`, 'warn');
    }
  }
});

socket.on('cctv_status', ({ active }) => {
  engine.setCCTVStatus(active);
});

socket.on('sabotage_update', (payload) => {
  if (!roomState) return;
  const sab = payload && 'sabotage' in payload ? payload.sabotage : payload;
  if (payload && payload.sabotageCooldownEnd !== undefined) {
    roomState.sabotageCooldownEnd = payload.sabotageCooldownEnd;
  }
  const prevType = roomState.sabotage?.type || null;
  const wasNull = !roomState.sabotage;
  roomState.sabotage = sab;
  taskMiniGame.updateReactorStatus(sab);
  // Communications sabotage immediately kicks viewer off CCTV & Admin Map and scrambles task list!
  if (sab && sab.type === 'comms') {
    if (isWatchingCCTV) {
      closeCCTV();
      showToast('📡 통신 장애 발생! CCTV 연결이 끊겼습니다.', 'danger');
    }
    if (!$('modalAdminMap').classList.contains('hidden')) {
      $('modalAdminMap').classList.add('hidden');
      updateControlsEnabled();
    }
  }
  if (prevType === 'comms' || sab?.type === 'comms') {
    renderTaskListHUD();
  }
  if (sab && wasNull) {
    sound.playSabotageAlarm();
    const def = MAP.SABOTAGES[sab.type];
    if (def) showToast(`🚨 ${def.desc}`, 'danger');
  }
});

socket.on('chat_message', (entry) => {
  appendChatMessage(entry);
});

socket.on('vote_update', ({ votedIds }) => {
  if (!roomState) return;
  roomState.votedIds = votedIds;
  renderMeetingPanel();
});

socket.on('world_tick', (snap) => {
  if (!roomState || roomState.phase !== 'playing') return;
  roomState.sabotage = snap.sabotage;
  if (snap.lockedDoors) roomState.lockedDoors = snap.lockedDoors;
  if (snap.adminCounts) latestAdminCounts = snap.adminCounts;
  if (snap.hideState !== undefined) roomState.hideState = snap.hideState;
  for (const sp of snap.players) {
    const p = roomState.players.find(pl => pl.id === sp.id);
    if (p) {
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.alive = sp.alive;
      p.inVent = sp.inVent;
      p.watchingCCTV = sp.watchingCCTV;
      p.scanning = sp.scanning;
    }
  }
  const me = getMe();
  engine.syncPlayers(roomState.players, myId, myRole === 'impostor' || isHideAndSeek(), me ? me.alive : true);
});

socket.on('room_state', (state) => {
  if (state.serverNow) serverClockOffset = state.serverNow - Date.now();
  const prevPhase = lastPhase;
  roomState = state;
  lastPhase = state.phase;

  const me = getMe();
  if (me) {
    if (me.role) myRole = me.role;
    myTasks = state.myTasks || myTasks;
    myKillCooldownEnd = state.myKillCooldownEnd || 0;
    myInVent = state.myInVent || null;
    myVentUsesLeft = state.myVentUsesLeft ?? myVentUsesLeft;
    myVentExitAt = state.myVentExitAt || 0;
  }

  if (state.phase === 'lobby') {
    closeCCTV();
    taskMiniGame.close();
    $('overlayRoleReveal').classList.add('hidden');
    $('overlayMeeting').classList.add('hidden');
    $('overlayGameOver').classList.add('hidden');
    $('modalMinimap').classList.add('hidden');
    $('modalAdminMap').classList.add('hidden');
    $('modalSabotage').classList.add('hidden');
    $('ventNavBar').classList.add('hidden');
    $('ventPeekOverlay').classList.add('hidden');
    $('hideTimerBanner').classList.add('hidden');
    $('hideDangerMeter').classList.add('hidden');
    $('hideDangerVignette').classList.add('hidden');
    $('screenGame').classList.remove('in-vent', 'in-cctv');
    myRole = null;
    myInVent = null;
    autoFsTried = false;
    controls.setEnabled(false);
    showScreen('lobby');
    renderLobby();
  } else if (state.phase === 'intro') {
    showScreen('game');
    $('overlayMeeting').classList.add('hidden');
    $('overlayGameOver').classList.add('hidden');
    $('hideDangerVignette').classList.add('hidden');
    if (me) {
      myPos.x = me.x;
      myPos.z = me.z;
      controls.setAngles(me.yaw + Math.PI, 0);
    }
    engine.syncPlayers(state.players, myId, myRole === 'impostor' || isHideAndSeek(), true);
    engine.syncDeadBodies([]);
    controls.setEnabled(false);
  } else if (state.phase === 'playing') {
    $('overlayRoleReveal').classList.add('hidden');
    $('overlayMeeting').classList.add('hidden');
    $('overlayGameOver').classList.add('hidden');
    showScreen('game');

    if (prevPhase !== 'playing' && me) {
      myPos.x = me.x;
      myPos.z = me.z;
      controls.setAngles(me.yaw + Math.PI, 0);
    }

    setupGameHUD();
    engine.syncPlayers(state.players, myId, myRole === 'impostor' || isHideAndSeek(), me ? me.alive : true);
    engine.syncDeadBodies(state.deadBodies);
    engine.updateTaskBeacons(myTasks, myRole);
    updateControlsEnabled();
  } else if (state.phase === 'meeting_discuss' || state.phase === 'meeting_vote' || state.phase === 'voteResult') {
    closeCCTV();
    taskMiniGame.close();
    $('modalMinimap').classList.add('hidden');
    $('modalAdminMap').classList.add('hidden');
    $('modalSabotage').classList.add('hidden');
    $('ventNavBar').classList.add('hidden');
    $('ventPeekOverlay').classList.add('hidden');
    $('screenGame').classList.remove('in-vent', 'in-cctv');
    myInVent = null;
    controls.setEnabled(false);

    const enteringMeeting = prevPhase !== 'meeting_discuss' && prevPhase !== 'meeting_vote' && prevPhase !== 'voteResult';
    if (enteringMeeting) {
      sound.playMeeting();
      selectedVoteTarget = null;
      hasVoted = false;
      $('chatMessages').innerHTML = '';
      (state.chatLog || []).forEach(appendChatMessage);
    }
    if (state.phase === 'meeting_vote' && prevPhase !== 'meeting_vote') {
      sound.playClick();
      selectedVoteTarget = null;
      hasVoted = state.votedIds.includes(myId);
    }

    $('overlayMeeting').classList.remove('hidden');
    renderMeetingPanel();
  } else if (state.phase === 'gameover') {
    sound.resetJawsBGM();
    closeCCTV();
    taskMiniGame.close();
    $('modalMinimap').classList.add('hidden');
    $('modalAdminMap').classList.add('hidden');
    $('modalSabotage').classList.add('hidden');
    $('ventNavBar').classList.add('hidden');
    $('ventPeekOverlay').classList.add('hidden');
    $('hideTimerBanner').classList.add('hidden');
    $('hideDangerMeter').classList.add('hidden');
    $('hideDangerVignette').classList.add('hidden');
    $('screenGame').classList.remove('in-vent', 'in-cctv');
    myInVent = null;
    $('overlayMeeting').classList.add('hidden');
    controls.setEnabled(false);
    renderGameOver();
    $('overlayGameOver').classList.remove('hidden');
    if (prevPhase !== 'gameover' && state.gameOverInfo) {
      sound.playVictory(state.gameOverInfo.winner === myRole);
    }
  }
});

// ================= RENDER LOBBY =================
function renderLobby() {
  if (!roomState) return;
  const isHost = roomState.hostId === myId;
  const me = getMe();

  $('lobbyRoomCode').textContent = roomState.code;
  $('lobbyPlayerCount').textContent = `${roomState.players.length} / ${roomState.maxPlayers}`;

  const url = getInviteUrl(roomState.code);
  $('lobbyJoinUrlText').textContent = url;
  const qrSrc = `/api/qr?url=${encodeURIComponent(url)}`;
  if ($('lobbyQrImg').dataset.src !== qrSrc) {
    $('lobbyQrImg').src = qrSrc;
    $('lobbyQrImg').dataset.src = qrSrc;
  }

  $('hostAiControls').classList.toggle('hidden', !isHost);
  $('btnAddAI').disabled = roomState.players.length >= roomState.maxPlayers;
  $('btnRemoveAI').disabled = !roomState.players.some(p => p.isAI);
  $('btnStartGame').classList.toggle('hidden', !isHost);
  $('waitingHostMsg').classList.toggle('hidden', isHost);
  $('settingsLockBadge').textContent = isHost ? '방장 (편집 가능)' : '방장만 변경 가능';

  const listEl = $('lobbyPlayerList');
  listEl.innerHTML = '';
  for (let i = 0; i < roomState.maxPlayers; i++) {
    const p = roomState.players[i];
    const slot = document.createElement('div');
    if (!p) {
      slot.className = 'player-slot empty';
      slot.textContent = '빈 자리';
    } else {
      const cDef = MAP.COLORS.find(c => c.id === p.color) || MAP.COLORS[0];
      const hDef = MAP.HATS.find(h => h.id === p.hat) || MAP.HATS[0];
      slot.className = 'player-slot' + (p.id === myId ? ' me' : '');
      const roleTags = [];
      if (p.id === roomState.hostId) roleTags.push('👑 방장');
      if (p.isAI) roleTags.push('🤖 AI 봇');
      if (p.id === myId) roleTags.push('나');
      slot.innerHTML = `
        <div class="avatar-dot" style="background:${cDef.hex}">${hDef.id !== 'none' ? hDef.icon : ''}</div>
        <div class="player-meta">
          <span class="p-name">${escapeHtml(p.name)}</span>
          <span class="p-tag">${roleTags.join(' · ') || '참가자'}</span>
        </div>
      `;
    }
    listEl.appendChild(slot);
  }

  const takenColors = new Set(roomState.players.filter(p => p.id !== myId).map(p => p.color));
  const colorBox = $('colorPicker');
  colorBox.innerHTML = '';
  MAP.COLORS.forEach(c => {
    const btn = document.createElement('button');
    const isSel = me && me.color === c.id;
    const isTaken = takenColors.has(c.id);
    btn.className = 'color-swatch' + (isSel ? ' selected' : '') + (isTaken ? ' taken' : '');
    btn.style.background = c.hex;
    btn.title = c.name;
    btn.disabled = isTaken;
    btn.onclick = () => { sound.playClick(); socket.emit('update_style', { color: c.id }); };
    colorBox.appendChild(btn);
  });

  const hatBox = $('hatPicker');
  hatBox.innerHTML = '';
  MAP.HATS.forEach(h => {
    const btn = document.createElement('button');
    btn.className = 'hat-btn' + (me && me.hat === h.id ? ' selected' : '');
    btn.innerHTML = `<span class="hat-ico">${h.icon}</span><span>${h.name}</span>`;
    btn.onclick = () => { sound.playClick(); socket.emit('update_style', { hat: h.id }); };
    hatBox.appendChild(btn);
  });

  const s = roomState.settings;
  const hideMode = s.gameMode === 'hide_and_seek';
  $('setGameMode').value = hideMode ? 'hide_and_seek' : 'classic';
  $('setHideDuration').value = String(s.hideDuration || 180);
  $('setAiImpostor').checked = Boolean(s.allowAiImpostor);
  $('setVisualTasks').checked = s.visualTasks !== false;
  $('setImpostorCount').value = String(s.impostorCount);
  $('setKillCooldown').value = String(s.killCooldown);
  $('setMoveSpeed').value = String(s.moveSpeed);
  $('setTasksPerCrew').value = String(s.tasksPerCrew);

  $('rowHideDuration').classList.toggle('hidden', !hideMode);
  $('rowVisualTasks').classList.toggle('hidden', hideMode);
  $('rowImpostorCount').classList.toggle('hidden', hideMode);
  $('rowKillCooldown').classList.toggle('hidden', hideMode);

  const note = $('lobbyModeNote');
  if (note) {
    note.innerHTML = hideMode
      ? '🏃 <strong>숨바꼭질 모드</strong>: 회의·사보타지 없음! 술래는 10초 뒤 출발(킬 쿨 3초), 생존자는 벤트 1회(8초) 숨기 &amp; 미션 완료 시 남은 시간 -10초! 마지막 45초엔 <strong>파이널 하이드</strong> 발동!'
      : '💬 회의/투표는 <strong>시간제한 없이</strong> 방장이 <strong>진행</strong>을 누르고 전원 투표하면 종료됩니다.';
  }

  ['setGameMode', 'setHideDuration', 'setAiImpostor', 'setVisualTasks', 'setImpostorCount', 'setKillCooldown', 'setMoveSpeed', 'setTasksPerCrew'].forEach(id => {
    $(id).disabled = !isHost;
  });
}

// ================= GAME HUD =================
function setupGameHUD() {
  const me = getMe();
  const isImp = myRole === 'impostor';
  const hideMode = isHideAndSeek();

  const pill = $('hudRolePill');
  if (hideMode) {
    pill.textContent = isImp ? '🔪 술래 (추격자)' : '🏃 생존자';
  } else {
    pill.textContent = isImp ? '🔪 임포스터' : '🛠️ 시민 (크루원)';
  }
  pill.className = 'role-pill ' + (isImp ? 'impostor' : 'crewmate');

  $('btnKill').classList.toggle('hidden', !isImp || !me?.alive);
  $('btnVent').classList.toggle('hidden', hideMode ? (isImp || !me?.alive) : (!isImp || !me?.alive));
  $('btnSabotage').classList.toggle('hidden', !isImp || hideMode);
  $('btnReport').classList.toggle('hidden', !me?.alive || hideMode);

  // Ghost banner reveals Impostor identities (and Ghost Impostors can still sabotage & lock doors on minimap!)
  const gb = $('ghostBanner');
  if (me && !me.alive) {
    if (isImp) {
      gb.innerHTML = '👻 유령 임포스터 · 우측 상단 미니맵에서 사보타지 & 문 잠그기 가능!';
    } else {
      const imps = (roomState.players || []).filter(p => p.role === 'impostor').map(p => p.name);
      gb.innerHTML = `👻 유령 상태 · 남은 미션 가능` + (imps.length ? ` · <strong style="color:#fca5a5">임포스터: ${escapeHtml(imps.join(', '))}</strong>` : '');
    }
    gb.classList.remove('hidden');
  } else {
    gb.classList.add('hidden');
  }

  updateTaskBarHUD(roomState.taskProgress);
  renderTaskListHUD();
  $('hudTaskList').classList.toggle('hidden', taskListCollapsed);
}

// Segmented Mission Gauge: 1 segment per Crewmate (excluding Impostors), fills when 1 crewmate finishes ALL their tasks!
function updateTaskBarHUD(prog) {
  if (!prog) return;
  const total = Math.max(1, prog.crewTotal || 0);
  const done = prog.crewCompleted || 0;
  $('hudTaskPct').textContent = `${done} / ${prog.crewTotal || 0}명 완료`;

  const container = $('hudTaskSegments');
  container.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const seg = document.createElement('div');
    seg.className = 'task-seg' + (i < done ? ' filled' : '');
    container.appendChild(seg);
  }
}

function renderTaskListHUD() {
  const ul = $('hudTaskList');
  ul.innerHTML = '';
  if (myRole === 'impostor') {
    const li = document.createElement('li');
    li.textContent = '임포스터: 시민을 처치하거나 사보타지를 발동하세요!';
    ul.appendChild(li);
    return;
  }
  if (roomState?.sabotage?.type === 'comms') {
    const li = document.createElement('li');
    li.style.color = '#fca5a5';
    li.textContent = '📡 통신 장애! 통신실에서 주파수를 복구하세요.';
    ul.appendChild(li);
    return;
  }
  myTasks.forEach(t => {
    const def = MAP.TASKS.find(d => d.id === t.id);
    if (!def) return;
    const li = document.createElement('li');
    li.className = t.completed ? 'done' : '';
    li.textContent = (t.completed ? '✅ ' : '❗ ') + def.title;
    ul.appendChild(li);
  });
}

// ================= MEETING & VOTING (NO TIMER + HOST '진행') =================
function renderMeetingPanel() {
  if (!roomState || !roomState.meetingInfo) return;
  const info = roomState.meetingInfo;
  const me = getMe();
  const isHost = roomState.hostId === myId;
  const isDiscuss = roomState.phase === 'meeting_discuss';
  const isVote = roomState.phase === 'meeting_vote';
  const isResult = roomState.phase === 'voteResult';
  const isGhost = me && !me.alive;

  $('meetingTitle').textContent = info.reason === 'report' ? '💀 시체 발견 신고!' : '🚨 긴급 회의 소집!';
  $('meetingSub').textContent = info.reason === 'report'
    ? `${info.callerName}님이 ${info.victimName}님의 시체를 신고했습니다!`
    : `${info.callerName}님이 긴급 회의를 소집했습니다!`;

  const aliveCount = roomState.players.filter(p => p.alive).length;
  const votedCount = (roomState.votedIds || []).length;

  const stagePill = $('meetingStagePill');
  if (isDiscuss) stagePill.textContent = '💬 토론 중 (시간제한 없음)';
  else if (isVote) stagePill.textContent = `🗳️ 투표 중 (${votedCount}/${aliveCount}명 완료)`;
  else stagePill.textContent = '📊 투표 결과 발표';

  // Host '진행 (투표 시작)' bar (Host can click even if dead!)
  const discussBar = $('meetingDiscussBar');
  discussBar.classList.toggle('hidden', !isDiscuss);
  if (isDiscuss) {
    $('btnHostStartVote').classList.toggle('hidden', !isHost);
    $('discussHintText').textContent = isHost
      ? '💬 토론이 끝나면 [진행 (투표 시작)] 버튼을 눌러 투표를 시작하세요!'
      : '💬 자유롭게 토론하세요! 방장이 [진행]을 누르면 투표가 시작됩니다.';
  }

  // Disable chat for dead players during meetings!
  const chatInput = $('chatInput');
  const chatBtn = $('btnChatSend');
  if (isGhost) {
    chatInput.disabled = true;
    chatBtn.disabled = true;
    chatInput.placeholder = '💀 사망한 플레이어는 회의 중 채팅할 수 없습니다';
  } else {
    chatInput.disabled = false;
    chatBtn.disabled = false;
    chatInput.placeholder = '메시지 입력...';
  }

  // Render player cards (clearly showing Alive vs Dead, plus Impostor tag for Ghosts!)
  const list = $('voteList');
  list.innerHTML = '';
  const votedSet = new Set(roomState.votedIds || []);

  roomState.players.forEach(p => {
    const cDef = MAP.COLORS.find(c => c.id === p.color) || MAP.COLORS[0];
    const hDef = MAP.HATS.find(h => h.id === p.hat) || MAP.HATS[0];
    const card = document.createElement('div');
    const isSel = selectedVoteTarget === p.id && !hasVoted && isVote;
    card.className = 'vote-card' + (!p.alive ? ' dead' : '') + (isSel ? ' selected' : '');

    let dotsHtml = '';
    if (isResult && roomState.voteResult?.tally?.[p.id]) {
      dotsHtml = roomState.voteResult.tally[p.id].map(v => {
        const vc = MAP.COLORS.find(c => c.id === v.color) || MAP.COLORS[0];
        return `<span class="vote-dot" style="background:${vc.hex}" title="${escapeHtml(v.name)}"></span>`;
      }).join('');
    }

    const showImpBadge = (isGhost || myRole === 'impostor') && p.role === 'impostor';

    card.innerHTML = `
      <div class="vote-card-top">
        <div class="avatar-dot" style="background:${cDef.hex};width:28px;height:28px;font-size:13px">${hDef.id !== 'none' ? hDef.icon : ''}</div>
        <div class="vote-card-name">${escapeHtml(p.name)}</div>
        ${showImpBadge ? '<span class="status-chip imp">🔪 임포스터</span>' : ''}
        <span class="status-chip ${p.alive ? 'alive' : 'dead'}">${p.alive ? '생존' : '💀 사망'}</span>
        ${votedSet.has(p.id) ? '<span class="voted-badge">투표됨</span>' : ''}
      </div>
      ${isSel ? `<div class="vote-confirm-row"><button class="btn small danger full">✔ 투표 확정</button></div>` : ''}
      ${isResult ? `<div class="vote-dots">${dotsHtml}</div>` : ''}
    `;

    if (p.alive && me?.alive && !hasVoted && isVote) {
      card.onclick = () => {
        sound.playClick();
        if (selectedVoteTarget === p.id) {
          hasVoted = true;
          socket.emit('cast_vote', { targetId: p.id });
          $('voteStatusMsg').textContent = `${p.name}님에게 투표했습니다! 모든 생존자가 투표하면 종료됩니다.`;
          renderMeetingPanel();
        } else {
          selectedVoteTarget = p.id;
          renderMeetingPanel();
        }
      };
    }

    list.appendChild(card);
  });

  $('btnSkipVote').disabled = !me?.alive || hasVoted || !isVote;
  if (!me?.alive) {
    $('voteStatusMsg').textContent = '💀 사망한 플레이어는 투표와 채팅에 참여할 수 없습니다.';
  } else if (isDiscuss) {
    $('voteStatusMsg').textContent = '토론 단계입니다. 방장이 [진행]을 누르면 투표할 수 있습니다.';
  } else if (isVote && !hasVoted) {
    $('voteStatusMsg').textContent = '의심되는 플레이어를 눌러 투표하세요! (전원 투표 시 자동 종료)';
  }

  const resBanner = $('voteResultBanner');
  if (isResult && roomState.voteResult) {
    const skipVotes = roomState.voteResult.tally?.skip?.length || 0;
    resBanner.textContent = `${roomState.voteResult.message} (스킵 ${skipVotes}표)`;
    resBanner.classList.remove('hidden');
  } else {
    resBanner.classList.add('hidden');
  }
}

function appendChatMessage(entry) {
  const box = $('chatMessages');
  const cDef = MAP.COLORS.find(c => c.id === entry.color) || MAP.COLORS[0];
  const div = document.createElement('div');
  div.className = 'chat-msg';
  div.innerHTML = `<strong style="color:${cDef.hex}">${escapeHtml(entry.senderName)}:</strong> ${escapeHtml(entry.text)}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

// ================= GAME OVER =================
function renderGameOver() {
  const info = roomState?.gameOverInfo;
  if (!info) return;
  const hideMode = isHideAndSeek();
  const title = $('gameOverTitle');
  title.textContent = hideMode
    ? (info.winner === 'crewmate' ? '🎉 생존자 승리!' : '🔪 술래 승리!')
    : (info.winner === 'crewmate' ? '🎉 시민 승리!' : '😈 임포스터 승리!');
  title.className = info.winner === 'crewmate' ? 'crew' : 'imp';
  $('gameOverReason').textContent = info.reason;
  $('hideDangerVignette').classList.add('hidden');

  const row = $('gameOverImpostors');
  row.innerHTML = '';
  info.impostors.forEach(imp => {
    const cDef = MAP.COLORS.find(c => c.id === imp.color) || MAP.COLORS[0];
    const chip = document.createElement('div');
    chip.className = 'imp-chip';
    chip.innerHTML = `<span class="avatar-dot" style="background:${cDef.hex};width:24px;height:24px"></span><span>${escapeHtml(imp.name)}</span>`;
    row.appendChild(chip);
  });

  const isHost = roomState.hostId === myId;
  $('btnReturnLobby').classList.toggle('hidden', !isHost);
  $('waitingReturnMsg').classList.toggle('hidden', isHost);
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// ================= MAIN 60FPS GAME LOOP =================
let lastFrameTime = performance.now();

function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (!roomState) return;
  if (roomState.phase !== 'playing' && roomState.phase !== 'intro') return;

  const me = getMe();
  const srvNow = serverNow();
  const hideMode = isHideAndSeek();
  const hideState = roomState.hideState || null;
  const seekerFrozen = hideMode && myRole === 'impostor' && hideState && srvNow < hideState.releaseAt;

  // 1. Apply local movement (BOTH living players AND ghosts collide with walls, passing only through other players!)
  if (roomState.phase === 'playing' && isInActive3D() && !myInVent && me && !seekerFrozen) {
    const { moveX, moveZ, moving } = controls.getMovementInput();
    myPos.moving = moving;
    myPos.yaw = controls.yaw;
    myPos.pitch = controls.pitch;

    if (moving) {
      let speedMult = roomState.settings?.moveSpeed || 1.0;
      if (hideMode && myRole === 'impostor') {
        speedMult *= (hideState?.finalHide ? 1.28 : 1.12);
      }
      const speed = 5.0 * speedMult;
      const nx = myPos.x + moveX * speed * dt;
      const nz = myPos.z + moveZ * speed * dt;
      // BOTH living players AND ghosts collide with walls, locked doors & ALL furniture (pass through other players only!)
      const res = MAP.resolveCollision(nx, nz, MAP.PLAYER_RADIUS, roomState.lockedDoors, myPos.x, myPos.z);
      myPos.x = res.x;
      myPos.z = res.z;
      if (me.alive) sound.playFootstep();
    }

    if (now - lastMoveSend >= 48) {
      lastMoveSend = now;
      socket.emit('player_move', {
        x: myPos.x,
        z: myPos.z,
        yaw: myPos.yaw + Math.PI,
        pitch: myPos.pitch
      });
    }
  } else {
    myPos.moving = false;
    myPos.yaw = controls.yaw;
    // When peeking inside a vent, keep pitch clamped to peeking out through the floor grate!
    if (myInVent) {
      controls.pitch = Math.max(-0.08, Math.min(0.45, controls.pitch));
    }
    myPos.pitch = controls.pitch;
  }

  // 2. Render 3D scene (with animated sliding blast doors & Hide & Seek lighting!)
  engine.renderFrame({
    me: { ...myPos, alive: me ? me.alive : true, inVent: Boolean(myInVent), color: me?.color },
    sabotage: roomState.sabotage,
    lockedDoors: roomState.lockedDoors,
    role: myRole,
    dt,
    nowMs: srvNow,
    hideMode,
    hideFinalHide: Boolean(hideState?.finalHide)
  });

  // 3. Update live HUD, Interactive Top-Right MiniMap & Action Buttons
  if (roomState.phase === 'playing') {
    const radarTargets = (hideMode && hideState?.finalHide && myRole === 'impostor')
      ? roomState.players.filter(p => p.alive && !p.inVent && p.role !== 'impostor').map(p => ({ x: p.x, z: p.z }))
      : null;

    const mapPayload = {
      me: { ...myPos, color: me?.color },
      myTasks,
      sabotage: roomState.sabotage,
      sabotageCooldownEnd: roomState.sabotageCooldownEnd || 0,
      lockedDoors: roomState.lockedDoors || {},
      doorCooldowns: roomState.doorCooldowns || {},
      role: myRole,
      nowMs: srvNow,
      hideMode,
      hideFinalHide: Boolean(hideState?.finalHide),
      radarTargets
    };
    hudMiniMap.render(mapPayload);
    if (!$('modalMinimap').classList.contains('hidden')) {
      expandedMiniMap.render(mapPayload);
    }
    if (!$('modalAdminMap').classList.contains('hidden')) {
      adminMapRenderer.render({ ...mapPayload, adminCounts: latestAdminCounts });
    }

    // Context USE button
    const ctx = findContextTarget();
    $('btnUse').classList.toggle('disabled', !ctx);
    $('btnUseLabel').textContent = ctx ? ctx.label : '사용';

    // Manual REPORT button (Classic mode only)
    const body = findReportableBody();
    $('btnReport').classList.toggle('disabled', !body);

    // KILL, VENT & SABOTAGE buttons
    if (myRole === 'impostor') {
      if (!hideMode) {
        const sabCdLeft = Math.max(0, Math.ceil(((roomState.sabotageCooldownEnd || 0) - srvNow) / 1000));
        const doorLockLeft = Math.max(0, Math.ceil((getMaxDoorLockEnd() - srvNow) / 1000));
        const sabBlocked = Boolean(roomState.sabotage) || sabCdLeft > 0 || doorLockLeft > 0;
        $('btnSabotage').classList.toggle('disabled', sabBlocked);
        const sabLbl = $('btnSabotageLabel');
        if (sabLbl) {
          if (doorLockLeft > 0) sabLbl.textContent = `🔒${doorLockLeft}초`;
          else if (sabCdLeft > 0) sabLbl.textContent = `${sabCdLeft}초`;
          else sabLbl.textContent = '사보타지';
        }
      }

      if (me?.alive) {
        const cdLeft = Math.max(0, Math.ceil((myKillCooldownEnd - srvNow) / 1000));
        const target = findKillableTarget();
        $('btnKill').classList.toggle('disabled', seekerFrozen || cdLeft > 0 || !target);
        $('btnKillLabel').textContent = seekerFrozen ? '대기' : (cdLeft > 0 ? `${cdLeft}초` : '킬');

        if (!hideMode) {
          const nearVent = findNearestVent();
          $('btnVent').classList.toggle('disabled', !myInVent && !nearVent);
          $('btnVentLabel').textContent = '벤트';
        }
      }
    } else if (hideMode && me?.alive) {
      // Hide & Seek Survivor limited Vent Hiding (3 uses, 8s max)!
      const nearVent = findNearestVent();
      $('btnVent').classList.toggle('disabled', !myInVent && (!nearVent || myVentUsesLeft <= 0));
      $('btnVentLabel').textContent = `숨기(${myVentUsesLeft})`;
      if (myInVent && myVentExitAt > 0) {
        const leftVent = Math.max(0, Math.ceil((myVentExitAt - srvNow) / 1000));
        $('ventCurrentLabel').textContent = `벤트 숨기 중 · ${leftVent}초 후 자동 퇴장`;
      }
    }

    // Hide & Seek Live Timer + Seeker Proximity Heartbeat Danger Radar!
    const hideBanner = $('hideTimerBanner');
    const dangerMeter = $('hideDangerMeter');
    const dangerVig = $('hideDangerVignette');
    if (hideMode && hideState && hideState.endTime > 0) {
      const aliveSurvivors = roomState.players.filter(p => p.alive && p.role !== 'impostor').length;
      if (srvNow < hideState.releaseAt) {
        const cd = Math.max(1, Math.ceil((hideState.releaseAt - srvNow) / 1000));
        hideBanner.textContent = myRole === 'impostor'
          ? `⏳ 술래 출발까지 ${cd}초 대기 중...`
          : `🏃 숨는 시간! ${cd}초 안에 술래에게서 멀어지세요!`;
        hideBanner.className = 'hide-timer-banner countdown';
      } else {
        const leftSec = Math.max(0, Math.ceil((hideState.endTime - srvNow) / 1000));
        const mm = Math.floor(leftSec / 60);
        const ss = String(leftSec % 60).padStart(2, '0');
        hideBanner.textContent = hideState.finalHide
          ? `🔥 파이널 하이드 ${mm}:${ss} · 생존 ${aliveSurvivors}명`
          : `⏱️ 남은 시간 ${mm}:${ss} · 생존 ${aliveSurvivors}명`;
        hideBanner.className = 'hide-timer-banner' + (hideState.finalHide ? ' final-hide' : '');
      }

      // Jaws-style Rising Chase BGM + Red Proximity Danger Vignette for living Survivors!
      if (myRole === 'crewmate' && me?.alive && srvNow >= hideState.releaseAt) {
        const seeker = roomState.players.find(p => p.alive && p.role === 'impostor');
        const distSeeker = seeker ? Math.hypot(seeker.x - myPos.x, seeker.z - myPos.z) : 999;
        if (distSeeker < 16.5) {
          const intensity = Math.max(0, Math.min(1, 1 - (distSeeker - 2.5) / 14.0));
          const pulse = 0.55 + 0.45 * Math.sin(now * (0.008 + intensity * 0.018));
          dangerVig.style.opacity = String((0.15 + intensity * 0.72) * pulse);
          dangerVig.classList.remove('hidden');
          dangerMeter.textContent = distSeeker < 6.5 ? '🦈 술래 코앞!! 도망치세요!!' : '🦈 술래가 가까워지고 있습니다!';
          dangerMeter.classList.remove('hidden');

          // Play accelerating Jaws-style rising tension BGM ("두-둠... 두-둠... 두둠두둠!!")
          sound.tickJawsBGM(intensity, now);
        } else {
          sound.resetJawsBGM();
          dangerVig.classList.add('hidden');
          dangerMeter.classList.add('hidden');
        }
      } else {
        sound.resetJawsBGM();
        dangerVig.classList.add('hidden');
        dangerMeter.classList.add('hidden');
      }
    } else {
      sound.resetJawsBGM();
      hideBanner.classList.add('hidden');
      dangerMeter.classList.add('hidden');
      dangerVig.classList.add('hidden');
    }

    // Sabotage alert banner
    const sabBanner = $('sabotageBanner');
    if (roomState.sabotage && MAP.SABOTAGES[roomState.sabotage.type]) {
      const sab = roomState.sabotage;
      const sDef = MAP.SABOTAGES[sab.type];
      let text = `🚨 ${sDef.desc}`;
      if (sab.endTime) {
        const left = Math.max(0, Math.ceil((sab.endTime - serverNow()) / 1000));
        if (sab.type === 'o2') {
          const fixedCount = (sab.fixedPanels || []).length;
          text = `🫧 산소 고갈 ${left}초! (${fixedCount}/2 복구) 산소실·관리실 2곳 수리`;
        } else if (sab.type === 'reactor') {
          const h = sab.reactorHolds || {};
          const holdCount = (h.reactor_top > 0 ? 1 : 0) + (h.reactor_bot > 0 ? 1 : 0);
          text = `☢️ 원자로 융해 ${left}초! (${holdCount}/2 스캔) 상·하단 동시 스캔`;
        }
        if (now - lastSabotageAlarm > 2200) {
          lastSabotageAlarm = now;
          sound.playSabotageAlarm();
        }
      }
      sabBanner.textContent = text;
      sabBanner.classList.remove('hidden');
    } else {
      sabBanner.classList.add('hidden');
    }
  }
}

requestAnimationFrame(gameLoop);
