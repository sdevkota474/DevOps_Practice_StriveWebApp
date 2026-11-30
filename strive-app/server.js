const path = require('path');
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

const app = express();
const port = process.env.PORT || 3000;
const jwt_secret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && !jwt_secret) {
    console.error('JWT_SECRET must be set in production');
    process.exit(1);
}
const effective_jwt_secret = jwt_secret || 'local-development-only-change-before-deployment';
const google_client_id = process.env.GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID_HERE';
const google_client = new OAuth2Client(google_client_id);

// Frontend lives at F:\Programming\Strive\public while backend lives in F:\Programming\Strive\strive-app
const public_dir = path.join(__dirname, '..', 'public');
const db_path = path.resolve(process.env.DB_PATH || path.join(__dirname, 'strive.db'));
require('fs').mkdirSync(path.dirname(db_path), { recursive: true });

const default_tasks = [
    { id: 101, title: 'Morning Japa & Reading', points: 25 },
    { id: 102, title: 'Yoga & Pranayama (30 mins)', points: 25 },
    { id: 103, title: 'Sattvic Meals & Hydration', points: 20 },
    { id: 104, title: 'Evening Reflection & Gratitude', points: 20 }
];

const default_challenge = {
    title: '30-day discipline challenge',
    start_date: '2026-11-01',
    end_date: '2026-11-30',
    open_ended: false
};

const default_notifications = {
    ekadashi: true,
    parana: true,
    moon: true,
    daily_nudge: true
};

app.use(express.json());
app.use(express.static(public_dir));

const db = new sqlite3.Database(db_path, (err) => {
    if (err) {
        console.error('failed to connect to sqlite database:', err.message);
        process.exit(1);
    }
    console.log('connected to sqlite database at:', db_path);
});

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS user_states (
            user_id INTEGER PRIMARY KEY,
            challenge_json TEXT NOT NULL,
            notifications_json TEXT NOT NULL,
            tasks_json TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS daily_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            log_date TEXT NOT NULL,
            completed_task_ids_json TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (user_id, log_date),
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )
    `);
});

// Health/readiness endpoint used by Docker and Compose.
app.get('/api/health', (req, res) => {
    db.get('SELECT 1 AS ok', (err) => {
        if (err) {
            return res.status(503).json({ status: 'unhealthy' });
        }
        return res.status(200).json({ status: 'ok' });
    });
});

function db_get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function db_all(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function db_run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve({ last_id: this.lastID, changes: this.changes });
        });
    });
}

function create_token(user_id, email) {
    return jwt.sign({ user_id, email }, effective_jwt_secret, { expiresIn: '7d' });
}

function require_auth(req, res, next) {
    const auth_header = req.headers.authorization || '';
    const token = auth_header.startsWith('Bearer ') ? auth_header.slice(7).trim() : null;

    if (!token) {
        return res.status(401).json({ error: 'authentication required' });
    }

    try {
        const decoded = jwt.verify(token, effective_jwt_secret);
        req.user_id = decoded.user_id;
        req.user_email = decoded.email;
        return next();
    } catch {
        return res.status(401).json({ error: 'invalid or expired token' });
    }
}

async function ensure_user_state(user_id) {
    const existing = await db_get('SELECT * FROM user_states WHERE user_id = ?', [user_id]);
    if (existing) return existing;

    await db_run(
        `INSERT INTO user_states (user_id, challenge_json, notifications_json, tasks_json)
         VALUES (?, ?, ?, ?)`,
        [
            user_id,
            JSON.stringify(default_challenge),
            JSON.stringify(default_notifications),
            JSON.stringify(default_tasks)
        ]
    );

    return db_get('SELECT * FROM user_states WHERE user_id = ?', [user_id]);
}

// ==================== AUTH ROUTES ====================
app.post('/api/auth/register', async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        if (!email || !email.includes('@')) {
            return res.status(400).json({ error: 'please enter a valid email address' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'password must be at least 6 characters' });
        }

        const existing = await db_get('SELECT id FROM users WHERE email = ?', [email]);
        if (existing) {
            return res.status(409).json({ error: 'an account with this email already exists' });
        }

        const display_name = name || email.split('@')[0];
        const password_hash = await bcrypt.hash(password, 10);
        const created = await db_run(
            'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
            [display_name, email, password_hash]
        );

        await ensure_user_state(created.last_id);
        const token = create_token(created.last_id, email);

        return res.status(201).json({
            token,
            user: { id: created.last_id, name: display_name, email }
        });
    } catch (err) {
        console.error('register error:', err);
        return res.status(500).json({ error: 'failed to create account' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        if (!email || !password) {
            return res.status(400).json({ error: 'email and password are required' });
        }

        const user = await db_get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) {
            return res.status(401).json({ error: 'invalid email or password' });
        }

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ error: 'invalid email or password' });
        }

        await ensure_user_state(user.id);
        const token = create_token(user.id, user.email);

        return res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (err) {
        console.error('login error:', err);
        return res.status(500).json({ error: 'login failed' });
    }
});

app.post('/api/auth/google', async (req, res) => {
    try {
        const credential = String(req.body.credential || '');
        if (!credential) {
            return res.status(400).json({ error: 'missing google credential' });
        }
        if (!google_client_id || google_client_id.startsWith('YOUR_GOOGLE_CLIENT_ID')) {
            return res.status(500).json({ error: 'google client id is not configured on the server' });
        }

        const ticket = await google_client.verifyIdToken({
            idToken: credential,
            audience: google_client_id
        });
        const payload = ticket.getPayload();
        const email = String(payload?.email || '').trim().toLowerCase();
        const display_name = String(payload?.name || '').trim() || email.split('@')[0];

        if (!email) {
            return res.status(400).json({ error: 'google account email not available' });
        }

        let user = await db_get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) {
            const random_hash = await bcrypt.hash(`google_${Date.now()}_${Math.random()}`, 10);
            const created = await db_run(
                'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
                [display_name, email, random_hash]
            );
            user = { id: created.last_id, name: display_name, email };
        }

        await ensure_user_state(user.id);
        const token = create_token(user.id, user.email);

        return res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (err) {
        console.error('google auth error:', err);
        return res.status(401).json({ error: 'google sign-in verification failed' });
    }
});

// ==================== STATE & HABIT ROUTES ====================
app.get('/api/state', require_auth, async (req, res) => {
    try {
        const user = await db_get('SELECT id, name, email FROM users WHERE id = ?', [req.user_id]);
        if (!user) {
            return res.status(404).json({ error: 'user not found' });
        }

        const state_row = await ensure_user_state(req.user_id);
        const log_rows = await db_all(
            'SELECT log_date, completed_task_ids_json FROM daily_logs WHERE user_id = ?',
            [req.user_id]
        );

        const logs_by_date = {};
        for (const row of log_rows) {
            try {
                logs_by_date[row.log_date] = {
                    completed_task_ids: JSON.parse(row.completed_task_ids_json)
                };
            } catch {
                logs_by_date[row.log_date] = { completed_task_ids: [] };
            }
        }

        return res.json({
            profile: {
                display_name: user.name,
                email: user.email
            },
            challenge: JSON.parse(state_row.challenge_json),
            notifications: JSON.parse(state_row.notifications_json),
            tasks: JSON.parse(state_row.tasks_json),
            logs_by_date
        });
    } catch (err) {
        console.error('get state error:', err);
        return res.status(500).json({ error: 'failed to load state' });
    }
});

app.put('/api/tasks', require_auth, async (req, res) => {
    try {
        const raw_tasks = Array.isArray(req.body.tasks) ? req.body.tasks : [];
        const cleaned_tasks = raw_tasks
            .map((t, idx) => ({
                id: Number(t.id) || (Date.now() + idx),
                title: String(t.title || '').trim(),
                points: Math.max(1, Number(t.points) || 20)
            }))
            .filter((t) => t.title.length > 0);

        await ensure_user_state(req.user_id);
        await db_run(
            `UPDATE user_states
             SET tasks_json = ?, updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [JSON.stringify(cleaned_tasks), req.user_id]
        );

        return res.json({ tasks: cleaned_tasks });
    } catch (err) {
        console.error('update tasks error:', err);
        return res.status(500).json({ error: 'failed to save tasks' });
    }
});

app.post('/api/logs/:date', require_auth, async (req, res) => {
    try {
        const log_date = String(req.params.date || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(log_date)) {
            return res.status(400).json({ error: 'invalid date format (expected YYYY-MM-DD)' });
        }

        const ids = Array.isArray(req.body.completed_task_ids)
            ? req.body.completed_task_ids.map((id) => Number(id))
            : [];

        await db_run(
            `INSERT INTO daily_logs (user_id, log_date, completed_task_ids_json, updated_at)
             VALUES (?, ?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT(user_id, log_date)
             DO UPDATE SET completed_task_ids_json = excluded.completed_task_ids_json,
                           updated_at = CURRENT_TIMESTAMP`,
            [req.user_id, log_date, JSON.stringify(ids)]
        );

        return res.json({
            log_date,
            completed_task_ids: ids
        });
    } catch (err) {
        console.error('save log error:', err);
        return res.status(500).json({ error: 'failed to save daily log' });
    }
});

app.put('/api/challenge', require_auth, async (req, res) => {
    try {
        await ensure_user_state(req.user_id);
        const current_row = await db_get('SELECT challenge_json FROM user_states WHERE user_id = ?', [req.user_id]);
        const current_challenge = JSON.parse(current_row.challenge_json);
        const incoming = req.body.challenge || {};

        const updated_challenge = {
            ...current_challenge,
            title: String(incoming.title ?? current_challenge.title).trim() || '30-day discipline challenge',
            start_date: String(incoming.start_date ?? current_challenge.start_date).trim() || '2026-11-01',
            end_date: String(incoming.end_date ?? current_challenge.end_date).trim() || '2026-11-30',
            open_ended: Boolean(incoming.open_ended ?? current_challenge.open_ended)
        };

        await db_run(
            `UPDATE user_states
             SET challenge_json = ?, updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [JSON.stringify(updated_challenge), req.user_id]
        );

        return res.json({ challenge: updated_challenge });
    } catch (err) {
        console.error('update challenge error:', err);
        return res.status(500).json({ error: 'failed to update challenge' });
    }
});

app.get('*', (req, res) => {
    res.sendFile(path.join(public_dir, 'index.html'));
});

app.listen(port, () => {
    console.log(`strive server running at http://localhost:${port}`);
});