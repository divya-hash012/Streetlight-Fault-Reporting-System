import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireUser,
  safeEqualStrings,
  signToken,
  verifyPassword,
} from './server/auth.ts';
import { db, generateComplaintCode, uploadsDir } from './server/db.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_CATEGORIES = new Set([
  'Streetlight Not Working',
  'Light Flickering',
  'Damaged Streetlight',
  'Streetlight Pole Damage',
  'Other Issues',
]);
const ALLOWED_STATUSES = new Set(['Pending', 'In Progress', 'Resolved']);
const ALLOWED_PRIORITIES = new Set(['High', 'Medium', 'Low']);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[0-9+\-\s()]{7,20}$/;

// Simple in-memory rate limiter for auth endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype];
    if (!ext) {
      cb(new Error('Only JPG, PNG, and WebP images are permitted.'), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(new Error('Unsupported file format. Please upload a JPG, PNG, or WebP image.'));
      return;
    }
    cb(null, true);
  },
});

function envAdminConfigured(): boolean {
  const email = process.env.ADMIN_EMAIL?.trim() ?? '';
  const pass = process.env.ADMIN_PASSWORD ?? '';
  return email.length > 0 && pass.length > 0;
}

interface ComplaintRow {
  id: number;
  complaint_code: string;
  user_id: number;
  user_name?: string;
  user_email?: string;
  user_mobile?: string;
  pole_number: string;
  streetlight_name: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  category: string;
  description: string;
  image_path: string | null;
  status: string;
  priority: string;
  admin_response: string | null;
  complaint_datetime: string;
  created_at: string;
  updated_at: string;
}

function hydrateComplaint(row: ComplaintRow, includeUserPii = false) {
  const updates = db
    .prepare(
      `SELECT id, complaint_id AS complaintId, status, priority, note, updated_by AS updatedBy, created_at AS createdAt
       FROM complaint_updates
       WHERE complaint_id = ?
       ORDER BY id DESC`
    )
    .all(row.id);

  const feedback =
    db
      .prepare(
        `SELECT id, complaint_id AS complaintId, user_id AS userId, rating, comment, created_at AS createdAt
         FROM feedback
         WHERE complaint_id = ?`
      )
      .get(row.id) ?? null;

  return {
    id: row.id,
    complaintCode: row.complaint_code,
    userId: row.user_id,
    ...(includeUserPii
      ? {
          userName: row.user_name ?? '',
          userEmail: row.user_email ?? '',
          userMobile: row.user_mobile ?? '',
        }
      : {}),
    poleNumber: row.pole_number,
    streetlightName: row.streetlight_name,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    category: row.category,
    description: row.description,
    imagePath: row.image_path,
    status: row.status,
    priority: row.priority,
    adminResponse: row.admin_response,
    complaintDatetime: row.complaint_datetime,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updates,
    feedback,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health & Public Summary (Aggregate only — zero PII)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/public/summary', (_req, res) => {
    const counts = db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgress,
          SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved
         FROM complaints`
      )
      .get() as {
      total: number;
      pending: number | null;
      inProgress: number | null;
      resolved: number | null;
    };

    const fb = db
      .prepare(
        `SELECT AVG(rating) AS avgRating, COUNT(*) AS feedbackCount FROM feedback`
      )
      .get() as { avgRating: number | null; feedbackCount: number };

    res.json({
      total: Number(counts?.total ?? 0),
      pending: Number(counts?.pending ?? 0),
      inProgress: Number(counts?.inProgress ?? 0),
      resolved: Number(counts?.resolved ?? 0),
      avgRating: fb?.avgRating ? Number(Number(fb.avgRating).toFixed(1)) : null,
      feedbackCount: Number(fb?.feedbackCount ?? 0),
    });
  });

  // Citizen Registration
  app.post('/api/auth/register', rateLimit('reg', 20, 15 * 60 * 1000), (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
      return;
    }
    if (!EMAIL_RE.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!MOBILE_RE.test(mobile) || mobile.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid mobile number (7–15 digits).' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, mobile, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(fullName, email, mobile, passwordHash, now);

    res.status(201).json({
      message: 'Registration successful. Please sign in with your credentials.',
      user: {
        id: Number(result.lastInsertRowid),
        fullName,
        email,
        mobile,
        createdAt: now,
      },
    });
  });

  // Citizen Login
  app.post('/api/auth/login', rateLimit('login', 20, 15 * 60 * 1000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_RE.test(email) || !password) {
      res.status(400).json({ error: 'Valid email address and password are required.' });
      return;
    }

    const user = db
      .prepare(
        `SELECT id, full_name, email, mobile, password_hash, created_at FROM users WHERE email = ?`
      )
      .get(email) as
      | {
          id: number;
          full_name: string;
          email: string;
          mobile: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      email: user.email,
      fullName: user.full_name,
    });

    res.json({
      token,
      user: {
        id: user.id,
        role: 'user',
        fullName: user.full_name,
        email: user.email,
        mobile: user.mobile,
        createdAt: user.created_at,
      },
    });
  });

  // Forgot Password (verify registered email + mobile, issue short-lived reset code)
  app.post('/api/auth/forgot-password', rateLimit('forgot', 8, 15 * 60 * 1000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

    if (!EMAIL_RE.test(email) || !mobile) {
      res.status(400).json({ error: 'Registered email and mobile number are required.' });
      return;
    }

    const user = db
      .prepare('SELECT id, mobile FROM users WHERE email = ?')
      .get(email) as { id: number; mobile: string } | undefined;

    const normalizedInput = mobile.replace(/\D/g, '');
    const normalizedStored = user ? user.mobile.replace(/\D/g, '') : '';

    if (!user || !normalizedInput || !safeEqualStrings(normalizedInput, normalizedStored)) {
      res
        .status(400)
        .json({ error: 'No account matched that email and mobile number combination.' });
      return;
    }

    const resetCode = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(resetCode).digest('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(user.id);
    db.prepare(
      `INSERT INTO password_resets (user_id, code_hash, expires_at, used, created_at)
       VALUES (?, ?, ?, 0, ?)`
    ).run(user.id, codeHash, expiresAt, now.toISOString());

    res.json({
      ok: true,
      resetCode,
      expiresAt,
      message: 'Identity verified. Use the 6-digit verification code below within 15 minutes.',
    });
  });

  app.post('/api/auth/reset-password', rateLimit('reset', 10, 15 * 60 * 1000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!EMAIL_RE.test(email) || !code || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid email, verification code, and 8+ character password are required.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: number }
      | undefined;
    if (!user) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }

    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    const resetRow = db
      .prepare(
        `SELECT id, expires_at FROM password_resets
         WHERE user_id = ? AND code_hash = ? AND used = 0
         ORDER BY id DESC LIMIT 1`
      )
      .get(user.id, codeHash) as { id: number; expires_at: string } | undefined;

    if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }

    const newHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);

    res.json({ ok: true, message: 'Password updated successfully. You may now log in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.auth!;
    if (auth.role === 'admin') {
      res.json({
        user: {
          id: auth.sub,
          role: 'admin',
          fullName: auth.fullName,
          email: auth.email,
        },
      });
      return;
    }
    const user = db
      .prepare('SELECT id, full_name, email, mobile, created_at FROM users WHERE id = ?')
      .get(auth.sub) as
      | { id: number; full_name: string; email: string; mobile: string; created_at: string }
      | undefined;
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    res.json({
      user: {
        id: user.id,
        role: 'user',
        fullName: user.full_name,
        email: user.email,
        mobile: user.mobile,
        createdAt: user.created_at,
      },
    });
  });

  // Update Citizen Profile
  app.patch('/api/user/profile', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.sub;
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
      return;
    }
    if (!MOBILE_RE.test(mobile) || mobile.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please provide a valid mobile number.' });
      return;
    }

    const user = db
      .prepare('SELECT id, email, password_hash, created_at FROM users WHERE id = ?')
      .get(userId) as
      | { id: number; email: string; password_hash: string; created_at: string }
      | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      if (!currentPassword || !verifyPassword(currentPassword, user.password_hash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      const nextHash = hashPassword(newPassword);
      db.prepare('UPDATE users SET full_name = ?, mobile = ?, password_hash = ? WHERE id = ?').run(
        fullName,
        mobile,
        nextHash,
        userId
      );
    } else {
      db.prepare('UPDATE users SET full_name = ?, mobile = ? WHERE id = ?').run(
        fullName,
        mobile,
        userId
      );
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      email: user.email,
      fullName,
    });

    res.json({
      token,
      user: {
        id: user.id,
        role: 'user',
        fullName,
        email: user.email,
        mobile,
        createdAt: user.created_at,
      },
    });
  });

  // Duplicate Complaint Detection (non-PII warning for citizens)
  app.get('/api/complaints/check-duplicate', requireUser, (req, res) => {
    const poleNumber =
      typeof req.query.poleNumber === 'string' ? req.query.poleNumber.trim() : '';
    if (poleNumber.length < 2) {
      res.json({ duplicates: [] });
      return;
    }

    const rows = db
      .prepare(
        `SELECT complaint_code AS complaintCode, pole_number AS poleNumber, category, status, location, created_at AS createdAt
         FROM complaints
         WHERE LOWER(TRIM(pole_number)) = LOWER(TRIM(?))
           AND status IN ('Pending', 'In Progress')
         ORDER BY id DESC
         LIMIT 5`
      )
      .all(poleNumber);

    res.json({ duplicates: rows });
  });

  // Register Complaint (with optional image upload)
  app.post(
    '/api/complaints',
    requireUser,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      upload.single('image')(req, res, (err: unknown) => {
        if (err) {
          const message =
            err instanceof Error ? err.message : 'File upload failed. Max size is 5MB.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res: Response) => {
      const userId = req.auth!.sub;
      const poleNumber =
        typeof req.body?.poleNumber === 'string' ? req.body.poleNumber.trim() : '';
      const streetlightName =
        typeof req.body?.streetlightName === 'string' && req.body.streetlightName.trim()
          ? req.body.streetlightName.trim()
          : null;
      const location =
        typeof req.body?.location === 'string' ? req.body.location.trim() : '';
      const category =
        typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const complaintDatetime =
        typeof req.body?.complaintDatetime === 'string' && req.body.complaintDatetime.trim()
          ? req.body.complaintDatetime.trim()
          : new Date().toISOString();

      const rawLat = req.body?.latitude;
      const rawLng = req.body?.longitude;
      const latitude =
        rawLat !== undefined && rawLat !== '' && !Number.isNaN(Number(rawLat))
          ? Number(rawLat)
          : null;
      const longitude =
        rawLng !== undefined && rawLng !== '' && !Number.isNaN(Number(rawLng))
          ? Number(rawLng)
          : null;

      if (poleNumber.length < 1 || poleNumber.length > 60) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Streetlight pole number is required (max 60 characters).' });
        return;
      }
      if (location.length < 3 || location.length > 240) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Streetlight location must be between 3 and 240 characters.' });
        return;
      }
      if (!ALLOWED_CATEGORIES.has(category)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Please select a valid complaint category.' });
        return;
      }
      if (description.length < 10 || description.length > 2000) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Problem description must be at least 10 characters.' });
        return;
      }
      if (latitude !== null && (latitude < -90 || latitude > 90)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Latitude must be between -90 and 90.' });
        return;
      }
      if (longitude !== null && (longitude < -180 || longitude > 180)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        res.status(400).json({ error: 'Longitude must be between -180 and 180.' });
        return;
      }

      const imagePath = req.file ? req.file.filename : null;
      const complaintCode = generateComplaintCode();
      const now = new Date().toISOString();

      const insertRes = db
        .prepare(
          `INSERT INTO complaints (
            complaint_code, user_id, pole_number, streetlight_name, location,
            latitude, longitude, category, description, image_path,
            status, priority, admin_response, complaint_datetime, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Medium', NULL, ?, ?, ?)`
        )
        .run(
          complaintCode,
          userId,
          poleNumber,
          streetlightName,
          location,
          latitude,
          longitude,
          category,
          description,
          imagePath,
          complaintDatetime,
          now,
          now
        );

      const complaintId = Number(insertRes.lastInsertRowid);

      db.prepare(
        `INSERT INTO complaint_updates (complaint_id, status, priority, note, updated_by, created_at)
         VALUES (?, 'Pending', 'Medium', ?, ?, ?)`
      ).run(
        complaintId,
        'Complaint registered and queued for municipal inspection.',
        req.auth!.fullName,
        now
      );

      const created = db
        .prepare('SELECT * FROM complaints WHERE id = ?')
        .get(complaintId) as unknown as ComplaintRow;

      res.status(201).json({
        message: 'Complaint registered successfully.',
        complaint: hydrateComplaint(created, false),
      });
    }
  );

  // My Complaints (Citizen scoped)
  app.get('/api/complaints/mine', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.sub;
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = 'SELECT * FROM complaints WHERE user_id = ?';
    const params: Array<string | number> = [userId];

    if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
      sql += ' AND status = ?';
      params.push(statusFilter);
    }
    if (q) {
      sql +=
        " AND (LOWER(complaint_code) LIKE ? OR LOWER(pole_number) LIKE ? OR LOWER(COALESCE(streetlight_name, '')) LIKE ? OR LOWER(location) LIKE ?)";
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    sql += ' ORDER BY id DESC';
    const rows = db.prepare(sql).all(...params) as unknown as ComplaintRow[];
    res.json({ complaints: rows.map((r) => hydrateComplaint(r, false)) });
  });

  // Track Complaint (strictly scoped to complaints belonging to logged-in citizen)
  app.get('/api/complaints/track', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.sub;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    if (!q) {
      res.status(400).json({
        error: 'Enter a Complaint ID, Streetlight Pole Number, or Streetlight Name to track.',
      });
      return;
    }

    const like = `%${q}%`;
    const rows = db
      .prepare(
        `SELECT * FROM complaints
         WHERE user_id = ?
           AND (
             LOWER(complaint_code) LIKE ?
             OR LOWER(pole_number) LIKE ?
             OR LOWER(COALESCE(streetlight_name, '')) LIKE ?
           )
         ORDER BY id DESC
         LIMIT 25`
      )
      .all(userId, like, like, like) as unknown as ComplaintRow[];

    res.json({ complaints: rows.map((r) => hydrateComplaint(r, false)) });
  });

  // Single Complaint Detail (owner or admin)
  app.get('/api/complaints/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid complaint identifier.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT c.*, u.full_name AS user_name, u.email AS user_email, u.mobile AS user_mobile
         FROM complaints c
         JOIN users u ON u.id = c.user_id
         WHERE c.id = ?`
      )
      .get(id) as ComplaintRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    if (req.auth!.role !== 'admin' && row.user_id !== req.auth!.sub) {
      res.status(403).json({ error: 'You are not authorized to view this complaint.' });
      return;
    }

    res.json({ complaint: hydrateComplaint(row, req.auth!.role === 'admin') });
  });

  // Submit Feedback for Resolved Complaint
  app.post('/api/complaints/:id/feedback', requireUser, (req: AuthenticatedRequest, res) => {
    const complaintId = Number(req.params.id);
    const userId = req.auth!.sub;
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

    if (!Number.isInteger(complaintId) || complaintId <= 0) {
      res.status(400).json({ error: 'Invalid complaint identifier.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    if (comment.length < 3 || comment.length > 1000) {
      res.status(400).json({ error: 'Please share a brief feedback comment (3–1000 characters).' });
      return;
    }

    const complaint = db
      .prepare('SELECT id, user_id, status FROM complaints WHERE id = ?')
      .get(complaintId) as { id: number; user_id: number; status: string } | undefined;

    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.user_id !== userId) {
      res.status(403).json({ error: 'You can only rate your own complaints.' });
      return;
    }
    if (complaint.status !== 'Resolved') {
      res.status(400).json({ error: 'Feedback can be submitted once the complaint is Resolved.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM feedback WHERE complaint_id = ?')
      .get(complaintId) as { id: number } | undefined;

    const now = new Date().toISOString();
    if (existing) {
      db.prepare('UPDATE feedback SET rating = ?, comment = ?, created_at = ? WHERE id = ?').run(
        rating,
        comment,
        now,
        existing.id
      );
    } else {
      db.prepare(
        `INSERT INTO feedback (complaint_id, user_id, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(complaintId, userId, rating, comment, now);
    }

    const saved = db
      .prepare(
        `SELECT id, complaint_id AS complaintId, user_id AS userId, rating, comment, created_at AS createdAt
         FROM feedback WHERE complaint_id = ?`
      )
      .get(complaintId);

    res.json({ feedback: saved });
  });

  // Citizen Notifications
  app.get('/api/notifications', requireUser, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, user_id AS userId, complaint_id AS complaintId, complaint_code AS complaintCode,
                title, message, is_read AS isRead, created_at AS createdAt
         FROM notifications
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 50`
      )
      .all(req.auth!.sub) as Array<{
      id: number;
      userId: number;
      complaintId: number;
      complaintCode: string;
      title: string;
      message: string;
      isRead: number;
      createdAt: string;
    }>;

    res.json({
      notifications: rows.map((n) => ({
        ...n,
        isRead: Boolean(n.isRead),
      })),
    });
  });

  app.patch('/api/notifications/:id/read', requireUser, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      id,
      req.auth!.sub
    );
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireUser, (req: AuthenticatedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.auth!.sub);
    res.json({ ok: true });
  });

  // Protected Uploaded Image Delivery (strictly owner or admin + path confinement)
  app.get('/api/uploads/:filename', requireAuth, (req: AuthenticatedRequest, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid image filename.' });
      return;
    }

    if (req.auth!.role !== 'admin') {
      const ownerRow = db
        .prepare('SELECT user_id FROM complaints WHERE image_path = ?')
        .get(filename) as { user_id: number } | undefined;
      if (!ownerRow || ownerRow.user_id !== req.auth!.sub) {
        res.status(403).json({ error: 'Access denied to this image.' });
        return;
      }
    }

    const resolvedPath = path.resolve(uploadsDir, filename);
    if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(resolvedPath);
  });

  // Admin Authentication Status (never leaks credentials)
  app.get('/api/admin/auth-status', (_req, res) => {
    if (envAdminConfigured()) {
      res.json({ configured: true, mode: 'env' });
      return;
    }
    const countRow = db.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number };
    if (Number(countRow?.count ?? 0) > 0) {
      res.json({ configured: true, mode: 'claimed' });
      return;
    }
    res.json({ configured: false, mode: 'setup_required' });
  });

  // One-time Admin Claim when env vars are unset & no admin exists yet
  app.post('/api/admin/bootstrap', rateLimit('admin-boot', 10, 15 * 60 * 1000), (req, res) => {
    if (envAdminConfigured()) {
      res
        .status(403)
        .json({ error: 'Administrator credentials are already configured on the server.' });
      return;
    }
    const existingCount = db.prepare('SELECT COUNT(*) AS count FROM admins').get() as {
      count: number;
    };
    if (Number(existingCount?.count ?? 0) > 0) {
      res.status(403).json({ error: 'An administrator account has already been claimed.' });
      return;
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Administrator name must be between 2 and 100 characters.' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Please provide a valid administrator email.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO admins (full_name, email, password_hash, source, created_at)
         VALUES (?, ?, ?, 'claimed', ?)`
      )
      .run(fullName, email, passwordHash, now);

    const adminId = Number(result.lastInsertRowid);
    const token = signToken({
      sub: adminId,
      role: 'admin',
      email,
      fullName,
    });

    res.status(201).json({
      token,
      user: {
        id: adminId,
        role: 'admin',
        fullName,
        email,
        createdAt: now,
      },
    });
  });

  // Admin Login
  app.post('/api/admin/login', rateLimit('admin-login', 15, 15 * 60 * 1000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_RE.test(email) || !password) {
      res.status(400).json({ error: 'Valid administrator email and password are required.' });
      return;
    }

    if (envAdminConfigured()) {
      const configuredEmail = process.env.ADMIN_EMAIL!.trim().toLowerCase();
      const configuredPass = process.env.ADMIN_PASSWORD!;
      if (!safeEqualStrings(email, configuredEmail) || !safeEqualStrings(password, configuredPass)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      // Sync/record admin profile safely in admins table (hashed)
      let adminRow = db
        .prepare('SELECT id, full_name, email, created_at FROM admins WHERE email = ?')
        .get(configuredEmail) as
        | { id: number; full_name: string; email: string; created_at: string }
        | undefined;
      if (!adminRow) {
        const now = new Date().toISOString();
        const ins = db
          .prepare(
            `INSERT INTO admins (full_name, email, password_hash, source, created_at)
             VALUES ('Municipal Administrator', ?, ?, 'env', ?)`
          )
          .run(configuredEmail, hashPassword(configuredPass), now);
        adminRow = {
          id: Number(ins.lastInsertRowid),
          full_name: 'Municipal Administrator',
          email: configuredEmail,
          created_at: now,
        };
      }

      const token = signToken({
        sub: adminRow.id,
        role: 'admin',
        email: adminRow.email,
        fullName: adminRow.full_name,
      });

      res.json({
        token,
        user: {
          id: adminRow.id,
          role: 'admin',
          fullName: adminRow.full_name,
          email: adminRow.email,
          createdAt: adminRow.created_at,
        },
      });
      return;
    }

    const admin = db
      .prepare('SELECT id, full_name, email, password_hash, created_at FROM admins WHERE email = ?')
      .get(email) as
      | {
          id: number;
          full_name: string;
          email: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;

    if (!admin || !verifyPassword(password, admin.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = signToken({
      sub: admin.id,
      role: 'admin',
      email: admin.email,
      fullName: admin.full_name,
    });

    res.json({
      token,
      user: {
        id: admin.id,
        role: 'admin',
        fullName: admin.full_name,
        email: admin.email,
        createdAt: admin.created_at,
      },
    });
  });

  // Admin Dashboard Analytics (SQLite real aggregations)
  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    const summary = db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgress,
          SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN priority = 'High' AND status != 'Resolved' THEN 1 ELSE 0 END) AS highPriority
         FROM complaints`
      )
      .get() as {
      total: number;
      pending: number | null;
      inProgress: number | null;
      resolved: number | null;
      highPriority: number | null;
    };

    const fb = db
      .prepare('SELECT AVG(rating) AS avgRating FROM feedback')
      .get() as { avgRating: number | null };

    const byCategory = db
      .prepare(
        `SELECT category, COUNT(*) AS count
         FROM complaints
         GROUP BY category
         ORDER BY count DESC`
      )
      .all() as Array<{ category: string; count: number }>;

    const byPriority = db
      .prepare(
        `SELECT priority, COUNT(*) AS count
         FROM complaints
         GROUP BY priority`
      )
      .all() as Array<{ priority: string; count: number }>;

    const byMonth = db
      .prepare(
        `SELECT
          substr(complaint_datetime, 1, 7) AS month,
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending
         FROM complaints
         GROUP BY substr(complaint_datetime, 1, 7)
         ORDER BY month ASC
         LIMIT 12`
      )
      .all() as Array<{
      month: string;
      total: number;
      resolved: number;
      pending: number;
    }>;

    res.json({
      summary: {
        total: Number(summary?.total ?? 0),
        pending: Number(summary?.pending ?? 0),
        inProgress: Number(summary?.inProgress ?? 0),
        resolved: Number(summary?.resolved ?? 0),
        highPriority: Number(summary?.highPriority ?? 0),
        avgRating: fb?.avgRating ? Number(Number(fb.avgRating).toFixed(1)) : null,
      },
      byCategory: byCategory.map((c) => ({ category: c.category, count: Number(c.count) })),
      byPriority: byPriority.map((p) => ({ priority: p.priority, count: Number(p.count) })),
      byMonth: byMonth.map((m) => ({
        month: m.month,
        total: Number(m.total),
        resolved: Number(m.resolved),
        pending: Number(m.pending),
      })),
    });
  });

  // Admin Complaint Listing & Filtering
  app.get('/api/admin/complaints', requireAdmin, (req, res) => {
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const priorityFilter =
      typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const categoryFilter =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = `
      SELECT c.*, u.full_name AS user_name, u.email AS user_email, u.mobile AS user_mobile
      FROM complaints c
      JOIN users u ON u.id = c.user_id
      WHERE 1=1
    `;
    const params: Array<string | number> = [];

    if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
      sql += ' AND c.status = ?';
      params.push(statusFilter);
    }
    if (priorityFilter && ALLOWED_PRIORITIES.has(priorityFilter)) {
      sql += ' AND c.priority = ?';
      params.push(priorityFilter);
    }
    if (categoryFilter && ALLOWED_CATEGORIES.has(categoryFilter)) {
      sql += ' AND c.category = ?';
      params.push(categoryFilter);
    }
    if (q) {
      sql +=
        " AND (LOWER(c.complaint_code) LIKE ? OR LOWER(c.pole_number) LIKE ? OR LOWER(COALESCE(c.streetlight_name,'')) LIKE ? OR LOWER(c.location) LIKE ? OR LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ?)";
      const like = `%${q}%`;
      params.push(like, like, like, like, like, like);
    }

    sql += ' ORDER BY c.id DESC';
    const rows = db.prepare(sql).all(...params) as unknown as ComplaintRow[];
    res.json({ complaints: rows.map((r) => hydrateComplaint(r, true)) });
  });

  // Admin Update Complaint Status, Priority & Response
  app.patch('/api/admin/complaints/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const complaintId = Number(req.params.id);
    if (!Number.isInteger(complaintId) || complaintId <= 0) {
      res.status(400).json({ error: 'Invalid complaint identifier.' });
      return;
    }

    const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
    const priority = typeof req.body?.priority === 'string' ? req.body.priority.trim() : '';
    const adminResponse =
      typeof req.body?.adminResponse === 'string' ? req.body.adminResponse.trim() : '';

    if (!ALLOWED_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status must be Pending, In Progress, or Resolved.' });
      return;
    }
    if (!ALLOWED_PRIORITIES.has(priority)) {
      res.status(400).json({ error: 'Priority must be High, Medium, or Low.' });
      return;
    }
    if (adminResponse.length > 2000) {
      res.status(400).json({ error: 'Administrator response cannot exceed 2000 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, user_id, complaint_code, status, priority FROM complaints WHERE id = ?')
      .get(complaintId) as
      | {
          id: number;
          user_id: number;
          complaint_code: string;
          status: string;
          priority: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const now = new Date().toISOString();
    const noteText =
      adminResponse || `Status updated to ${status} (Priority: ${priority}).`;

    db.prepare(
      `UPDATE complaints
       SET status = ?, priority = ?, admin_response = ?, updated_at = ?
       WHERE id = ?`
    ).run(status, priority, adminResponse || null, now, complaintId);

    db.prepare(
      `INSERT INTO complaint_updates (complaint_id, status, priority, note, updated_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(complaintId, status, priority, noteText, req.auth!.fullName, now);

    // Notify citizen in real time (stored in notifications table)
    const notifTitle =
      existing.status !== status
        ? `${existing.complaint_code} marked ${status}`
        : `${existing.complaint_code} updated by administration`;
    db.prepare(
      `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    ).run(existing.user_id, complaintId, existing.complaint_code, notifTitle, noteText, now);

    const updated = db
      .prepare(
        `SELECT c.*, u.full_name AS user_name, u.email AS user_email, u.mobile AS user_mobile
         FROM complaints c
         JOIN users u ON u.id = c.user_id
         WHERE c.id = ?`
      )
      .get(complaintId) as unknown as ComplaintRow;

    res.json({
      message: 'Complaint updated successfully.',
      complaint: hydrateComplaint(updated, true),
    });
  });

  // Frontend middleware (Vite in dev, dist/ in production)
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicLight server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
