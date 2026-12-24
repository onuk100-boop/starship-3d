const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'users.json');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

class UserStore {
  constructor() {
    this.users = {};
    this.sessions = {};
    this.pool = null;
    this.storageMode = 'file'; // 'postgres' | 'file'
    this.saveQueue = Promise.resolve();
  }

  /**
   * Initializes storage:
   * - If DATABASE_URL is configured (Neon / Supabase / Render Postgres), loads & persists permanently in PostgreSQL!
   * - Otherwise falls back to local data/users.json.
   */
  async init() {
    // Sanitize pasted DATABASE_URL (strips accidental quotes or leading "psql ")
    let dbUrl = (process.env.DATABASE_URL || '').trim();
    if (dbUrl.startsWith('psql ')) dbUrl = dbUrl.slice(5).trim();
    dbUrl = dbUrl.replace(/^['"]|['"]$/g, '').trim();

    if (dbUrl) {
      try {
        const { Pool } = require('pg');
        this.pool = new Pool({
          connectionString: dbUrl,
          max: 3,
          idleTimeoutMillis: 20000,
          connectionTimeoutMillis: 6000,
          keepAlive: true,
          ssl: dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false }
        });
        // CRITICAL: Prevent idle DB disconnects on Neon/Render Free Tier from crashing Node.js!
        this.pool.on('error', (err) => {
          console.error('[UserStore] Idle PostgreSQL client error (recovered):', err.message);
        });

        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS starship_store (
            key TEXT PRIMARY KEY,
            data JSONB NOT NULL,
            updated_at BIGINT NOT NULL
          )
        `);
        const res = await this.pool.query(`SELECT data FROM starship_store WHERE key = 'auth_state'`);
        if (res.rows.length > 0 && res.rows[0].data) {
          this.users = res.rows[0].data.users || {};
          this.sessions = res.rows[0].data.sessions || {};
        }
        this.storageMode = 'postgres';
        console.log('[UserStore] Connected to PostgreSQL (permanent cloud storage active!)');
      } catch (err) {
        console.error('[UserStore] PostgreSQL connection failed, falling back to local JSON:', err.message);
        if (this.pool) {
          this.pool.end().catch(() => {});
        }
        this.pool = null;
        this.storageMode = 'file';
        this.loadFromFile();
      }
    } else {
      this.storageMode = 'file';
      this.loadFromFile();
    }

    this.ensureAdmin();
    await this.flushSave();
  }

  loadFromFile() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        this.users = raw.users || {};
        this.sessions = raw.sessions || {};
      }
    } catch (err) {
      console.error('[UserStore] Failed to load users.json:', err.message);
      this.users = {};
      this.sessions = {};
    }
  }

  save() {
    const snapshot = JSON.stringify({ users: this.users, sessions: this.sessions });
    if (this.pool) {
      this.saveQueue = this.saveQueue.then(async () => {
        try {
          await this.pool.query(
            `INSERT INTO starship_store (key, data, updated_at)
             VALUES ('auth_state', $1::jsonb, $2)
             ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
            [snapshot, Date.now()]
          );
        } catch (err) {
          console.error('[UserStore] Failed to save to PostgreSQL:', err.message);
        }
      });
    } else {
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const tmp = DATA_FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify({ users: this.users, sessions: this.sessions }, null, 2), 'utf8');
        fs.renameSync(tmp, DATA_FILE);
      } catch (err) {
        console.error('[UserStore] Failed to save users.json:', err.message);
      }
    }
  }

  async flushSave() {
    this.save();
    await this.saveQueue;
  }

  ensureAdmin() {
    if (!this.users.admin) {
      this.users.admin = {
        username: 'admin',
        nickname: '관리자',
        role: 'admin',
        status: 'approved',
        passwordHash: null, // Empty initially -> set on first admin login!
        createdAt: Date.now()
      };
    }
  }

  sanitizeUser(u) {
    if (!u) return null;
    return {
      username: u.username,
      nickname: u.nickname,
      role: u.role,
      status: u.status,
      hasPassword: Boolean(u.passwordHash),
      createdAt: u.createdAt
    };
  }

  createSession(username) {
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions[token] = { username, createdAt: Date.now() };
    this.save();
    return token;
  }

  getUserByToken(token) {
    if (!token) return null;
    const sess = this.sessions[token];
    if (!sess) return null;
    const user = this.users[sess.username];
    if (!user || user.status !== 'approved' || !user.passwordHash) {
      delete this.sessions[token];
      this.save();
      return null;
    }
    return user;
  }

  logout(token) {
    if (token && this.sessions[token]) {
      delete this.sessions[token];
      this.save();
    }
  }

  invalidateUserSessions(username) {
    for (const [tok, sess] of Object.entries(this.sessions)) {
      if (sess.username === username) delete this.sessions[tok];
    }
  }

  register({ username, nickname, password }) {
    const cleanId = String(username || '').trim().toLowerCase();
    const cleanNick = String(nickname || '').trim().slice(0, 12);
    const cleanPw = String(password || '');

    if (!/^[a-z0-9_]{3,16}$/.test(cleanId)) {
      return { ok: false, error: '아이디는 영문 소문자, 숫자, 밑줄(_) 3~16자로 입력해 주세요.' };
    }
    if (cleanId === 'admin' || this.users[cleanId]) {
      return { ok: false, error: '이미 사용 중인 아이디입니다.' };
    }
    if (cleanNick.length < 1) {
      return { ok: false, error: '닉네임을 입력해 주세요.' };
    }
    if (cleanPw.length < 4) {
      return { ok: false, error: '비밀번호는 4자 이상으로 입력해 주세요.' };
    }

    this.users[cleanId] = {
      username: cleanId,
      nickname: cleanNick,
      role: 'member',
      status: 'pending',
      passwordHash: hashPassword(cleanPw),
      createdAt: Date.now()
    };
    this.save();

    return {
      ok: true,
      message: '가입 신청이 완료되었습니다! 관리자(admin)의 승인 후 로그인할 수 있습니다.'
    };
  }

  login({ username, password }) {
    const cleanId = String(username || '').trim().toLowerCase();
    const cleanPw = String(password || '');

    const user = this.users[cleanId];
    if (!user) {
      return { ok: false, error: '존재하지 않는 아이디입니다.' };
    }

    if (!user.passwordHash) {
      return {
        ok: true,
        requirePasswordSetup: true,
        username: user.username,
        isAdmin: user.role === 'admin'
      };
    }

    if (!verifyPassword(cleanPw, user.passwordHash)) {
      return { ok: false, error: '비밀번호가 일치하지 않습니다.' };
    }

    if (user.status === 'pending') {
      return { ok: false, error: '⏳ 가입 승인 대기 중입니다. 관리자(admin) 승인 후 로그인해 주세요.' };
    }
    if (user.status !== 'approved') {
      return { ok: false, error: '사용이 중지된 계정입니다. 관리자에게 문의하세요.' };
    }

    const token = this.createSession(user.username);
    return {
      ok: true,
      token,
      user: this.sanitizeUser(user)
    };
  }

  setupInitialPassword({ username, newPassword }) {
    const cleanId = String(username || '').trim().toLowerCase();
    const cleanPw = String(newPassword || '');
    const user = this.users[cleanId];
    if (!user) return { ok: false, error: '존재하지 않는 계정입니다.' };
    if (user.passwordHash) {
      return { ok: false, error: '이미 비밀번호가 설정되어 있습니다. 일반 로그인을 이용해 주세요.' };
    }
    if (cleanPw.length < 4) {
      return { ok: false, error: '비밀번호는 4자 이상으로 설정해 주세요.' };
    }

    user.passwordHash = hashPassword(cleanPw);
    this.save();

    if (user.status !== 'approved') {
      return { ok: false, error: '비밀번호는 설정되었으나 아직 관리자 승인 대기 중입니다.' };
    }

    const token = this.createSession(user.username);
    return {
      ok: true,
      token,
      user: this.sanitizeUser(user)
    };
  }

  changePassword(token, { currentPassword, newPassword }) {
    const user = this.getUserByToken(token);
    if (!user) return { ok: false, error: '로그인이 필요합니다.' };

    const curPw = String(currentPassword || '');
    const newPw = String(newPassword || '');

    if (!verifyPassword(curPw, user.passwordHash)) {
      return { ok: false, error: '현재 비밀번호가 일치하지 않습니다.' };
    }
    if (newPw.length < 4) {
      return { ok: false, error: '새 비밀번호는 4자 이상으로 입력해 주세요.' };
    }

    user.passwordHash = hashPassword(newPw);
    this.save();
    return { ok: true, message: '비밀번호가 성공적으로 변경되었습니다!' };
  }

  updateNickname(token, nickname) {
    const user = this.getUserByToken(token);
    if (!user) return { ok: false, error: '로그인이 필요합니다.' };
    const cleanNick = String(nickname || '').trim().slice(0, 12);
    if (!cleanNick) return { ok: false, error: '닉네임을 입력해 주세요.' };
    user.nickname = cleanNick;
    this.save();
    return { ok: true, user: this.sanitizeUser(user) };
  }

  requireAdmin(token) {
    const user = this.getUserByToken(token);
    if (!user || user.role !== 'admin') return null;
    return user;
  }

  listUsersForAdmin(token) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    const list = Object.values(this.users)
      .map(u => this.sanitizeUser(u))
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        if (a.role === 'admin') return -1;
        if (b.role === 'admin') return 1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    const pendingCount = list.filter(u => u.status === 'pending').length;
    return { ok: true, users: list, pendingCount, storageMode: this.storageMode };
  }

  approveUser(token, targetUsername) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    const u = this.users[String(targetUsername || '').toLowerCase()];
    if (!u) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    u.status = 'approved';
    this.save();
    return { ok: true };
  }

  deleteUser(token, targetUsername) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    const key = String(targetUsername || '').toLowerCase();
    if (key === 'admin') return { ok: false, error: '관리자 계정은 삭제할 수 없습니다.' };
    if (!this.users[key]) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    delete this.users[key];
    this.invalidateUserSessions(key);
    this.save();
    return { ok: true };
  }

  resetUserPassword(token, targetUsername) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    const key = String(targetUsername || '').toLowerCase();
    if (key === 'admin') return { ok: false, error: '관리자 비밀번호는 내 암호 변경에서 수정하세요.' };
    const u = this.users[key];
    if (!u) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    u.passwordHash = null;
    this.invalidateUserSessions(key);
    this.save();
    return { ok: true };
  }

  exportBackup(token) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    return { ok: true, data: { users: this.users } };
  }

  importBackup(token, data) {
    if (!this.requireAdmin(token)) return { ok: false, error: '관리자 권한이 필요합니다.' };
    if (!data || typeof data.users !== 'object') {
      return { ok: false, error: '올바른 백업 파일 형식이 아닙니다.' };
    }
    const currentAdmin = this.users.admin;
    this.users = { ...data.users };
    if (!this.users.admin && currentAdmin) {
      this.users.admin = currentAdmin;
    }
    this.ensureAdmin();
    this.save();
    return { ok: true };
  }
}

module.exports = UserStore;
