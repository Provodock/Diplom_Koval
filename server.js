require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const os = require('os');
const db = require('./dbService');
const { Submission, CourseTeacher, User: UserModel, Grade, Enrollment, Attestation, Assignment: AssignmentModel, Course: CourseModel, Ticket, Notification, sequelize: dbSequelize } = require('./models');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');
const { randomInt } = require('crypto');
const { importStudents, generateZip, parseDocxStudentList, parsePdfStudentList, parseExcel } = require('./studentImport');
const { log, readLogs } = require('./logger');
const rateLimit = require('express-rate-limit');
const { getSettings, updateSettings } = require('./serverSettings');
const xlsx = require('xlsx');

// --- Rate Limiters ---
// Login: max 10 attempts per IP per 15 minutes
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
});
// General API: max 200 req/min per IP (bot protection)
const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute.' },
});

const app = express();
const PORT = process.env.PORT || 3000;

// Nodemailer
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Enable CORS for React dev-server
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true
}));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/api/', apiLimiter);

const sessionStore = new SequelizeStore({ db: dbSequelize });

app.use(session({
    secret: process.env.SESSION_SECRET || 'lms-secret-key',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 // 24 hours
    }
}));

// ============================================================
// AUTH HELPERS
// ============================================================
const requireAuth = (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: 'Unauthorized' });
    next();
};
const requireRole = (...roles) => (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: 'Unauthorized' });
    if (!roles.includes(req.session.user.role)) return res.status(403).json({ error: 'Forbidden' });
    next();
};

// ============================================================
// NOTIFICATION HELPER
// ============================================================
async function createNotif(userId, type, data) {
    try {
        await Notification.create({ userId, type, data });
        // Keep only the last 100 per user
        const all = await Notification.findAll({
            where: { userId },
            order: [['createdAt', 'DESC']],
            attributes: ['id']
        });
        if (all.length > 100) {
            const toDelete = all.slice(100).map(n => n.id);
            await Notification.destroy({ where: { id: toDelete } });
        }
    } catch (e) {
        console.error('[Notif] Error creating notification:', e.message);
    }
}

// Strips all sensitive fields from a user object before sending to the client
const SENSITIVE_FIELDS = ['password', 'resetToken', 'resetTokenExpires', 'pendingEmail', 'emailVerificationCode', 'emailVerificationExpires'];
function sanitizeUser(user) {
    if (!user) return null;
    const safe = { ...user };
    SENSITIVE_FIELDS.forEach(f => delete safe[f]);
    return safe;
}

// ============================================================
// COURSE ROLE HELPERS (multi-teacher)
// ============================================================
async function getCourseRole(userId, courseId) {
    const ct = await CourseTeacher.findOne({ where: { courseId, teacherId: userId } });
    return ct ? ct.role : null;
}

async function isTeacherOfCourse(userId, courseId) {
    const role = await getCourseRole(userId, courseId);
    return role !== null;
}

async function isLecturerOfCourse(userId, courseId) {
    const role = await getCourseRole(userId, courseId);
    return role === 'lecturer';
}

// ============================================================
// ATTESTATION LOGIC (taken from original server.js)
// ============================================================
function calculateStatus(settings, studentGrades, courseAssignments) {
    if (!settings || !settings.mode || settings.mode === 'none') return false;

    const checkScore = (threshold) => {
        const totalScore = studentGrades
            .filter(g => courseAssignments.some(a => a.id === g.assignmentId))
            .reduce((sum, g) => sum + (parseFloat(g.score) || 0), 0);
        return totalScore >= (parseFloat(threshold) || 0);
    };

    const checkList = (requiredIds) => {
        const list = Array.isArray(requiredIds) ? requiredIds : [requiredIds];
        if (list.length === 0) return false;
        return list.every(reqId => {
            const grade = studentGrades.find(g => g.assignmentId === reqId);
            return grade && (parseFloat(grade.score) > 0);
        });
    };

    if (settings.mode === 'score') return checkScore(settings.value);
    if (settings.mode === 'list') return checkList(settings.value);
    if (settings.mode === 'mixed') {
        const scorePass = checkScore(settings.value.score);
        const listPass = checkList(settings.value.list);
        return settings.logic === 'AND' ? scorePass && listPass : scorePass || listPass;
    }
    return false;
}

// ============================================================
// API: PUBLIC STATUS (no auth required)
// ============================================================
app.get('/api/status', (req, res) => {
    const s = getSettings();
    res.json({
        maintenanceMode: !!s.maintenanceMode,
        maintenanceMessage: s.maintenanceMessage || '',
        siteName: s.siteName || 'LMS Portal',
    });
});

// ============================================================
// API: AUTH
// ============================================================
app.get('/api/me', (req, res) => {
    if (!req.session.user) return res.json({ user: null });
    res.json({ user: req.session.user });
});

app.post('/api/login', loginLimiter, async (req, res) => {
    const { username, password } = req.body;
    const user = await db.getUserByCredentials(username, password);
    if (!user) {
        log('USER_LOGIN_FAILED', `Failed login attempt for username "${username}"`);
        return res.status(401).json({ error: 'Invalid username or password' });
    }
    const safeUser = sanitizeUser(user);
    req.session.user = safeUser;
    log('USER_LOGIN', `User logged in`, safeUser);
    res.json({ user: safeUser });
});

app.post('/api/logout', (req, res) => {
    const u = req.session.user;
    if (u) log('USER_LOGOUT', `User logged out`, u);
    req.session.destroy(() => res.json({ ok: true }));
});

// ============================================================
// API: PASSWORD RESET
// ============================================================
app.post('/api/forgot-password', async (req, res) => {
    const { email } = req.body;
    const user = await db.getUserByEmail(email);
    if (!user) return res.status(404).json({ error: 'Email not found' });

    const token = uuidv4();
    const expires = Date.now() + 3600000;
    await db.updateUser(user.id, { resetToken: token, resetTokenExpires: expires });

    const resetLink = `${req.headers.origin || 'http://localhost:5173'}/reset-password/${token}`;
    console.log(`[EMAIL] Reset link for ${email}: ${resetLink}`);
    
    try {
        await transporter.sendMail({
            from: `"KPI LMS" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Відновлення пароля – KPI LMS',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                    <h2 style="color: #2c3e50; text-align: center;">Відновлення доступу</h2>
                    <p style="color: #555; line-height: 1.6;">Ви надіслали запит на скидання пароля для вашого акаунта. Натисніть кнопку нижче, щоб встановити новий пароль:</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${resetLink}" style="background-color: #3498db; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Скинути пароль</a>
                    </div>
                    <p style="color: #7f8c8d; font-size: 0.9em;">Якщо кнопка не працює, скопіюйте це посилання у ваш браузер:</p>
                    <p style="word-break: break-all; background: #f9f9f9; padding: 10px; border-radius: 5px; font-size: 0.85em; color: #555;">${resetLink}</p>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="color: #95a5a6; font-size: 0.8em; text-align: center;">Якщо ви не робили цього запиту, просто проігноруйте цей лист.</p>
                </div>
            `
        });
        res.json({ message: 'Instructions sent to your email' });
    } catch (err) {
        console.error('Email error:', err);
        res.status(500).json({ error: 'Error sending email: ' + err.message });
    }
});

app.post('/api/reset-password/:token', async (req, res) => {
    const { newPassword, confirmPassword } = req.body;
    const token = req.params.token;
    const user = await db.findUserByResetToken(token);
    if (!user) return res.status(400).json({ error: 'Link is invalid or expired' });
    if (newPassword !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match' });

    await db.updateUser(user.id, { password: newPassword, resetToken: null, resetTokenExpires: null });
    res.json({ ok: true });
});

app.get('/api/validate-reset-token/:token', async (req, res) => {
    const user = await db.findUserByResetToken(req.params.token);
    if (!user) return res.status(400).json({ valid: false });
    res.json({ valid: true });
});

// ============================================================
// API: DASHBOARD
// ============================================================
app.get('/api/dashboard', requireAuth, async (req, res) => {
    const user = req.session.user;
    const { getSettings } = require('./serverSettings');
    const data = { allowJoinByCode: getSettings().allowJoinByCode };

    if (user.role === 'admin') {
        data.allUsers = await db.getAllUsers();
        data.allUsers = data.allUsers.map(sanitizeUser);
    } else if (user.role === 'teacher') {
        // Get courses via CourseTeacher join table
        const courseTeacherRecords = await CourseTeacher.findAll({ where: { teacherId: user.id }, raw: true });
        const courseIds = courseTeacherRecords.map(ct => ct.courseId);
        const rawCourses = courseIds.length > 0 ? await db.getCoursesByIds(courseIds) : [];
        data.courses = await Promise.all(rawCourses.map(async (c) => {
            const ctRecord = courseTeacherRecords.find(ct => ct.courseId === c.id);
            const roster = await db.getCourseRoster(c.id);
            const assignments = await db.getCourseAssignments(c.id);
            return { ...c, studentCount: roster.length, assignmentCount: assignments.length, courseRole: ctRecord ? ctRecord.role : 'practitioner' };
        }));
    } else if (user.role === 'student') {
        const rawCourses = await db.getStudentCourses(user.id);
        const users = await db.getAllUsers();
        
        const courseIds = rawCourses.map(c => c.id);
        const allAssignments = await db.getCourseAssignmentsBulk(courseIds);
        const myGrades = await db.getStudentGradesBulk([user.id]);
        const courseTeachers = courseIds.length > 0 ? await CourseTeacher.findAll({ where: { courseId: courseIds }, raw: true }) : [];

        data.courses = rawCourses.map((c) => {
            // Get lecturer name
            const lecturerCT = courseTeachers.find(ct => ct.courseId === c.id && ct.role === 'lecturer');
            const lecturer = lecturerCT ? users.find(u => u.id === lecturerCT.teacherId) : null;
            const assignments = allAssignments.filter(a => a.courseId === c.id);
            let totalScore = 0, totalMax = 0, upcomingDeadline = null;
            const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
            const isAllCompleted = assignments.length > 0 && assignments.every(a => myGrades.some(g => g.assignmentId === a.id));
            const assignmentDetails = assignments.map(a => {
                const grade = myGrades.find(g => g.assignmentId === a.id);
                const score = grade && grade.score !== null ? parseFloat(grade.score) : null;
                if (score !== null) {
                    totalScore += score;
                    totalMax += parseInt(a.maxScore);
                }
                if (a.deadline) {
                    const d = new Date(a.deadline);
                    if (d >= todayStart && (!upcomingDeadline || d < new Date(upcomingDeadline))) upcomingDeadline = a.deadline;
                }
                return { id: a.id, title: a.title, deadline: a.deadline, score, maxScore: a.maxScore };
            });
            if (totalScore > 100) totalScore = 100;
            if (totalMax > 100) totalMax = 100;
            const practitionerCTs = courseTeachers.filter(ct => ct.courseId === c.id && ct.role === 'practitioner');
            const practitioners = practitionerCTs
                .map(ct => users.find(u => u.id === ct.teacherId))
                .filter(u => u != null)
                .map(u => u.fullName)
                .sort();

            return {
                id: c.id, title: c.title, joinCode: c.joinCode, isArchived: c.isArchived,
                lecturerName: lecturer ? lecturer.fullName : 'Unknown',
                practitioners,
                totalScore, totalMax, nextDeadline: upcomingDeadline, isAllCompleted, assignmentDetails
            };
        });
    }
    res.json(data);
});

// ============================================================
// API: SEARCH
// ============================================================
app.get('/api/search', async (req, res) => {
    const query = req.query.q;
    if (!query) return res.json([]);
    const results = await db.searchStudentsPublic(query);
    res.json(results);
});

// ============================================================
// API: COURSES
// ============================================================
app.get('/api/courses/:id', requireAuth, async (req, res) => {
    const course = await db.getCourseById(req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found' });
    const assignments = await db.getCourseAssignments(req.params.id);
    const { getSettings } = require('./serverSettings');
    let viewData = { course, assignments, allowJoinByCode: getSettings().allowJoinByCode };

    // Add course teachers info
    const courseTeachers = await CourseTeacher.findAll({ where: { courseId: req.params.id }, raw: true });
    const allUsers = await db.getAllUsers();
    viewData.courseTeachers = courseTeachers.map(ct => {
        const u = allUsers.find(usr => usr.id === ct.teacherId);
        return { id: ct.teacherId, fullName: u ? u.fullName : 'Unknown', role: ct.role };
    });

    if (req.session.user.role === 'teacher' || req.session.user.role === 'admin') {
        const myRole = req.session.user.role === 'admin' ? 'lecturer' : await getCourseRole(req.session.user.id, req.params.id);
        if (!myRole && req.session.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        viewData.myRole = myRole || 'lecturer';
        viewData.students = await db.getCourseRoster(course.id);
        const studentIds = viewData.students.map(s => s.id);
        const allGrades = await db.getStudentGradesBulk(studentIds);
        viewData.allGrades = allGrades;
        viewData.students = viewData.students.map(sanitizeUser);

        const assignmentIds = assignments.map(a => a.id);
        if (assignmentIds.length > 0) {
            const subs = await Submission.findAll({ where: { assignmentId: assignmentIds }, raw: true });
            viewData.allSubmissions = subs.map(s => ({ ...s, viewUrl: `/api/submissions/download/${s.id}` }));
        } else {
            viewData.allSubmissions = [];
        }
    } else if (req.session.user.role === 'student') {
        const myGrades = await db.getStudentGrades(req.session.user.id);
        // Enrich grades with grader name
        viewData.myGrades = myGrades.map(g => {
            const grader = g.gradedBy ? allUsers.find(u => u.id === g.gradedBy) : null;
            return { ...g, graderName: grader ? grader.fullName : null };
        });
    }
    res.json(viewData);
});

app.get('/api/courses/:id/export', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    const course = await db.getCourseById(courseId);
    if (!course) return res.status(404).json({ error: 'Course not found' });
    
    const myRole = req.session.user.role === 'admin' ? 'lecturer' : await getCourseRole(req.session.user.id, courseId);
    if (!myRole) return res.status(403).json({ error: 'Forbidden' });

    const students = await db.getCourseRoster(courseId);
    const assignments = await db.getCourseAssignments(courseId);
    
    const studentIds = students.map(s => s.id);
    const allGrades = await db.getStudentGradesBulk(studentIds);
    
    const data = [];
    for (let s of students) {
        const row = {
            'ПІБ': s.fullName,
            'Група': s.groupName || '-'
        };
        
        let totalScore = 0;
        const sGrades = allGrades.filter(g => g.studentId === s.id);
        
        assignments.forEach(a => {
            const g = sGrades.find(x => x.assignmentId === a.id);
            const score = g && g.score !== null ? parseFloat(g.score) : 0;
            row[a.title] = score;
            totalScore += score;
        });
        
        row['Загальний бал'] = totalScore;
        
        const autoAtt1 = calculateStatus(course.att1Settings || {mode: 'none'}, sGrades, assignments);
        const autoAtt2 = calculateStatus(course.att2Settings || {mode: 'none'}, sGrades, assignments);
        
        row['Атестація 1'] = autoAtt1.ok ? 'Атестовано' : 'Не атестовано';
        row['Атестація 2'] = autoAtt2.ok ? 'Атестовано' : 'Не атестовано';
        
        data.push(row);
    }
    
    const ws = xlsx.utils.json_to_sheet(data);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, 'Відомість');
    
    const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `Export_${course.title.replace(/[^a-zA-Z0-9А-Яа-яіІїЇєЄ]/g, '_')}.xlsx`;
    
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
});

app.post('/api/course/create', requireRole('teacher'), async (req, res) => {
    const { practitioners, ...courseData } = req.body;
    const result = await db.createCourse({ ...courseData, teacherId: req.session.user.id });
    if (!result) return res.status(400).json({ error: 'Code already exists' });
    // Auto-create lecturer record
    await CourseTeacher.create({ courseId: result.id, teacherId: req.session.user.id, role: 'lecturer' });
    // Add practitioners if provided
    if (practitioners && Array.isArray(practitioners)) {
        for (const pId of practitioners) {
            const practitioner = await db.getUserById(pId);
            if (practitioner && practitioner.role === 'teacher') {
                await CourseTeacher.findOrCreate({
                    where: { courseId: result.id, teacherId: pId },
                    defaults: { role: 'practitioner' }
                });
            }
        }
    }
    res.json(result);
});

app.post('/api/course/update', requireRole('teacher'), async (req, res) => {
    const { id, title, description, joinCode } = req.body;
    // Only lecturer can edit course
    const isLecturer = await isLecturerOfCourse(req.session.user.id, id);
    if (!isLecturer) return res.status(403).json({ error: 'Only a lecturer can edit the course' });
    await db.updateCourse(id, { title, description, joinCode });
    res.json({ ok: true });
});

// Lecturer can archive/unarchive their own course
app.post('/api/course/:id/archive', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    const isLecturer = await isLecturerOfCourse(req.session.user.id, courseId);
    if (!isLecturer) return res.status(403).json({ error: 'Only a lecturer can archive the course' });
    const course = await db.getCourseById(courseId);
    if (!course) return res.status(404).json({ error: 'Course not found' });
    const newState = !course.isArchived;
    await db.updateCourse(courseId, {
        isArchived: newState,
        archivedAt: newState ? new Date() : null
    });
    log(newState ? 'LECTURER_ARCHIVE_COURSE' : 'LECTURER_UNARCHIVE_COURSE',
        `${newState ? 'Archived' : 'Unarchived'} course "${course.title}"`, req.session.user);
    // Notify all enrolled students AND teachers
    try {
        const roster = await db.getCourseRoster(courseId);
        const courseTeachers = await CourseTeacher.findAll({ where: { courseId }, raw: true });
        const notifType = newState ? 'course_archived' : 'course_unarchived';
        const notifData = { courseName: course.title, courseId };
        for (const student of roster) {
            await createNotif(student.id, notifType, notifData);
        }
        // Notify all teachers except the one who performed the action
        for (const ct of courseTeachers) {
            if (ct.teacherId !== req.session.user.id) {
                await createNotif(ct.teacherId, notifType, notifData);
            }
        }
    } catch (e) {
        console.error('[Notif] Archive notif error:', e.message);
    }
    res.json({ ok: true, isArchived: newState });
});




app.post('/api/course/join', requireRole('student'), async (req, res) => {
    const success = await db.joinCourse(req.session.user.id, req.body.joinCode);
    if (!success) return res.status(400).json({ error: 'Invalid code or already joined' });
    // Notify student
    try {
        const code = req.body.joinCode;
        const allCourses = await db.getAllCourses();
        const course = allCourses.find(c => c.joinCode === code || c.tempJoinCode === code);
        if (course) {
            await createNotif(req.session.user.id, 'course_enrolled', {
                courseName: course.title,
                courseId: course.id
            });
        }
    } catch (e) { console.warn('[Notif] course/join:', e.message); }
    res.json({ ok: true });
});

app.post('/api/course/:id/temp-code', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    if (!await isLecturerOfCourse(req.session.user.id, courseId)) {
        return res.status(403).json({ error: 'Only a lecturer can generate codes' });
    }
    const course = await CourseModel.findByPk(courseId);
    if (!course) return res.status(404).json({ error: 'Course not found' });

    const tempJoinCode = Array.from({length: 8}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 62))).join('');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    
    await course.update({ tempJoinCode, tempJoinCodeExpires: expires });
    res.json({ tempJoinCode, expires });
});

// ============================================================
// API: COURSE TEACHERS MANAGEMENT
// ============================================================
app.get('/api/course/:id/teachers', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    if (!await isTeacherOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Forbidden' });
    const cts = await CourseTeacher.findAll({ where: { courseId }, raw: true });
    const users = await db.getAllUsers();
    const result = cts.map(ct => {
        const u = users.find(usr => usr.id === ct.teacherId);
        return { id: ct.teacherId, fullName: u ? u.fullName : 'Unknown', username: u ? u.username : '', role: ct.role };
    });
    res.json(result);
});

app.post('/api/course/:id/teachers', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    if (!await isLecturerOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Only a lecturer can add teachers' });
    const { teacherId } = req.body;
    const user = await db.getUserById(teacherId);
    if (!user || user.role !== 'teacher') return res.status(400).json({ error: 'User is not a teacher' });
    const [ct, created] = await CourseTeacher.findOrCreate({
        where: { courseId, teacherId },
        defaults: { role: 'practitioner' }
    });
    if (!created) return res.status(400).json({ error: 'Already added to the course' });
    res.json({ ok: true });
});

app.delete('/api/course/:id/teachers/:teacherId', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.id;
    if (!await isLecturerOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Only a lecturer can remove teachers' });
    const targetRole = await getCourseRole(req.params.teacherId, courseId);
    if (targetRole === 'lecturer') return res.status(400).json({ error: 'Cannot remove a lecturer' });
    await CourseTeacher.destroy({ where: { courseId, teacherId: req.params.teacherId } });
    res.json({ ok: true });
});

// Search teachers (for adding practitioners)
app.get('/api/teachers/search', requireRole('teacher'), async (req, res) => {
    const q = req.query.q;
    if (!q) return res.json([]);
    const users = await db.getAllUsers();
    const results = users
        .filter(u => u.role === 'teacher' && (u.fullName.toLowerCase().includes(q.toLowerCase()) || u.username.toLowerCase().includes(q.toLowerCase())))
        .map(sanitizeUser);
    res.json(results);
});

// ============================================================
// API: ASSIGNMENTS
// ============================================================
app.post('/api/assignment/create', requireRole('teacher', 'admin'), async (req, res) => {
    const isAdmin = req.session.user.role === 'admin';
    if (!isAdmin) {
        const isLecturer = await isLecturerOfCourse(req.session.user.id, req.body.courseId);
        if (!isLecturer) return res.status(403).json({ error: 'Only a lecturer can create assignments' });
    }
    if (req.body.deadline) {
        const deadline = new Date(req.body.deadline);
        if (isNaN(deadline.getTime())) return res.status(400).json({ error: 'Invalid deadline format' });
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        if (deadline < now) return res.status(400).json({ error: 'Deadline cannot be in the past' });
    }
    await db.createAssignment(req.body);
    res.json({ ok: true });
});

app.post('/api/assignment/update', requireRole('teacher', 'admin'), async (req, res) => {
    const { id, courseId, title, maxScore, deadline, testLink, allowFileUpload } = req.body;
    const isAdmin = req.session.user.role === 'admin';
    if (!isAdmin) {
        const isLecturer = await isLecturerOfCourse(req.session.user.id, courseId);
        if (!isLecturer) return res.status(403).json({ error: 'Only a lecturer can edit assignments' });
    }
    if (deadline) {
        const deadlineDate = new Date(deadline);
        if (isNaN(deadlineDate.getTime())) return res.status(400).json({ error: 'Invalid deadline format' });
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        if (deadlineDate < now) return res.status(400).json({ error: 'Deadline cannot be in the past' });
    }
    await db.updateAssignment(id, { title, maxScore, deadline, testLink, allowFileUpload });
    
    // Notify students about assignment update
    try {
        const course = await db.getCourseById(courseId);
        const students = await db.getCourseRoster(courseId);
        for (const s of students) {
            await createNotif(s.id, 'assignment_updated', {
                assignmentTitle: title,
                courseName: course ? course.title : '',
                courseId
            });
        }
    } catch (e) { console.warn('[Notif] assignment/update:', e.message); }

    res.json({ ok: true });
});

app.post('/api/assignment/delete', requireRole('teacher', 'admin'), async (req, res) => {
    const isAdmin = req.session.user.role === 'admin';
    const asg = await db.getAssignmentById(req.body.id);
    if (asg && !isAdmin) {
        const isLecturer = await isLecturerOfCourse(req.session.user.id, asg.courseId);
        if (!isLecturer) return res.status(403).json({ error: 'Only a lecturer can delete assignments' });
    }
    await db.deleteAssignment(req.body.id);
    res.json({ ok: true });
});

// ============================================================
// API: GRADES
// ============================================================
app.post('/api/grades/save-all', requireRole('teacher'), async (req, res) => {
    const { courseId, updates } = req.body;
    // Both lecturer and practitioner can grade
    if (!await isTeacherOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Forbidden' });
    if (updates && updates.length > 0) {
        const courseAssignments = await db.getCourseAssignments(courseId);
        const course = await db.getCourseById(courseId);
        const teacher = req.session.user;
        const cleanUpdates = updates.map(u => {
            const targetAsg = courseAssignments.find(a => a.id === u.assignmentId);
            let finalScore = u.score === '' ? null : parseFloat(u.score);
            if (targetAsg && finalScore !== null && finalScore > targetAsg.maxScore) finalScore = targetAsg.maxScore;
            if (finalScore !== null && finalScore < 0) finalScore = 0;
            return { studentId: u.studentId, assignmentId: u.assignmentId, score: finalScore, comment: u.comment || "", gradedBy: req.session.user.id };
        });
        const existingGrades = [];
        for (const u of cleanUpdates) {
            existingGrades.push(await Grade.findOne({ where: { studentId: u.studentId, assignmentId: u.assignmentId }, raw: true }));
        }

        await db.saveGradesBulk(cleanUpdates);

        // Send notifications
        try {
            for (let i = 0; i < cleanUpdates.length; i++) {
                const upd = cleanUpdates[i];
                const existing = existingGrades[i];
                const asg = courseAssignments.find(a => a.id === upd.assignmentId);
                if (!asg) continue;

                // Check for score change
                if (upd.score !== null) {
                    const scoreChanged = !existing || existing.score !== upd.score;
                    if (!existing || existing.score === null) {
                        await createNotif(upd.studentId, 'grade_added', {
                            teacherName: teacher.fullName,
                            assignmentTitle: asg.title,
                            score: upd.score,
                            maxScore: asg.maxScore,
                            courseName: course ? course.title : '',
                            courseId
                        });
                    } else if (scoreChanged) {
                        await createNotif(upd.studentId, 'grade_updated', {
                            teacherName: teacher.fullName,
                            assignmentTitle: asg.title,
                            score: upd.score,
                            maxScore: asg.maxScore,
                            courseName: course ? course.title : '',
                            courseId
                        });
                    }
                }

                // Check for comment change
                if (upd.comment && upd.comment.trim() !== '') {
                    const commentChanged = !existing || existing.comment !== upd.comment;
                    if (commentChanged) {
                        await createNotif(upd.studentId, 'new_comment', {
                            teacherName: teacher.fullName,
                            assignmentTitle: asg.title,
                            courseName: course ? course.title : '',
                            courseId,
                            commentPreview: upd.comment.length > 50 ? upd.comment.substring(0, 50) + '...' : upd.comment
                        });
                    }
                }
            }
        } catch (e) { console.warn('[Notif] grades/save-all:', e.message); }
    }
    res.json({ ok: true });
});

// ============================================================
// API: ATTESTATION
// ============================================================
app.get('/api/attestation', requireAuth, async (req, res) => {
    const user = req.session.user;
    if (user.role === 'student') {
        const rawCourses = await db.getStudentCourses(user.id);
        const activeCourses = rawCourses.filter(c => !c.isArchived);
        const myAttestations = await db.getStudentAttestations(user.id);
        const myGrades = await db.getStudentGradesBulk([user.id]);
        
        const courseIds = activeCourses.map(c => c.id);
        const allAssignments = await db.getCourseAssignmentsBulk(courseIds);

        const courses = activeCourses.map((c) => {
            const assignments = allAssignments.filter(a => a.courseId === c.id);
            const attRecord = myAttestations.find(a => a.courseId === c.id);
            const autoAtt1 = calculateStatus(c.att1Settings, myGrades, assignments);
            const autoAtt2 = calculateStatus(c.att2Settings, myGrades, assignments);
            return {
                ...c, assignments,
                att1Status: (attRecord && attRecord.att1) || autoAtt1,
                att2Status: (attRecord && attRecord.att2) || autoAtt2,
                att1Cond: c.att1Cond || 'Умови не визначені',
                att2Cond: c.att2Cond || 'Умови не визначені'
            };
        });
        res.json({ courses });
    } else if (user.role === 'teacher') {
        const ctRecords = await CourseTeacher.findAll({ where: { teacherId: user.id }, raw: true });
        const courseIds = ctRecords.map(ct => ct.courseId);
        const rawCourses = courseIds.length > 0 ? await db.getCoursesByIds(courseIds) : [];
        const activeCourses = rawCourses.filter(c => !c.isArchived);
        
        const activeCourseIds = activeCourses.map(c => c.id);
        const allAssignments = await db.getCourseAssignmentsBulk(activeCourseIds);

        const courses = activeCourses.map((c) => {
            const assignments = allAssignments.filter(a => a.courseId === c.id);
            return { ...c, assignments, att1Settings: c.att1Settings || { mode: 'none' }, att2Settings: c.att2Settings || { mode: 'none' } };
        });
        res.json({ courses });
    } else {
        res.status(403).json({ error: 'Forbidden' });
    }
});

app.post('/api/attestation/settings', requireRole('teacher', 'admin'), async (req, res) => {
    const { courseId } = req.body;
    const isAdmin = req.session.user.role === 'admin';
    if (!isAdmin && !await isLecturerOfCourse(req.session.user.id, courseId)) {
        return res.status(403).json({ error: 'Only a lecturer can change attestation settings' });
    }
    
    const course = await db.getCourseById(courseId);
    if (!course) return res.status(404).json({ error: 'Course not found' });
    const isLocked = course.attestationsLocked || (course.createdAt && (Date.now() - new Date(course.createdAt)) > 21 * 24 * 60 * 60 * 1000);
    if (isLocked && !isAdmin) return res.status(403).json({ error: 'Attestation settings are locked.' });

    const processAttestationData = (prefix, body) => {
        const mode = body[`${prefix}_mode`];
        let value = '', logic = '', textCondition = '';
        if (mode === 'none') { textCondition = 'Not required'; }
        else if (mode === 'score') { value = body[`${prefix}_score_val`]; textCondition = `Min score: ${value}`; }
        else if (mode === 'list') {
            const rawList = body[`${prefix}_list_val`];
            const list = Array.isArray(rawList) ? rawList : (rawList ? [rawList] : []);
            value = list; textCondition = `Complete required assignments (${list.length})`;
        } else if (mode === 'mixed') {
            const scoreVal = body[`${prefix}_score_val`];
            const rawList = body[`${prefix}_list_val`];
            const list = Array.isArray(rawList) ? rawList : (rawList ? [rawList] : []);
            logic = body[`${prefix}_logic`];
            value = { score: scoreVal, list };
            const logicText = logic === 'AND' ? 'AND' : 'OR';
            textCondition = `Score ${scoreVal} ${logicText} Assignments (${list.length})`;
        }
        return { settings: { mode, value, logic }, text: textCondition };
    };
    const att1 = processAttestationData('att1', req.body);
    const att2 = processAttestationData('att2', req.body);
    await db.updateCourseAttestationSettings(courseId, { att1Cond: att1.text, att1Settings: att1.settings, att2Cond: att2.text, att2Settings: att2.settings });
    res.json({ ok: true });
});

app.post('/api/attestation/lock', requireRole('teacher'), async (req, res) => {
    const { courseId } = req.body;
    if (!await isLecturerOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Forbidden' });
    const { Course: CourseModel } = require('./models');
    await CourseModel.update({ attestationsLocked: true }, { where: { id: courseId } });
    res.json({ ok: true });
});

app.get('/api/attestation/manual/:courseId', requireRole('teacher'), async (req, res) => {
    const courseId = req.params.courseId;
    const course = await db.getCourseById(courseId);
    if (!await isTeacherOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Forbidden' });
    const students = await db.getCourseRoster(courseId);
    const attestations = await db.getAttestationsByCourse(courseId);
    const assignments = await db.getCourseAssignments(courseId);
    const studentIds = students.map(s => s.id);
    const allGrades = await db.getStudentGradesBulk(studentIds);
    const roster = students.map((s) => {
        const att = attestations.find(a => a.studentId === s.id);
        const sGrades = allGrades.filter(g => g.studentId === s.id);
        const autoAtt1 = calculateStatus(course.att1Settings, sGrades, assignments);
        const autoAtt2 = calculateStatus(course.att2Settings, sGrades, assignments);
        return { ...sanitizeUser(s), att1: (att && att.att1) || autoAtt1, att2: (att && att.att2) || autoAtt2 };
    });
    res.json({ course, roster });
});

app.post('/api/attestation/save-manual', requireRole('teacher'), async (req, res) => {
    const { courseId, updates } = req.body;
    // Both lecturer and practitioner can save manual attestations
    if (!await isTeacherOfCourse(req.session.user.id, courseId)) return res.status(403).json({ error: 'Forbidden' });
    await db.saveAttestationsBulk(courseId, updates);
    // Notify each affected student
    try {
        const course = await db.getCourseById(courseId);
        if (course && updates) {
            for (const upd of updates) {
                await createNotif(upd.studentId, 'attestation_manual', {
                    courseName: course.title,
                    courseId
                });
            }
        }
    } catch (e) { console.warn('[Notif] attestation/save-manual:', e.message); }
    res.json({ ok: true });
});

// ============================================================
// API: SETTINGS
// ============================================================
app.post('/api/settings/email/request-code', requireAuth, async (req, res) => {
    const { email } = req.body;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Некоректний формат пошти (наприклад: example@gmail.com або @lll.kpi.ua)' });
    }
    if (email === req.session.user.email) {
        return res.status(400).json({ error: 'Нова пошта збігається з вашою поточною' });
    }
    const existingUser = await db.getUserByEmail(email);
    if (existingUser && existingUser.id !== req.session.user.id) return res.status(400).json({ error: 'Пошта зайнята' });
    
    const code = randomInt(100000, 1000000).toString();
    const expires = new Date(Date.now() + 15 * 60000); // 15 mins

    await db.updateUser(req.session.user.id, {
        pendingEmail: email,
        emailVerificationCode: code,
        emailVerificationExpires: expires
    });

    try {
        await transporter.sendMail({
            from: `"KPI LMS" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Підтвердження нової пошти – KPI LMS',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                    <h2 style="color: #2c3e50; text-align: center;">Код підтвердження</h2>
                    <p style="color: #555; line-height: 1.6; text-align: center;">Ваш 6-значний код для прив'язки цієї пошти до акаунта:</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <span style="background-color: #f1f3f5; color: #2c3e50; padding: 15px 30px; border-radius: 8px; font-weight: bold; font-size: 32px; letter-spacing: 5px;">${code}</span>
                    </div>
                    <p style="color: #7f8c8d; font-size: 0.9em; text-align: center;">Цей код дійсний протягом 15 хвилин.</p>
                </div>
            `
        });
        res.json({ message: 'Код підтвердження надіслано на нову пошту' });
    } catch (err) {
        console.error('Email error:', err);
        res.status(500).json({ error: 'Помилка відправки листа з кодом.' });
    }
});

app.post('/api/settings/email/verify-code', requireAuth, async (req, res) => {
    const { code } = req.body;
    const user = await db.getUserById(req.session.user.id);
    
    if (!user.emailVerificationCode || !user.emailVerificationExpires) {
        return res.status(400).json({ error: 'Немає активних запитів на підтвердження.' });
    }
    if (new Date() > new Date(user.emailVerificationExpires)) {
        return res.status(400).json({ error: 'Час дії коду минув. Відправте запит ще раз.' });
    }
    if (user.emailVerificationCode !== code.toString().trim()) {
        return res.status(400).json({ error: 'Невірний код. Спробуйте ще раз.' });
    }

    const updatedUser = await db.updateUser(user.id, { 
        email: user.pendingEmail,
        pendingEmail: null,
        emailVerificationCode: null,
        emailVerificationExpires: null
    });
    const safeUser = sanitizeUser(updatedUser);
    req.session.user = safeUser;
    res.json({ user: safeUser });
});

app.post('/api/settings/password', requireAuth, async (req, res) => {
    const { oldPassword, newPassword, confirmPassword } = req.body;
    // Verify old password
    const fullUser = await db.getUserByCredentials(req.session.user.username, oldPassword);
    if (!fullUser) return res.status(400).json({ error: 'Старий пароль невірний' });
    if (newPassword !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match' });
    const isSamePassword = await db.checkPasswordMatch(req.session.user.id, newPassword);
    if (isSamePassword) return res.status(400).json({ error: 'Новий пароль не може збігатися з поточним' });
    const updatedUser = await db.updateUser(req.session.user.id, { password: newPassword });
    const safeUser = sanitizeUser(updatedUser);
    req.session.user = safeUser;
    res.json({ user: safeUser });
});

// ============================================================
// API: ADMIN
// ============================================================
app.get('/api/admin/stats', requireRole('admin'), async (req, res) => {
    const users = await db.getAllUsers();
    const courses = await db.getAllCourses();
    const students = users.filter(u => u.role === 'student');
    const teachers = users.filter(u => u.role === 'teacher');
    const uploadsDir = path.join(__dirname, 'uploads');
    const fileCount = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0;
    res.json({
        studentCount: students.length,
        teacherCount: teachers.length,
        courseCount: courses.length,
        fileCount
    });
});

app.get('/api/admin/courses', requireRole('admin'), async (req, res) => {
    const courses = await db.getAllCourses();
    const result = await Promise.all(courses.map(async c => {
        const roster = await db.getCourseRoster(c.id);
        const assignments = await db.getCourseAssignments(c.id);
        return { ...c, studentCount: roster.length, assignmentCount: assignments.length };
    }));
    res.json(result);
});

app.post('/api/admin/update-user', requireRole('admin'), async (req, res) => {
    const { id, fullName, email, role, groupName } = req.body;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Некоректний формат пошти' });
    }
    if (!id || !fullName || !role) return res.status(400).json({ error: 'Не вистачає обов’язкових полів' });
    const updatedUser = await db.updateUser(id, { fullName, email: email || null, role, groupName: groupName || null });
    res.json({ user: sanitizeUser(updatedUser) });
});

app.post('/api/admin/reset-user-password', requireRole('admin'), async (req, res) => {
    const { id, newPassword } = req.body;
    if (!newPassword || newPassword.length < 4) return res.status(400).json({ error: 'Пароль має бути мінімум 4 символи' });
    await db.updateUser(id, { password: newPassword });
    res.json({ ok: true });
});

app.delete('/api/admin/courses/:id', requireRole('admin'), async (req, res) => {
    const courseId = req.params.id;
    const assignments = await db.getCourseAssignments(courseId);
    const asgIds = assignments.map(a => a.id);
    if (asgIds.length > 0) {
        await Submission.destroy({ where: { assignmentId: asgIds } });
        await Grade.destroy({ where: { assignmentId: asgIds } });
        await AssignmentModel.destroy({ where: { courseId } });
    }
    await CourseTeacher.destroy({ where: { courseId } });
    await Enrollment.destroy({ where: { courseId } });
    await Attestation.destroy({ where: { courseId } });
    const { Course: CourseModel } = require('./models');
    await CourseModel.destroy({ where: { id: courseId } });
    res.json({ ok: true });
});

app.post('/api/admin/create-user', requireRole('admin'), async (req, res) => {
    let { email, username, role, fullName, groupName } = req.body;
    if (email && email.trim() === '') email = null;
    if (groupName && groupName.trim() === '') groupName = null;

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Некоректний формат пошти (наприклад: example@gmail.com або @lll.kpi.ua)' });
    }
    
    // Check for existing user to give a better error message
    const existing = await UserModel.findOne({ where: { username } });
    if (existing) return res.status(400).json({ error: 'Користувач з таким логіном вже існує' });
    
    const userData = { ...req.body, email: email || null, groupName: groupName || null };
    await db.createUser(userData);
    log('ADMIN_CREATE_USER', `Created user @${username} (${role}) — "${fullName}"`, req.session.user);
    res.json({ ok: true });
});

// Admin Server Settings API
app.get('/api/admin/settings', requireRole('admin'), (req, res) => {
    res.json(getSettings());
});

app.post('/api/admin/settings', requireRole('admin'), (req, res) => {
    const updated = updateSettings(req.body);
    log('ADMIN_UPDATE_SETTINGS', `Updated server settings: ${JSON.stringify(updated)}`, req.session.user);
    res.json(updated);
});

app.post('/api/admin/delete-user', requireRole('admin'), async (req, res) => {
    const allUsers = await db.getAllUsers();
    const target = allUsers.find(u => u.id === req.body.id);
    await db.deleteUser(req.body.id);
    log('ADMIN_DELETE_USER', `Deleted user @${target?.username || req.body.id} (${target?.role || '?'}) — "${target?.fullName || '?'}"`, req.session.user);
    res.json({ ok: true });
});

// --- Bulk Student Import (Excel) ---
// Multer config: save file ONLY in memory
const importUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.post('/api/admin/import-students', requireRole('admin'), importUpload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Файл не завантажено' });
    const ext = req.file.originalname.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'docx', 'pdf'].includes(ext)) {
        return res.status(400).json({ error: 'Підтримуються лише .xlsx, .xls, .docx та .pdf файли' });
    }
    try {
        const { created, failed, credentials } = await importStudents(req.file.buffer, ext, db);
        if (credentials.length === 0) {
            return res.status(400).json({ error: 'Студентів не знайдено. Перевірте структуру файлу.', details: failed });
        }
        // Generate DOCX in memory and send immediately
        const docBuffer = await generateZip(credentials);
        const filename = `credentials_${new Date().toISOString().slice(0,10)}.zip`;
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Import-Created', created);
        res.setHeader('X-Import-Failed', failed.length);
        res.send(docBuffer);
    } catch (err) {
        console.error('[Import] Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- Admin Course Creation ---
app.post('/api/admin/create-advanced-course', requireRole('admin'), importUpload.single('file'), async (req, res) => {
    try {
        const { title, lecturerId } = req.body;
        
        let practitioners = [];
        let groups = [];
        try { if (req.body.practitioners) practitioners = JSON.parse(req.body.practitioners); } catch {}
        try { if (req.body.groups) groups = JSON.parse(req.body.groups); } catch {}

        if (!title || !lecturerId) {
            return res.status(400).json({ error: 'Не заповнені обовʼязкові поля (Назва, Лектор)' });
        }
        
        const joinCode = Array.from({length: 8}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 62))).join('');

        const result = await db.createCourse({ title, joinCode, teacherId: lecturerId, description: '' });
        if (!result) return res.status(400).json({ error: 'Курс із таким кодом вже існує' });

        await CourseTeacher.create({ courseId: result.id, teacherId: lecturerId, role: 'lecturer' });

        if (Array.isArray(practitioners)) {
            for (const pId of practitioners) {
                const p = await db.getUserById(pId);
                if (p && p.role === 'teacher') {
                    await CourseTeacher.findOrCreate({
                        where: { courseId: result.id, teacherId: pId },
                        defaults: { role: 'practitioner' }
                    });
                }
            }
        }

        let enrolledCount = 0;
        let notFoundNames = [];
        const allUsers = await db.getAllUsers();

        if (Array.isArray(groups) && groups.length > 0) {
            const studentsInGroups = allUsers.filter(u => u.role === 'student' && groups.includes(u.groupName));
            for (const s of studentsInGroups) {
                const added = await db.joinCourse(s.id, joinCode);
                if (added) enrolledCount++;
            }
        }

        if (req.file) {
            const ext = req.file.originalname.split('.').pop().toLowerCase();
            if (ext !== 'docx' && ext !== 'pdf' && ext !== 'xlsx' && ext !== 'xls') {
                return res.status(400).json({ error: 'Файл зі списком має бути у форматі .docx, .pdf, .xlsx або .xls' });
            }
            
            let namesList = [];
            if (ext === 'pdf') {
                const groups = await parsePdfStudentList(req.file.buffer);
                groups.forEach(g => namesList.push(...g.students));
            } else if (ext === 'xlsx' || ext === 'xls') {
                const groups = await parseExcel(req.file.buffer);
                groups.forEach(g => namesList.push(...g.students));
            } else {
                namesList = await parseDocxStudentList(req.file.buffer);
            }

            for (const name of namesList) {
                const safeName = name.toLowerCase().replace(/['`]/g, '’');
                const student = allUsers.find(u => 
                    u.role === 'student' && 
                    u.fullName.toLowerCase().replace(/['`]/g, '’') === safeName
                );
                
                if (student) {
                    const added = await db.joinCourse(student.id, joinCode);
                    if (added) enrolledCount++;
                } else {
                    notFoundNames.push(name);
                }
            }
        }

        res.json({ ok: true, enrolledCount, notFoundNames });
    } catch (err) {
        console.error('[Create Advanced Course] Error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/admin/courses/:id/update', requireRole('admin'), async (req, res) => {
    try {
        const { title, joinCode, isArchived, lecturerId } = req.body;
        const oldCourses = await db.getAllCourses();
        const oldCourse = oldCourses.find(c => String(c.id) === String(req.params.id));
        
        // Automatically set archivedAt when status changes
        const archiveUpdate = {};
        if (isArchived !== undefined && !!oldCourse?.isArchived !== !!isArchived) {
            archiveUpdate.archivedAt = isArchived ? new Date() : null;
        }
        await db.updateCourse(req.params.id, { title, joinCode, isArchived, ...archiveUpdate });

        // Log archive/unarchive separately
        if (oldCourse && isArchived !== undefined && !!oldCourse.isArchived !== !!isArchived) {
            const action = isArchived ? 'ADMIN_ARCHIVE_COURSE' : 'ADMIN_UNARCHIVE_COURSE';
            log(action, `${isArchived ? 'Archived' : 'Unarchived'} course "${title || oldCourse.title}"`, req.session.user);
            // Notify students and teachers
            try {
                const courseId = req.params.id;
                const courseName = title || oldCourse.title;
                const notifType = isArchived ? 'course_archived' : 'course_unarchived';
                const notifData = { courseName, courseId };
                const roster = await db.getCourseRoster(courseId);
                const courseTeachers = await CourseTeacher.findAll({ where: { courseId }, raw: true });
                for (const student of roster) {
                    await createNotif(student.id, notifType, notifData);
                }
                for (const ct of courseTeachers) {
                    await createNotif(ct.teacherId, notifType, notifData);
                }
            } catch (e) {
                console.error('[Notif] Admin archive notif error:', e.message);
            }
        } else if (oldCourse) {
            log('ADMIN_UPDATE_COURSE', `Updated course "${title || oldCourse.title}" (id=${req.params.id})`, req.session.user);
        }
        
        if (lecturerId) {
            const existingLecturer = await CourseTeacher.findOne({ where: { courseId: req.params.id, role: 'lecturer' } });
            if (existingLecturer && existingLecturer.teacherId !== lecturerId) {
                await existingLecturer.destroy();
                await CourseTeacher.create({ courseId: req.params.id, teacherId: lecturerId, role: 'lecturer' });
                await CourseTeacher.destroy({ where: { courseId: req.params.id, teacherId: lecturerId, role: 'practitioner' } });
            } else if (!existingLecturer) {
                await CourseTeacher.create({ courseId: req.params.id, teacherId: lecturerId, role: 'lecturer' });
            }
        }

        if (req.body.practitioners) {
            const pracs = req.body.practitioners;
            await CourseTeacher.destroy({ where: { courseId: req.params.id, role: 'practitioner' } });
            for (let pid of pracs) {
                if (pid !== lecturerId) {
                    await CourseTeacher.create({ courseId: req.params.id, teacherId: pid, role: 'practitioner' });
                }
            }
        }

        if (req.body.students) {
            const studentIds = req.body.students;
            await Enrollment.destroy({ where: { courseId: req.params.id } });
            for (let sid of studentIds) {
                await Enrollment.create({ courseId: req.params.id, studentId: sid });
            }
            log('ADMIN_UPDATE_ROSTER', `Set ${studentIds.length} students for course "${title}" (id=${req.params.id})`, req.session.user);
        }

        res.json({ ok: true });
    } catch (err) {
        console.error('[Admin Update Course] Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- Add Students to Course ---
app.post('/api/admin/courses/:id/add-students', requireRole('admin'), importUpload.single('file'), async (req, res) => {
    try {
        const courseId = req.params.id;
        const course = await db.getCourseById(courseId);
        if (!course) return res.status(404).json({ error: 'Course not found' });

        let groups = [];
        try { if (req.body.groups) groups = JSON.parse(req.body.groups); } catch {}

        const allUsers = await db.getAllUsers();
        let enrolledCount = 0;
        let notFoundNames = [];

        // Enroll by groups
        if (Array.isArray(groups) && groups.length > 0) {
            const studentsInGroups = allUsers.filter(u => u.role === 'student' && groups.includes(u.groupName));
            for (const s of studentsInGroups) {
                const added = await db.joinCourse(s.id, course.joinCode);
                if (added) enrolledCount++;
            }
        }

        // Enroll by file (list of names)
        if (req.file) {
            const ext = req.file.originalname.split('.').pop().toLowerCase();
            if (!['docx', 'pdf', 'xlsx', 'xls'].includes(ext)) {
                return res.status(400).json({ error: 'Файл зі списком має бути у форматі .docx, .pdf, .xlsx або .xls' });
            }
            let namesList = [];
            if (ext === 'pdf') {
                const parsed = await parsePdfStudentList(req.file.buffer);
                parsed.forEach(g => namesList.push(...g.students));
            } else if (ext === 'xlsx' || ext === 'xls') {
                const parsed = await parseExcel(req.file.buffer);
                parsed.forEach(g => namesList.push(...g.students));
            } else {
                namesList = await parseDocxStudentList(req.file.buffer);
            }
            for (const name of namesList) {
                const safeName = name.toLowerCase().replace(/['`]/g, '\u2019');
                const student = allUsers.find(u =>
                    u.role === 'student' &&
                    u.fullName.toLowerCase().replace(/['`]/g, '\u2019') === safeName
                );
                if (student) {
                    const added = await db.joinCourse(student.id, course.joinCode);
                    if (added) enrolledCount++;
                } else {
                    notFoundNames.push(name);
                }
            }
        }

        log('ADMIN_ADD_STUDENTS', `Added ${enrolledCount} students to course "${course.title}" (id=${courseId})`, req.session.user);
        res.json({ ok: true, enrolledCount, notFoundNames });
    } catch (err) {
        console.error('[Admin Add Students] Error:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- Groups List ---
app.get('/api/admin/groups', requireRole('admin'), async (req, res) => {
    const users = await db.getAllUsers();
    const groupMap = {};
    for (const u of users) {
        if (u.role === 'student' && u.groupName) {
            const g = u.groupName.trim();
            if (!groupMap[g]) groupMap[g] = 0;
            groupMap[g]++;
        }
    }
    const groups = Object.entries(groupMap)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
    res.json(groups);
});

// --- Delete Entire Group ---
app.delete('/api/admin/groups/:groupName', requireRole('admin'), async (req, res) => {
    const groupName = decodeURIComponent(req.params.groupName);
    const users = await db.getAllUsers();
    const toDelete = users.filter(u => u.role === 'student' && u.groupName === groupName);
    for (const u of toDelete) {
        await db.deleteUser(u.id);
    }
    log('ADMIN_DELETE_GROUP', `Deleted group "${groupName}" with ${toDelete.length} students`, req.session.user);
    res.json({ deleted: toDelete.length, groupName });
});

// --- Activity Logs ---
app.get('/api/admin/logs', requireRole('admin'), (req, res) => {
    const limit = parseInt(req.query.limit) || 200;
    res.json(readLogs(limit));
});

// ============================================================
// API: STATS
// ============================================================
let cachedTopGroups = null;
let lastCacheTime = 0;
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour

app.get('/api/stats/top-groups', async (req, res) => {
    if (cachedTopGroups && Date.now() - lastCacheTime < CACHE_DURATION) {
        return res.json(cachedTopGroups);
    }
    
    const users = await db.getAllUsers();
    const students = users.filter(u => u.role === 'student' && u.groupName);
    if (students.length === 0) return res.json([]);

    const grades = await Grade.findAll({ raw: true });
    const assignments = await AssignmentModel.findAll({ raw: true });

    const studentAverages = {};
    grades.forEach(g => {
        if (g.score === null) return;
        const asg = assignments.find(a => a.id === g.assignmentId);
        if (!asg || asg.maxScore <= 0) return;
        
        const pct = (parseFloat(g.score) / asg.maxScore) * 100;
        if (!studentAverages[g.studentId]) studentAverages[g.studentId] = { sum: 0, count: 0 };
        studentAverages[g.studentId].sum += pct;
        studentAverages[g.studentId].count += 1;
    });

    const groupAverages = {};
    students.forEach(s => {
        if (studentAverages[s.id] && studentAverages[s.id].count > 0) {
            const avg = studentAverages[s.id].sum / studentAverages[s.id].count;
            if (!groupAverages[s.groupName]) groupAverages[s.groupName] = { sum: 0, count: 0 };
            groupAverages[s.groupName].sum += avg;
            groupAverages[s.groupName].count += 1;
        }
    });

    const result = Object.keys(groupAverages).map(group => ({
        name: group,
        avgScore: Math.round(groupAverages[group].sum / groupAverages[group].count)
    })).sort((a, b) => b.avgScore - a.avgScore).slice(0, 10);

    cachedTopGroups = result;
    lastCacheTime = Date.now();
    res.json(result);
});

// ============================================================
// API: STUDENT VIEW
// ============================================================
app.get('/api/students/:id', async (req, res) => {
    const studentId = req.params.id;
    const users = await db.getAllUsers();
    const student = users.find(u => u.id === studentId && u.role === 'student');
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const rawCourses = await db.getStudentCourses(studentId);
    const mySubmissions = await Submission.findAll({ where: { studentId }, raw: true });
    let timeliness = { onTime: 0, late: 0, missing: 0 };

    const courses = await Promise.all(rawCourses.map(async (c) => {
        const teacher = users.find(u => u.id === c.teacherId);
        const assignments = await db.getCourseAssignments(c.id);
        const myGrades = await db.getStudentGrades(studentId);
        let totalScore = 0, totalMax = 0;
        const isAllCompleted = assignments.length > 0 && assignments.every(a => myGrades.some(g => g.assignmentId === a.id));
        const assignmentDetails = assignments.map(a => {
            const grade = myGrades.find(g => g.assignmentId === a.id);
            const score = grade && grade.score !== null ? parseFloat(grade.score) : 0;
            totalScore += score; totalMax += parseInt(a.maxScore);
            
            // Timeliness calc
            const sub = mySubmissions.find(s => s.assignmentId === a.id);
            if (sub) {
                if (!a.deadline) timeliness.onTime++;
                else {
                    const ddl = new Date(a.deadline); ddl.setHours(23, 59, 59, 999);
                    if (new Date(sub.createdAt) <= ddl) timeliness.onTime++;
                    else timeliness.late++;
                }
            } else if (a.deadline) {
                const ddl = new Date(a.deadline); ddl.setHours(23, 59, 59, 999);
                if (new Date() > ddl) timeliness.missing++;
            }
            
            return { title: a.title, deadline: a.deadline, score, maxScore: a.maxScore };
        });
        if (totalScore > 100) totalScore = 100;
        if (totalMax > 100) totalMax = 100;
        return { id: c.id, title: c.title, teacherName: teacher ? teacher.fullName : 'Unknown', totalScore, totalMax, isAllCompleted, isArchived: c.isArchived, assignmentDetails };
    }));

    res.json({ student: sanitizeUser(student), courses, timeliness });
});

// ============================================================
// API: SUBMISSIONS
// ============================================================
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const upload = multer({ dest: UPLOADS_DIR });

// Student submits file
app.post('/api/submissions/upload', requireRole('student'), upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    // Check file size against server settings
    const settings = getSettings();
    if (req.file.size > settings.maxFileSizeMB * 1024 * 1024) {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: `Файл завеликий! Максимум ${settings.maxFileSizeMB} МБ.` });
    }

    if (req.file.mimetype !== 'application/pdf') {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Тільки PDF файли дозволені!' });
    }

    const { assignmentId, assignmentTitle } = req.body;
    try {
        const assignment = await AssignmentModel.findByPk(assignmentId);
        if (!assignment) return res.status(404).json({ error: 'Завдання не знайдено' });

        const course = await CourseModel.findByPk(assignment.courseId);
        if (course && course.isArchived) {
            return res.status(403).json({ error: 'Курс знаходиться в архіві. Здача заблокована.' });
        }

        if (assignment.allowFileUpload === false) {
            if (req.file.path) fs.unlinkSync(req.file.path);
            return res.status(403).json({ error: 'Завантаження файлів для цього завдання вимкнено викладачем.' });
        }

        const grade = await Grade.findOne({ where: { studentId: req.session.user.id, assignmentId } });
        if (grade && grade.score !== null) {
            return res.status(403).json({ error: 'Робота вже оцінена. Здача заблокована. Зверніться до викладача для перездачі.' });
        }

        // Check if submission already exists
        const existing = await Submission.findOne({
            where: { studentId: req.session.user.id, assignmentId }
        });
        if (existing) {
            // Delete old file
            const oldPath = path.join(UPLOADS_DIR, existing.driveFileId);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            await existing.destroy();
        }

        const fileId = req.file.filename; // multer already saved it

        const newSub = await Submission.create({
            id: uuidv4(),
            studentId: req.session.user.id,
            assignmentId,
            driveFileId: fileId,
            fileName: req.file.originalname,
            mimeType: req.file.mimetype
        });

        // Notify all teachers of this course
        try {
            const courseTeachers = await CourseTeacher.findAll({ where: { courseId: assignment.courseId }, raw: true });
            const student = req.session.user;
            for (const ct of courseTeachers) {
                await createNotif(ct.teacherId, 'submission_uploaded', {
                    studentName: student.fullName,
                    assignmentTitle: assignmentTitle || assignment.title,
                    courseName: course ? course.title : '',
                    courseId: assignment.courseId,
                    submissionId: newSub.id
                });
            }
        } catch (e) { console.warn('[Notif] submissions/upload:', e.message); }

        res.json({ ok: true, viewUrl: `/api/submissions/download/${newSub.id}`, fileName: req.file.originalname });
    } catch (err) {
        console.error('[Submission] Upload error:', err);
        res.status(500).json({ error: 'Upload failed: ' + err.message });
    }
});

app.get('/api/submissions/download/:id', requireAuth, async (req, res) => {
    const sub = await Submission.findByPk(req.params.id);
    if (!sub) return res.status(404).send('Не знайдено');
    
    if (req.session.user.role === 'student') {
        if (sub.studentId !== req.session.user.id) return res.status(403).send('Доступ заборонено');
    } else if (req.session.user.role === 'teacher') {
        const asg = await AssignmentModel.findByPk(sub.assignmentId);
        if (asg && !await isTeacherOfCourse(req.session.user.id, asg.courseId)) {
            return res.status(403).send('Доступ заборонено');
        }
    }

    // Serve inline
    const filePath = path.join(UPLOADS_DIR, sub.driveFileId);
    if (!fs.existsSync(filePath)) return res.status(404).send('Файл не знайдено на сервері');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(sub.fileName)}"`);
    fs.createReadStream(filePath).pipe(res);
});

// Delete own submission
app.delete('/api/submissions/:id', requireRole('student'), async (req, res) => {
    const sub = await Submission.findByPk(req.params.id);
    if (!sub || sub.studentId !== req.session.user.id) return res.status(403).json({ error: 'Forbidden' });
    
    const assignment = await AssignmentModel.findByPk(sub.assignmentId);
    if (assignment) {
        const course = await CourseModel.findByPk(assignment.courseId);
        if (course && course.isArchived) {
            return res.status(403).json({ error: 'Курс знаходиться в архіві. Відкликання заблоковано.' });
        }
    }

    const grade = await Grade.findOne({ where: { studentId: req.session.user.id, assignmentId: sub.assignmentId } });
    if (grade && grade.score !== null) {
        return res.status(403).json({ error: 'Робота вже оцінена. Відкликання заблоковано.' });
    }

    const filePath = path.join(UPLOADS_DIR, sub.driveFileId);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    
    await sub.destroy();
    res.json({ ok: true });
});

// Get submissions for assignment (Teacher)
app.get('/api/submissions/assignment/:assignmentId', requireRole('teacher'), async (req, res) => {
    const subs = await Submission.findAll({
        where: { assignmentId: req.params.assignmentId },
        raw: true
    });
    const users = await db.getAllUsers();
    const result = subs.map(s => {
        const student = users.find(u => u.id === s.studentId);
        return {
            ...s,
            studentName: student ? student.fullName : 'Unknown',
            groupName: student ? student.groupName : '',
            viewUrl: `/api/submissions/download/${s.id}`
        };
    });
    res.json(result);
});

// Get own submissions (Student)
app.get('/api/submissions/my', requireRole('student'), async (req, res) => {
    const subs = await Submission.findAll({
        where: { studentId: req.session.user.id },
        raw: true
    });
    const result = subs.map(s => ({ ...s, viewUrl: `/api/submissions/download/${s.id}` }));
    res.json(result);
});

// ============================================================
// API: TICKETS (FEEDBACK)
// ============================================================

app.post('/api/tickets', requireAuth, upload.single('screenshot'), async (req, res) => {
    try {
        const { topic, message } = req.body;
        if (!topic || !message) return res.status(400).json({ error: 'Тема та повідомлення обовʼязкові' });
        
        let screenshot = null;
        if (req.file) {
            screenshot = req.file.filename;
        }

        const ticket = await Ticket.create({
            userId: req.session.user.id,
            topic,
            message,
            screenshot,
            status: 'open'
        });

        log('TICKET_CREATED', `Створено звернення #${ticket.id}: "${topic}"`, req.session.user);

        // Notify admins
        try {
            const admins = await UserModel.findAll({ where: { role: 'admin' }, raw: true });
            for (const adm of admins) {
                await createNotif(adm.id, 'new_ticket_created', {
                    ticketId: ticket.id,
                    ticketSubject: topic,
                    authorName: req.session.user.fullName
                });
            }
        } catch(e) { console.warn('[Notif] tickets/create:', e.message); }

        res.json({ ok: true, ticket });
    } catch (e) {
        log('ERROR', 'Ticket creation error', null, e);
        res.status(500).json({ error: 'Помилка створення звернення' });
    }
});

app.get('/api/admin/tickets', requireRole('admin'), async (req, res) => {
    try {
        const tickets = await Ticket.findAll({
            include: [
                { model: UserModel, as: 'author', attributes: ['id', 'fullName', 'username', 'role'] },
                { model: UserModel, as: 'assignee', attributes: ['id', 'fullName', 'username'] }
            ],
            order: [['createdAt', 'DESC']]
        });
        res.json(tickets);
    } catch (e) {
        res.status(500).json({ error: 'Помилка завантаження звернень' });
    }
});

app.patch('/api/admin/tickets/:id/status', requireRole('admin'), async (req, res) => {
    try {
        const { status } = req.body;
        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Звернення не знайдено' });

        if (status === 'in_progress') {
            if (ticket.assignedTo && ticket.assignedTo !== req.session.user.id) {
                return res.status(400).json({ error: 'Це звернення вже взято в роботу іншим адміністратором' });
            }
            await ticket.update({ status, assignedTo: req.session.user.id });
            log('TICKET_UPDATED', `Взято в роботу звернення #${ticket.id}`, req.session.user);
        } else if (status === 'resolved') {
            if (ticket.assignedTo && ticket.assignedTo !== req.session.user.id) {
                return res.status(400).json({ error: 'Тільки призначений адміністратор може закрити звернення' });
            }
            await ticket.update({ status });
            log('TICKET_UPDATED', `Закрито звернення #${ticket.id}`, req.session.user);
            // Notify ticket author
            try {
                await createNotif(ticket.userId, 'ticket_resolved', {
                    ticketId: ticket.id,
                    ticketSubject: ticket.topic,
                    status: 'resolved'
                });
            } catch (e) { console.warn('[Notif] tickets/resolve:', e.message); }
        } else if (status === 'open') {
             await ticket.update({ status, assignedTo: null });
             log('TICKET_UPDATED', `Повторно відкрито звернення #${ticket.id}`, req.session.user);
        }

        const updated = await Ticket.findByPk(req.params.id, {
            include: [
                { model: UserModel, as: 'author', attributes: ['id', 'fullName', 'username', 'role'] },
                { model: UserModel, as: 'assignee', attributes: ['id', 'fullName', 'username'] }
            ]
        });

        res.json(updated);
    } catch (e) {
        res.status(500).json({ error: 'Помилка оновлення статусу' });
    }
});

app.get('/api/tickets/image/:filename', requireRole('admin'), (req, res) => {
    const filename = req.params.filename;
    // basic sanitization to prevent directory traversal
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
        return res.status(400).send('Invalid filename');
    }
    const filePath = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('Image not found');
    }
});

// ============================================================
// API: NOTIFICATIONS
// ============================================================
app.get('/api/notifications', requireAuth, async (req, res) => {
    try {
        const notifications = await Notification.findAll({
            where: { userId: req.session.user.id },
            order: [['createdAt', 'DESC']],
            limit: 100
        });
        res.json(notifications);
    } catch (e) {
        res.status(500).json({ error: 'Помилка отримання сповіщень' });
    }
});

app.post('/api/notifications/read/:id', requireAuth, async (req, res) => {
    try {
        const notif = await Notification.findOne({
            where: { id: req.params.id, userId: req.session.user.id }
        });
        if (!notif) return res.status(404).json({ error: 'Not found' });
        await notif.update({ isRead: true });
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ error: 'Помилка' });
    }
});

app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
    try {
        await Notification.update(
            { isRead: true },
            { where: { userId: req.session.user.id, isRead: false } }
        );
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ error: 'Помилка' });
    }
});

// ============================================================
// Serve React build in production
// ============================================================
app.use(express.static(path.join(__dirname, 'client', 'dist')));
app.get('*', (req, res) => {
    // Only serve index.html for non-API routes
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, 'client', 'dist', 'index.html'));
    }
});

const { sequelize } = require('./models');
sequelize.sync(process.env.NODE_ENV !== 'production' ? { alter: true } : {}).then(async () => {
    await sessionStore.sync();
    console.log('Database synced');
    
    // Create default admin if DB is empty
    const adminCount = await UserModel.count();
    if (adminCount === 0) {
        await db.createUser({
            fullName: 'Administrator',
            username: 'admin',
            password: 'admin',
            role: 'admin',
            email: 'admin@admin.com'
        });
        console.log('Default admin created (admin:admin)');
    }

    // Deadline reminder background job (runs every 1 hour)
    setInterval(async () => {
        try {
            const now = new Date();
            const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
            
            const { Assignment, Notification, Submission } = require('./models');
            const { Op } = require('sequelize');
            
            const assignments = await Assignment.findAll({
                where: { deadline: { [Op.gt]: now, [Op.lte]: tomorrow } },
                raw: true
            });

            for (const asg of assignments) {
                const course = await db.getCourseById(asg.courseId);
                if (!course) continue;
                
                const roster = await db.getCourseRoster(asg.courseId);
                for (const student of roster) {
                    const sub = await Submission.findOne({ where: { studentId: student.id, assignmentId: asg.id } });
                    if (sub) continue; 
                    
                    const existingNotifs = await Notification.findAll({ 
                        where: { userId: student.id, type: 'deadline_reminder' },
                        raw: true
                    });
                    
                    const alreadySent = existingNotifs.some(n => {
                        const data = typeof n.data === 'string' ? JSON.parse(n.data) : n.data;
                        return data && data.assignmentId === asg.id;
                    });

                    if (!alreadySent) {
                        await createNotif(student.id, 'deadline_reminder', {
                            assignmentTitle: asg.title,
                            courseName: course.title,
                            courseId: course.id,
                            assignmentId: asg.id
                        });
                    }
                }
            }
        } catch (e) { console.error('[Notif] Deadline reminder job error:', e.message); }
    }, 60 * 60 * 1000);

    app.listen(PORT, () => console.log(`API Server running at http://localhost:${PORT}`));
});