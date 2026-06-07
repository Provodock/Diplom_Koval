import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import Skeleton from '../components/Skeleton';
import ConfirmModal from '../components/ConfirmModal';
import { useT } from '../context/useT';
import { AttestationColumn } from './Attestation';

// --- Mini Modal ---
function Modal({ show, onClose, title, children }) {
    useEffect(() => {
        if (show) document.body.style.overflow = 'hidden';
        else document.body.style.overflow = '';
        return () => { document.body.style.overflow = ''; };
    }, [show]);

    if (!show) return null;
    return (
        <div className="modal" style={{ display: 'block' }}
            onClick={e => { if (e.target.classList.contains('modal')) onClose(); }}>
            <div className="modal-content" style={{ maxWidth: 520 }}>
                <span className="close" onClick={onClose}>×</span>
                <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--ui-border)', paddingBottom: 12 }}>{title}</h3>
                {children}
            </div>
        </div>
    );
}

// --- Stat Card ---
function StatCard({ icon, label, value, color }) {
    return (
        <div style={{
            background: 'var(--card-bg)', borderRadius: 12, padding: '20px 25px',
            display: 'flex', alignItems: 'center', gap: 18,
            boxShadow: 'var(--shadow-soft)',
            borderLeft: `4px solid ${color}`, flex: 1, minWidth: 180,
            border: `1px solid var(--border-color)`,
            borderLeft: `4px solid ${color}`
        }}>
            <div style={{ fontSize: 36 }}>{icon}</div>
            <div>
                <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
                <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
            </div>
        </div>
    );
}

// --- Role badge ---
function RoleBadge({ role, t }) {
    const map = {
        student: { label: t?.roleBadgeStudent || 'Студент', bg: '#3498db' },
        teacher: { label: t?.roleBadgeTeacher || 'Викладач', bg: '#9b59b6' },
        admin:   { label: t?.roleBadgeAdmin   || 'Адмін',   bg: '#e74c3c' },
    };
    const r = map[role] || { label: role, bg: '#95a5a6' };
    return (
        <span style={{ background: r.bg, color: 'white', padding: '3px 10px', borderRadius: 20, fontSize: '0.8em', fontWeight: 600 }}>
            {r.label}
        </span>
    );
}

// ─── Auto-refresh ticker for logs ───────────────────────────────
function LogsAutoRefresh({ paused, onTick }) {
    useEffect(() => {
        if (paused) return;
        const id = setInterval(onTick, 1000);
        return () => clearInterval(id);
    }, [paused, onTick]);
    return null;
}

// ══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════
export default function Admin() {
    const { user } = useAuth();
    const t = useT();

    const [tab, setTab] = useState('users');
    const [stats, setStats] = useState(null);
    const [users, setUsers] = useState([]);
    const [courses, setCourses] = useState([]);
    const [groups, setGroups] = useState([]);
    const [logs, setLogs] = useState([]);
    const [logsPaused, setLogsPaused] = useState(false);

    // ── Search / filter ───
    const [userSearch, setUserSearch] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('all');
    const [groupSearch, setGroupSearch] = useState('');
    const [courseSearch, setCourseSearch] = useState('');

    // ── Edit modal ────────
    const [editModal, setEditModal] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [formErr, setFormErr] = useState('');
    const [formMsg, setFormMsg] = useState('');

    // ── Reset password modal ──
    const [resetModal, setResetModal] = useState(null);
    const [newPassword, setNewPassword] = useState('');

    // ── Bulk import ───────
    const [importFile, setImportFile] = useState(null);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState(null);
    const [importError, setImportError] = useState('');
    const [dragOver, setDragOver] = useState(false);

    // ── Advanced Course Create ──
    const [createCourseFile, setCreateCourseFile] = useState(null);
    const [creatingCourse, setCreatingCourse] = useState(false);
    const [createCourseResult, setCreateCourseResult] = useState(null);
    const [createCourseErr, setCreateCourseErr] = useState('');
    const [courseDragOver, setCourseDragOver] = useState(false);
    const [pracSearch, setPracSearch] = useState('');
    const [groupFilterSearch, setGroupFilterSearch] = useState('');
    const [serverSettings, setServerSettings] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [ticketSearch, setTicketSearch] = useState('');
    // Global confirm modal state
    const [confirm, setConfirm] = useState(null);
    
    // RESTORED STATES
    const [selectedPracs, setSelectedPracs] = useState([]);
    const [selectedCourseGroups, setSelectedCourseGroups] = useState([]);

    const [editCourseModal, setEditCourseModal] = useState(null);
    const [editCourseLecturerStr, setEditCourseLecturerStr] = useState('');

    const [attestationModal, setAttestationModal] = useState(null);
    const [attestationAssignments, setAttestationAssignments] = useState([]);
    const [editCoursePracs, setEditCoursePracs] = useState([]);
    const [editCourseStudents, setEditCourseStudents] = useState([]);
    const [pracEditSearch, setPracEditSearch] = useState('');
    const [studentEditSearch, setStudentEditSearch] = useState('');

    // ── Bulk add students to existing course ──
    const [addStudentsFile, setAddStudentsFile] = useState(null);
    const [addStudentsGroups, setAddStudentsGroups] = useState([]);
    const [addStudentsLoading, setAddStudentsLoading] = useState(false);
    const [addStudentsResult, setAddStudentsResult] = useState(null);
    const [addStudentsErr, setAddStudentsErr] = useState('');

    const togglePrac = (id) => setSelectedPracs(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    const toggleEditPrac = (id) => setEditCoursePracs(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    const toggleEditStudent = (id) => setEditCourseStudents(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
    const toggleCourseGroup = (name) => setSelectedCourseGroups(prev => prev.includes(name) ? prev.filter(g => g !== name) : [...prev, name]);


    // ── Loaders ───────────
    const loadLogs = useCallback(async () => {
        try {
            const res = await axios.get('/api/admin/logs?limit=300', { withCredentials: true });
            setLogs(res.data);
        } catch (_) {}
    }, []);

    const loadStats   = useCallback(() => axios.get('/api/admin/stats',   { withCredentials: true }).then(r => setStats(r.data)), []);
    const loadUsers   = useCallback(() => axios.get('/api/dashboard',     { withCredentials: true }).then(r => setUsers(r.data.allUsers || [])), []);
    const loadCourses = useCallback(() => axios.get('/api/admin/courses', { withCredentials: true }).then(r => setCourses(r.data)), []);
    const loadGroups  = useCallback(() => axios.get('/api/admin/groups',  { withCredentials: true }).then(r => setGroups(r.data)), []);
    const loadSettings= useCallback(() => axios.get('/api/admin/settings',{ withCredentials: true }).then(r => setServerSettings(r.data)), []);
    const loadTickets = useCallback(() => axios.get('/api/admin/tickets', { withCredentials: true }).then(r => setTickets(r.data)), []);

    useEffect(() => {
        loadStats();
        loadUsers();
        loadCourses();
        loadGroups();
        loadSettings();
        loadTickets();
    }, [loadStats, loadUsers, loadCourses, loadGroups, loadSettings, loadTickets]);

    // ── Edit user ─────────
    const openEdit = (u) => {
        setEditForm({ id: u.id, fullName: u.fullName, email: u.email || '', role: u.role, groupName: u.groupName || '' });
        setFormErr(''); setFormMsg('');
        setEditModal(u);
    };
    const handleSaveEdit = async (e) => {
        e.preventDefault(); setFormErr(''); setFormMsg('');
        try {
            await axios.post('/api/admin/update-user', editForm, { withCredentials: true });
            setFormMsg(t.saved || 'Збережено!');
            await loadUsers();
        } catch (er) { setFormErr(er.response?.data?.error || t.error || 'Помилка'); }
    };

    // ── Reset password ────
    const handleResetPassword = async (e) => {
        e.preventDefault(); setFormErr(''); setFormMsg('');
        try {
            await axios.post('/api/admin/reset-user-password', { id: resetModal.id, newPassword }, { withCredentials: true });
            setFormMsg(t.passwordReset || 'Пароль скинуто!');
            setNewPassword('');
        } catch (er) { setFormErr(er.response?.data?.error || t.error || 'Помилка'); }
    };

    // ── Delete user ───────
    const handleDeleteUser = async (u) => {
        setConfirm({
            show: true,
            title: t.deleteUserTitle || `Видалити користувача?`,
            message: `«${u.fullName}» ` + (t.deleteUserMsg || 'буде видалено разом з усіма даними. Цю дію неможливо відмінити.'),
            confirmText: 'Видалити',
            confirmStyle: 'danger',
            onConfirm: async () => {
                setConfirm(null);
                await axios.post('/api/admin/delete-user', { id: u.id }, { withCredentials: true });
                await loadUsers();
                await loadGroups();
            }
        });
    };

    // ── Create Advanced Course ─────
    const handleCreateAdvancedCourse = async (e) => {
        e.preventDefault();
        setCreatingCourse(true); setCreateCourseErr(''); setCreateCourseResult(null);
        try {
            const form = e.target;
            const fd = new FormData();
            
            const title = form.title.value;
            
            const lecturerString = form.lecturerStr.value;
            const lecturer = users.find(u => u.role === 'teacher' && `${u.fullName} (@${u.username})` === lecturerString);
            if (!lecturer) throw new Error('Оберіть лектора з випадаючого списку!');
            
            fd.append('title', title);
            fd.append('lecturerId', lecturer.id);
            
            if (selectedPracs.length > 0) fd.append('practitioners', JSON.stringify(selectedPracs));
            if (selectedCourseGroups.length > 0) fd.append('groups', JSON.stringify(selectedCourseGroups));
            
            if (createCourseFile) fd.append('file', createCourseFile);

            const res = await axios.post('/api/admin/create-advanced-course', fd, { withCredentials: true, headers: { 'Content-Type': 'multipart/form-data' } });
            
            setCreateCourseResult({ count: res.data.enrolledCount, notFound: res.data.notFoundNames });
            form.reset();
            setCreateCourseFile(null);
            setPracSearch('');
            setGroupFilterSearch('');
            setSelectedPracs([]);
            setSelectedCourseGroups([]);
            
            await loadCourses(); await loadStats();
        } catch (er) {
            setCreateCourseErr(er.message || er.response?.data?.error || t.createCourseErr || 'Помилка створення курсу');
        } finally {
            setCreatingCourse(false);
        }
    };

    // ── Edit course ───────
    const openEditCourse = async (c) => {
        // Reset bulk-add state when opening modal
        setAddStudentsFile(null);
        setAddStudentsGroups([]);
        setAddStudentsResult(null);
        setAddStudentsErr('');
        try {
            const res = await axios.get(`/api/courses/${c.id}`, { withCredentials: true });
            const courseTeachers = res.data.courseTeachers || [];
            const lecturer = courseTeachers.find(ct => ct.role === 'lecturer');
            if (lecturer) {
                const u = users.find(usr => usr.id === lecturer.id);
                setEditCourseLecturerStr(u ? `${u.fullName} (@${u.username})` : '');
            } else {
                setEditCourseLecturerStr('');
            }
            
            const pracs = courseTeachers.filter(ct => ct.role === 'practitioner').map(ct => ct.id);
            setEditCoursePracs(pracs);
            
            const enrols = (res.data.students || []).map(s => s.id);
            setEditCourseStudents(enrols);
        } catch (e) {
            console.error(e);
            setEditCourseLecturerStr('');
            setEditCoursePracs([]);
            setEditCourseStudents([]);
        }
        setEditCourseModal({ ...c });
    };

    const openAttestationEditModal = async (c) => {
        try {
            const res = await axios.get(`/api/courses/${c.id}`, { withCredentials: true });
            setAttestationAssignments(res.data.assignments || []);
            setAttestationModal(c);
        } catch (e) {
            toast.error(t.error || 'Помилка');
        }
    };

    const handleSaveAttestationSettings = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = {};
        for (const [key, val] of fd.entries()) {
            if (body[key] !== undefined) {
                body[key] = Array.isArray(body[key]) ? [...body[key], val] : [body[key], val];
            } else {
                body[key] = val;
            }
        }
        try {
            await axios.post('/api/attestation/settings', body, { withCredentials: true });
            setAttestationModal(null);
            await loadCourses();
            toast.success(t.settingsSaved || 'Умови атестації збережено!');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Помилка збереження');
        }
    };

    const handleSaveEditCourse = async (e) => {
        e.preventDefault();
        try {
            const lecturerUser = users.find(u => u.role === 'teacher' && `${u.fullName} (@${u.username})` === editCourseLecturerStr);
            const lecturerId = lecturerUser ? lecturerUser.id : null;
            
            await axios.post(`/api/admin/courses/${editCourseModal.id}/update`, {
                title: editCourseModal.title,
                joinCode: editCourseModal.joinCode,
                isArchived: editCourseModal.isArchived,
                lecturerId,
                practitioners: editCoursePracs,
                students: editCourseStudents
            }, { withCredentials: true });
            
            setEditCourseModal(null);
            await loadCourses();
            await loadStats();
            setFormMsg(t.courseUpdated || 'Курс оновлено!');
            setTimeout(() => setFormMsg(''), 3000);
        } catch (er) {
            toast.error(er.response?.data?.error || t.error || 'Помилка');
        }
    };

    const handleAddStudentsToExistingCourse = async () => {
        if (!addStudentsFile && addStudentsGroups.length === 0) {
            setAddStudentsErr(t.selectGroupOrFile || 'Оберіть файл або групу для додавання студентів');
            return;
        }
        setAddStudentsLoading(true);
        setAddStudentsErr('');
        setAddStudentsResult(null);
        try {
            const fd = new FormData();
            if (addStudentsFile) fd.append('file', addStudentsFile);
            if (addStudentsGroups.length > 0) fd.append('groups', JSON.stringify(addStudentsGroups));
            const res = await axios.post(
                `/api/admin/courses/${editCourseModal.id}/add-students`,
                fd,
                { withCredentials: true, headers: { 'Content-Type': 'multipart/form-data' } }
            );
            setAddStudentsResult(res.data);
            setAddStudentsFile(null);
            setAddStudentsGroups([]);
            // Refresh students list in modal
            const refreshed = await axios.get(`/api/courses/${editCourseModal.id}`, { withCredentials: true });
            setEditCourseStudents((refreshed.data.students || []).map(s => s.id));
            await loadCourses();
        } catch (er) {
            setAddStudentsErr(er.response?.data?.error || t.addStudentsErr || 'Помилка додавання');
        } finally {
            setAddStudentsLoading(false);
        }
    };

    const handleToggleArchive = async (c) => {
        const isArchiving = !c.isArchived;
        setConfirm({
            show: true,
            title: isArchiving ? `📦 Archive course?` : `↗️ Restore course?`,
            message: `"${c.title}" will be ${isArchiving ? 'archived' : 'restored'}.`,
            confirmText: isArchiving ? 'Archive' : 'Restore',
            confirmStyle: isArchiving ? 'neutral' : 'success',
            onConfirm: async () => {
                setConfirm(null);
                try {
                    await axios.post(`/api/admin/courses/${c.id}/update`, { title: c.title, joinCode: c.joinCode, isArchived: isArchiving }, { withCredentials: true });
                    await loadCourses();
                } catch (e) {
                    toast.error(t.archiveErr || 'Помилка архівації');
                }
            }
        });
    };

    // ── Delete course ─────
    const handleDeleteCourse = async (c) => {
        setConfirm({
            show: true,
            title: 'Delete course?',
            message: `"${c.title}" will be permanently deleted along with all assignments, grades, and submissions. This action cannot be undone!`,
            confirmText: 'Delete',
            confirmStyle: 'danger',
            onConfirm: async () => {
                setConfirm(null);
                await axios.delete(`/api/admin/courses/${c.id}`, { withCredentials: true });
                await loadCourses();
                await loadStats();
            }
        });
    };

    // ── Delete whole group ─
    const handleDeleteGroup = async (g) => {
        setConfirm({
            show: true,
            title: `${t.deleteGroupTitle || 'Видалити групу'} "${g.name}"?`,
            message: `${t.deleteGroupMsg1 || 'Це назавжди видалить'} ${g.count} ${t.deleteGroupMsg2 || 'студентів цієї групи. Для підтвердження введіть назву групи нижче.'}`,
            confirmText: t.deleteGroupBtn || 'Видалити групу',
            confirmStyle: 'danger',
            promptLabel: t.groupNameLabel || 'Назва групи',
            promptExpected: g.name,
            onConfirm: async () => {
                setConfirm(null);
                await axios.delete(`/api/admin/groups/${encodeURIComponent(g.name)}`, { withCredentials: true });
                await loadUsers();
                await loadGroups();
                await loadStats();
            }
        });
    };

    // ── Bulk import ───────
    const handleImportFile = (f) => {
        if (!f) return;
        if (!f.name.endsWith('.xlsx') && !f.name.endsWith('.xls') && !f.name.endsWith('.pdf') && !f.name.endsWith('.docx')) {
            setImportError(t.importErrFmt || 'Підтримуються лише .xlsx, .xls, .docx та .pdf файли');
            return;
        }
        setImportFile(f);
        setImportResult(null);
        setImportError('');
    };

    const handleImport = async () => {
        if (!importFile) return;
        setImporting(true); setImportError(''); setImportResult(null);
        try {
            const fd = new FormData();
            fd.append('file', importFile);
            const res = await axios.post('/api/admin/import-students', fd, {
                withCredentials: true,
                responseType: 'blob',
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const created = parseInt(res.headers['x-import-created'] || '0');
            const failedCount = parseInt(res.headers['x-import-failed'] || '0');
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const a = document.createElement('a');
            a.href = url;
            a.download = `credentials_${new Date().toISOString().slice(0, 10)}.zip`;
            document.body.appendChild(a); a.click(); a.remove();
            window.URL.revokeObjectURL(url);
            setImportResult({ created, failed: failedCount });
            setImportFile(null);
            await loadUsers(); await loadStats(); await loadGroups();
        } catch (err) {
            try {
                const text = await err.response?.data?.text();
                const json = JSON.parse(text);
                setImportError(t[json.error] || json.error || t.importErr || 'Помилка імпорту');
            } catch { setImportError(t.importErr || 'Помилка імпорту. Перевірте файл.'); }
        } finally { setImporting(false); }
    };

    // ── Filtered users ────
    const filteredUsers = users.filter(u => {
        const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
        const q = userSearch.toLowerCase();
        const matchSearch = !q || u.fullName?.toLowerCase().includes(q)
            || u.username?.toLowerCase().includes(q)
            || u.email?.toLowerCase().includes(q);
        return matchRole && matchSearch;
    });

    const filteredGroups = groups.filter(g => {
        const q = groupSearch.toLowerCase();
        return !q || g.name.toLowerCase().includes(q);
    });

    const filteredCourses = courses.filter(c => {
        const q = courseSearch.toLowerCase();
        return !q || c.title.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q) || c.joinCode?.toLowerCase().includes(q);
    });

    const tabStyle = (t) => ({
        padding: '10px 22px', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600,
        fontSize: '0.95em', transition: 'all 0.2s',
        background: tab === t ? 'var(--primary-color)' : '#eee',
        color: tab === t ? 'white' : '#555',
    });

    const handleTicketStatus = async (id, status) => {
        try {
            await axios.patch(`/api/admin/tickets/${id}/status`, { status }, { withCredentials: true });
            loadTickets();
            toast.success(t.statusUpdated || 'Статус оновлено');
        } catch (e) {
            toast.error(e.response?.data?.error || t.statusUpdateErr || 'Помилка оновлення статусу');
        }
    };

    if (!stats) return (
        <div className="container">
            <Skeleton height="30px" width="120px" style={{ marginBottom: 20 }} />
            <Skeleton height="50px" borderRadius="10px" style={{ marginBottom: 30 }} />
            <div style={{ display: 'flex', gap: 15, marginBottom: 30 }}>
                {[1, 2, 3, 4].map(i => <Skeleton key={i} height="120px" width="23%" borderRadius="10px" />)}
            </div>
            <Skeleton height="400px" borderRadius="10px" />
        </div>
    );

    return (
        <>
        <div className="container">
            {/* Header */}
            <div style={{ marginBottom: 20 }}>
                <Link to="/dashboard" className="btn-back"><span>←</span> {t.admin_ui_1 || 'Назад'}</Link>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
                <h1 style={{ margin: 0, color: 'var(--text-color)' }}>{t.admin_panel_title || 'Адмін-панель'}</h1>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9em' }}>{t.admin_ui_2 || 'Ви:'} <b>{user?.fullName}</b></span>
            </div>

            {/* Tab bar */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
                <button style={tabStyle('users')}   onClick={() => setTab('users')}>👥 {t.usersTab || 'Користувачі'}</button>
                <button style={tabStyle('groups')}  onClick={() => setTab('groups')}>🏫 {t.groupsTab || 'Групи'}</button>
                <button style={tabStyle('courses')} onClick={() => setTab('courses')}>📚 {t.coursesTab || 'Курси'}</button>
                <button style={tabStyle('tickets')} onClick={() => { setTab('tickets'); loadTickets(); }}>💬 {t.tickets}</button>
                <button style={tabStyle('logs')}    onClick={() => { setTab('logs'); loadLogs(); }}>📋 {t.logsTab || 'Логи'}</button>
                <button style={tabStyle('settings')}onClick={() => setTab('settings')}>⚙️ {t.settingsTab || 'Налаштування'}</button>
            </div>

            {/* ══ USERS TAB ══════════════════════════════════════════════ */}
            {tab === 'users' && (
                <>
                    {/* ── Card: Create user + bulk import ── */}
                    <div className="card" style={{ marginBottom: 15 }}>
                        <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--ui-border)', paddingBottom: 10 }}>➕ {t.createUser || 'Створити користувача'}</h3>

                        {/* Single-user creation form */}
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            const fd = new FormData(e.target);
                            try {
                                await axios.post('/api/admin/create-user', Object.fromEntries(fd), { withCredentials: true });
                                e.target.reset();
                                await loadUsers(); await loadStats(); await loadGroups();
                            } catch (er) { toast.error(er.response?.data?.error || t.error || 'Помилка'); }
                        }} className="flex-row" style={{ flexWrap: 'wrap', gap: 10 }}>
                            {[['username',t.admin_ui_miss_1 || 'Логін','text'],['password',t.admin_ui_miss_2 || 'Пароль','password'],['fullName',t.admin_ui_miss_3 || 'ПІБ','text'],['email',t.admin_ui_miss_4 || 'Пошта','email'],['groupName',t.admin_ui_miss_5 || 'Група','text']].map(([name, label, type]) => (
                                <div key={name} style={{ flex: 1, minWidth: 140 }}>
                                    <label style={{ fontSize: '0.8em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{label}</label>
                                    <input type={type} name={name} required={!['groupName','email'].includes(name)}
                                        placeholder={['groupName','email'].includes(name) ? (t.admin_ui_miss_6 || "(необов'язково)") : ''} style={{ margin: 0 }} />
                                </div>
                            ))}
                            <div style={{ minWidth: 130 }}>
                                <label style={{ fontSize: '0.8em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_3 || 'Роль'}</label>
                                <select name="role" style={{ margin: 0 }}>
                                    <option value="student">{t.admin_ui_4 || 'Студент'}</option>
                                    <option value="teacher">{t.admin_ui_5 || 'Викладач'}</option>
                                    <option value="admin">{t.admin_ui_6 || 'Адмін'}</option>
                                </select>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                                <button type="submit" style={{ margin: 0 }}>{t.admin_ui_7 || 'Створити'}</button>
                            </div>
                        </form>

                        {/* Divider line */}
                        <hr style={{ border: 'none', borderTop: '1px solid var(--ui-border)', margin: '20px 0 16px' }} />

                        {/* Bulk import drag-and-drop zone */}
                        <label
                            style={{
                                display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
                                padding: '14px 18px',
                                border: `2px dashed ${dragOver ? 'var(--success)' : importFile ? 'var(--success)' : importError ? 'var(--danger)' : 'var(--ui-border)'}`,
                                borderRadius: 10, cursor: 'pointer',
                                background: dragOver ? 'var(--ui-bg-hover)' : importFile ? 'var(--ui-bg-hover)' : 'var(--ui-bg)',
                                transition: 'all 0.2s',
                            }}
                            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={e => {
                                e.preventDefault(); setDragOver(false);
                                handleImportFile(e.dataTransfer.files[0]);
                            }}
                        >
                            <input type="file" accept=".xlsx,.xls,.pdf,.docx" style={{ display: 'none' }}
                                onChange={e => handleImportFile(e.target.files[0])} />
                            <span style={{ fontSize: 26 }}>
                                {importing ? '⏳' : importFile ? '✅' : '📥'}
                            </span>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, fontSize: '0.92em', color: importFile ? 'var(--success)' : 'var(--text-color)' }}>
                                    {importFile ? importFile.name : (t.importStudents || 'Масовий імпорт студентів')}
                                </div>
                                <div style={{ fontSize: '0.76em', color: 'var(--text-muted)', marginTop: 2 }}>
                                    {importFile
                                        ? (t.importReadyHint || 'Натисніть «Імпортувати» або оберіть інший файл')
                                        : (
                                            <>
                                                {t.importDragDropHint || 'Перетягніть або натисніть — .xlsx, .docx або .pdf'}<br/>
                                                {t.importTableFormatHint || 'Таблиця повинна містити ПІБ та групу для розподілення студентів.'}
                                            </>
                                        )}
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}
                                onClick={e => e.preventDefault()}>
                                {importFile && (
                                    <button type="button" onClick={e => { e.preventDefault(); handleImport(); }}
                                        disabled={importing}
                                        style={{ background: '#27ae60', margin: 0, opacity: importing ? 0.7 : 1 }}>
                                        {importing ? `⏳ ${t.importingWait || 'Обробка...'}` : `📥 ${t.importBtn || 'Імпортувати'}`}
                                    </button>
                                )}
                                {importFile && !importing && (
                                    <button type="button"
                                        onClick={e => { e.preventDefault(); setImportFile(null); setImportResult(null); setImportError(''); }}
                                        style={{ background: '#95a5a6', margin: 0 }}>✕</button>
                                )}
                            </div>
                        </label>
                        {importError && (
                            <div style={{ marginTop: 8, padding: '7px 12px', background: 'var(--error-bg)', color: 'var(--danger)', borderRadius: 6, fontSize: '0.85em', borderLeft: '3px solid var(--danger)' }}>
                                ⚠️ {importError}
                            </div>
                        )}
                        {importResult && (
                            <div style={{ marginTop: 8, padding: '7px 12px', background: 'var(--success-bg)', color: 'var(--success)', borderRadius: 6, fontSize: '0.85em', borderLeft: '3px solid var(--success)' }}>
                                ✅ Додано студентів: <b>{importResult.created}</b>.
                                {importResult.failed > 0 && <> {t.admin_ui_8 || 'Помилок:'} <b style={{ color: 'var(--danger)' }}>{importResult.failed}</b>.</>}
                                {' '}Архів із обліковими даними (окремий .docx на групу) завантажено.
                            </div>
                        )}
                    </div>

                    {/* ── Card: Users table with inline search/filter ── */}
                    <div className="card">
                        <h3 style={{ margin: '0 0 12px' }}>👥 {t.systemUsers || 'Користувачі системи'}</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 140px', gap: 10, alignItems: 'center', marginBottom: 6 }}>
                            <input type="text"
                                placeholder={t.admin_ui_68 || '🔍 Пошук по ПІБ, логіну або пошті...'}
                                value={userSearch}
                                onChange={e => setUserSearch(e.target.value)}
                                style={{ margin: 0, width: '100%' }}
                            />
                            <select value={userRoleFilter} onChange={e => setUserRoleFilter(e.target.value)}
                                style={{ margin: 0, width: '100%' }}>
                                <option value="all">{t.admin_ui_9 || 'Всі ролі'}</option>
                                <option value="student">{t.admin_ui_10 || 'Студенти'}</option>
                                <option value="teacher">{t.admin_ui_11 || 'Викладачі'}</option>
                                <option value="admin">{t.admin_ui_12 || 'Адміни'}</option>
                            </select>
                        </div>
                        <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginBottom: 14 }}>
                            {filteredUsers.length} / {users.length}
                        </div>
                        <hr style={{ border: 'none', borderTop: '1px solid var(--ui-border)', margin: '0 0 14px' }} />

                        <div className="table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>{t.admin_ui_13 || 'Користувач'}</th>
                                        <th>{t.admin_ui_14 || 'Пошта'}</th>
                                        <th>{t.admin_ui_15 || 'Роль / Група'}</th>
                                        <th style={{ textAlign: 'center' }}>{t.admin_ui_16 || 'Дії'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredUsers.length === 0 && (
                                        <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 30 }}>{t.admin_ui_17 || 'Нічого не знайдено'}</td></tr>
                                    )}
                                    {filteredUsers.map(u => (
                                        <tr key={u.id}>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{u.fullName}</div>
                                                <div style={{ fontSize: '0.8em', color: 'var(--text-muted)' }}>@{u.username}</div>
                                            </td>
                                            <td style={{ fontSize: '0.9em', color: 'var(--text-muted)' }}>
                                                {u.email || <em style={{ color: 'var(--text-muted)' }}>{t.admin_ui_18 || 'не вказано'}</em>}
                                            </td>
                                            <td>
                                                <RoleBadge role={u.role} t={t} />
                                                {u.groupName && <div style={{ fontSize: '0.78em', color: 'var(--text-muted)', marginTop: 4 }}>{u.groupName}</div>}
                                            </td>
                                            <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                <button className="btn-small" style={{ marginRight: 6 }} onClick={() => openEdit(u)}>✏️ {t.userEditBtn || 'Редагувати'}</button>
                                                <button className="btn-small" style={{ marginRight: 6, background: '#f39c12' }}
                                                    onClick={() => { setResetModal(u); setNewPassword(''); setFormErr(''); setFormMsg(''); }}>🔑 {t.userPasswordBtn || 'Пароль'}</button>
                                                {u.id !== user?.id && (
                                                    <button className="btn-small btn-danger" onClick={() => handleDeleteUser(u)}>🗑️</button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* ══ GROUPS TAB ═════════════════════════════════════════════ */}
            {tab === 'groups' && (
                <div className="card">
                    <h3 style={{ margin: '0 0 12px' }}>🏫 {t.groupMgmt || 'Управління групами'}</h3>
                    <div style={{ marginBottom: 6 }}>
                        <input type="text"
                            placeholder={t.admin_ui_69 || '🔍 Пошук груп...'}
                            value={groupSearch}
                            onChange={e => setGroupSearch(e.target.value)}
                            style={{ margin: 0, width: '100%' }}
                        />
                    </div>
                    <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginBottom: 14 }}>
                        {filteredGroups.length} / {groups.length}
                    </div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--ui-border)', margin: '0 0 14px' }} />

                    <div style={{ background: 'var(--warn-bg)', border: '1px solid var(--warning)', borderRadius: 8, padding: '10px 16px', marginBottom: 18, fontSize: '0.88em', color: 'var(--warning)' }}>
                        ⚠️ <b>{t.admin_ui_19 || 'Обережно:'}</b> {t.admin_ui_20 || 'видалення групи назавжди видаляє'} <b>{t.admin_ui_21 || 'всіх студентів'}</b> {t.admin_ui_22 || 'цієї групи. Для підтвердження потрібно ввести назву групи.'}
                    </div>
                    <div className="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>{t.admin_ui_23 || 'Назва групи'}</th>
                                    <th style={{ textAlign: 'center' }}>{t.admin_ui_24 || 'Студентів'}</th>
                                    <th style={{ textAlign: 'center' }}>{t.admin_ui_25 || 'Дії'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredGroups.length === 0 && (
                                    <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 30 }}>{t.admin_ui_26 || 'Груп не знайдено'}</td></tr>
                                )}
                                {filteredGroups.map(g => (
                                    <tr key={g.name}>
                                        <td style={{ fontWeight: 600, fontSize: '1.05em' }}>{g.name}</td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span style={{ fontWeight: 700, color: g.count > 0 ? '#2c3e50' : '#ccc' }}>{g.count}</span>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <button className="btn-small btn-danger" onClick={() => handleDeleteGroup(g)}>
                                                🗑️ {t.deleteGroupBtn || 'Видалити групу'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ══ COURSES TAB ════════════════════════════════════════════ */}
            {tab === 'courses' && (
                <>
                <div className="card" style={{ marginBottom: 20 }}>
                    <h3 style={{ marginTop: 0, paddingBottom: 10, borderBottom: '1px solid var(--ui-border)' }}>➕ {t.createNewCourse || 'Створити новий курс'}</h3>
                    <form onSubmit={handleCreateAdvancedCourse}>
                        {createCourseErr && <div style={{ background: '#fef0f0', color: '#e74c3c', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #e74c3c' }}>⚠️ {createCourseErr}</div>}
                        {createCourseResult && (
                            <div style={{ background: '#f0fff4', color: '#27ae60', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #27ae60' }}>
                                ✅ Course created! Enrolled students: <b>{createCourseResult.count}</b>.
                                {createCourseResult.notFound?.length > 0 && (
                                    <div style={{ marginTop: 6, color: '#e74c3c', fontSize: '0.9em' }}>
                                        ⚠️ Не знайдено студентів (проігноровано): {createCourseResult.notFound.join(', ')}
                                    </div>
                                )}
                            </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 20, alignItems: 'stretch' }}>
                            {/* LEFT COLUMN: Setup */}
                            <div style={{ background: 'var(--ui-bg)', padding: 20, borderRadius: 8, border: '1px solid var(--ui-border)' }}>
                                <h4 style={{ margin: '0 0 15px', color: 'var(--text-color)' }}>⚙️ {t.courseSettings || 'Налаштування предмету'}</h4>
                                
                                <div style={{ marginBottom: 15 }}>
                                    <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_27 || 'Назва курсу *'}</label>
                                    <input type="text" name="title" required placeholder={t.admin_ui_70 || 'Напр. Вища математика'} style={{ margin: 0, width: '100%' }} />
                                </div>
                                <div style={{ marginBottom: 15 }}>
                                    <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_28 || 'Лектор (Головний) *'}</label>
                                    <input list="lecturer-list" name="lecturerStr" required placeholder={t.admin_ui_71 || 'Почніть вводити ПІБ...'} style={{ margin: 0, width: '100%' }} autoComplete="off" />
                                    <datalist id="lecturer-list">
                                        {users.filter(u => u.role === 'teacher').map(t => (
                                            <option key={t.id} value={`${t.fullName} (@${t.username})`} />
                                        ))}
                                    </datalist>
                                </div>
                                
                                <div>
                                    <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_29 || 'Практики (Додаткові викладачі)'}</label>
                                    <input 
                                        list="prac-list" 
                                        placeholder={t.admin_ui_72 || '🔍 Знайти та додати практика...'} 
                                        value={pracSearch} 
                                        onChange={e => {
                                            const val = e.target.value;
                                            setPracSearch(val);
                                            const found = users.find(u => u.role === 'teacher' && `${u.fullName} (@${u.username})` === val);
                                            if (found && !selectedPracs.includes(found.id)) {
                                                setSelectedPracs(prev => [...prev, found.id]);
                                                setPracSearch('');
                                            }
                                        }} 
                                        autoComplete="off"
                                        style={{ margin: 0, width: '100%' }} 
                                    />
                                    <datalist id="prac-list">
                                        {users.filter(u => u.role === 'teacher' && !selectedPracs.includes(u.id)).map(t => (
                                            <option key={t.id} value={`${t.fullName} (@${t.username})`} />
                                        ))}
                                    </datalist>

                                    {selectedPracs.length > 0 && (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                                            {selectedPracs.map(pid => {
                                                const t = users.find(u => u.id === pid);
                                                if (!t) return null;
                                                return (
                                                    <div key={pid} style={{ padding: '4px 8px 4px 12px', fontSize: '0.85em', borderRadius: 15, background: '#27ae60', color: '#fff', display: 'flex', alignItems: 'center', gap: 6, userSelect: 'none' }}>
                                                        {t.fullName}
                                                        <span onClick={() => togglePrac(pid)} style={{ cursor: 'pointer', background: 'rgba(255,255,255,0.2)', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8em', transition: 'all 0.2s' }} >✕</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* RIGHT COLUMN: Enrollment */}
                            <div style={{ background: 'var(--ui-bg)', padding: 20, borderRadius: 8, border: '1px solid var(--ui-border)', display: 'flex', flexDirection: 'column' }}>
                                <h4 style={{ margin: '0 0 15px', color: 'var(--text-color)' }}>👥 {t.admin_ui_miss_7 || 'Зарахування (Необов\'язково)'}</h4>
                                
                                <div style={{ flex: 1 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                        <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', margin: 0 }}>{t.admin_ui_30 || 'Обрати цілі групи'}</label>
                                        <input type="text" placeholder={t.admin_ui_73 || '🔍 Фільтр...'} value={groupFilterSearch} onChange={e => setGroupFilterSearch(e.target.value)} style={{ margin: 0, padding: '2px 8px', fontSize: '0.8em', width: 100, borderBottom: '1px solid var(--ui-border)', borderTop: 'none', borderLeft: 'none', borderRight: 'none', borderRadius: 0, background: 'transparent' }} />
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 110, overflowY: 'auto' }}>
                                        {groups.filter(g => g.name.toLowerCase().includes(groupFilterSearch.toLowerCase())).map(g => {
                                            const isSel = selectedCourseGroups.includes(g.name);
                                            return (
                                                <div key={g.name} onClick={() => toggleCourseGroup(g.name)} 
                                                     style={{ padding: '4px 12px', fontSize: '0.85em', borderRadius: 6, cursor: 'pointer', transition: 'all 0.2s', border: `1px solid ${isSel ? 'var(--primary-color)' : 'var(--group-unselected-border)'}`, background: isSel ? 'var(--primary-color)' : 'var(--group-unselected-bg)', color: isSel ? '#fff' : 'var(--group-unselected-text)', fontWeight: isSel ? 600 : 400, boxShadow: isSel ? '0 2px 5px rgba(52,152,219,0.3)' : 'none', userSelect: 'none' }}>
                                                    {g.name} <span style={{ opacity: 0.7, fontSize: '0.85em' }}>({g.count})</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '15px 0' }}>
                                    <hr style={{ flex: 1, border: 'none', borderTop: '1px dashed var(--ui-border)', margin: 0 }} />
                                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8em', whiteSpace: 'nowrap' }}>{t.admin_ui_31 || 'або Наказ .docx'}</span>
                                    <hr style={{ flex: 1, border: 'none', borderTop: '1px dashed var(--ui-border)', margin: 0 }} />
                                </div>

                                <label
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                                        border: `2px dashed ${courseDragOver ? 'var(--success)' : createCourseFile ? 'var(--success)' : 'var(--ui-border)'}`,
                                        borderRadius: 8, cursor: 'pointer', background: courseDragOver ? 'var(--ui-bg-hover)' : createCourseFile ? 'var(--ui-bg-hover)' : 'var(--ui-bg)',
                                        transition: 'all 0.2s', marginTop: 'auto'
                                    }}
                                    onDragOver={e => { e.preventDefault(); setCourseDragOver(true); }}
                                    onDragLeave={() => setCourseDragOver(false)}
                                    onDrop={e => {
                                        e.preventDefault(); setCourseDragOver(false);
                                        const f = e.dataTransfer.files[0];
                                        if(f && (f.name.endsWith('.docx') || f.name.endsWith('.pdf') || f.name.endsWith('.xlsx') || f.name.endsWith('.xls'))) setCreateCourseFile(f);
                                    }}
                                >
                                    <input type="file" accept=".docx,.pdf,.xlsx,.xls" style={{ display: 'none' }}
                                        onChange={e => {
                                            const f = e.target.files[0];
                                            if (f && (f.name.endsWith('.docx') || f.name.endsWith('.pdf') || f.name.endsWith('.xlsx') || f.name.endsWith('.xls'))) setCreateCourseFile(f);
                                        }} />
                                    <span style={{ fontSize: 24 }}>{createCourseFile ? '✅' : '📄'}</span>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 600, fontSize: '0.85em', color: createCourseFile ? 'var(--success)' : 'var(--text-color)' }}>
                                            {createCourseFile ? createCourseFile.name : (t.attachListDecree || 'Прикріпити список (Наказ)')}
                                        </div>
                                        <div style={{ fontSize: '0.7em', color: 'var(--text-muted)', marginTop: 2 }}>
                                            {t.admin_ui_32 || 'Система зарахує знайдених студентів автоматично.'}
                                        </div>
                                    </div>
                                    {createCourseFile && (
                                        <button type="button" onClick={e => { e.preventDefault(); setCreateCourseFile(null); }}
                                            style={{ background: '#95a5a6', margin: 0, padding: '2px 8px', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>✕</button>
                                    )}
                                </label>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                            <button type="submit" disabled={creatingCourse} style={{ padding: '10px 24px', fontSize: '1em' }}>
                                {creatingCourse ? (t.admin_ui_miss_8 || '⏳ Створення...') : (t.admin_ui_miss_9 || '🚀 Створити курс та зберегти налаштування')}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card">
                    <h3 style={{ margin: '0 0 12px' }}>📚 {t.admin_ui_miss_10 || 'Всі курси системи'}</h3>
                    <div style={{ marginBottom: 6 }}>
                        <input type="text"
                            placeholder={t.admin_ui_74 || '🔍 Пошук курсів...'}
                            value={courseSearch}
                            onChange={e => setCourseSearch(e.target.value)}
                            style={{ margin: 0, width: '100%' }}
                        />
                    </div>
                    <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginBottom: 14 }}>
                        {filteredCourses.length} / {courses.length}
                    </div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--ui-border)', margin: '0 0 14px' }} />

                    <div className="table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>{t.admin_ui_33 || 'Назва курсу'}</th>
                                    <th style={{ textAlign: 'center' }}>{t.admin_ui_34 || 'Студентів'}</th>
                                    <th style={{ textAlign: 'center' }}>{t.admin_ui_35 || 'Завдань'}</th>
                                    <th>{t.admin_ui_36 || 'Код доступу'}</th>
                                    <th style={{ textAlign: 'center' }}>{t.admin_ui_37 || 'Дії'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCourses.length === 0 && (
                                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 30 }}>{t.admin_ui_38 || 'Курсів немає'}</td></tr>
                                )}
                                {filteredCourses.map(c => (
                                    <tr key={c.id} style={{ opacity: c.isArchived ? 0.6 : 1, background: c.isArchived ? 'var(--archived-bg)' : 'transparent' }}>
                                        <td>
                                            <div style={{ fontWeight: 600 }}>
                                                {c.title}
                                                {c.isArchived && <span className="badge" style={{ backgroundColor: '#7f8c8d', marginLeft: 8, fontSize: '0.75em' }}>{t.admin_ui_39 || 'Архів'}</span>}
                                            </div>
                                            {c.description && <div style={{ fontSize: '0.8em', color: 'var(--text-muted)', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>}
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span style={{ fontWeight: 700, color: c.studentCount > 0 ? '#2c3e50' : '#ccc' }}>{c.studentCount}</span>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span style={{ fontWeight: 700, color: c.assignmentCount > 0 ? '#2c3e50' : '#ccc' }}>{c.assignmentCount}</span>
                                        </td>
                                        <td>
                                            <code style={{ background: 'var(--code-bg)', padding: '2px 8px', borderRadius: 4, fontSize: '0.9em' }}>{c.joinCode}</code>
                                        </td>
                                        <td style={{ textAlign: 'center', width: 150 }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '0 auto' }}>
                                                {c.isArchived ? (
                                                    <button className="btn-small" style={{ background: '#27ae60', color: 'white', width: '100%', display: 'block' }} onClick={() => handleToggleArchive(c)}>📦 {t.courseUnarchiveBtn || 'Розархівувати'}</button>
                                                ) : (
                                                    <button className="btn-small" style={{ background: '#7f8c8d', color: 'white', width: '100%', display: 'block' }} onClick={() => handleToggleArchive(c)}>📦 {t.courseArchiveBtn || 'В архів'}</button>
                                                )}
                                                <button className="btn-small" style={{ background: '#f39c12', color: 'white', width: '100%', display: 'block' }} onClick={() => openEditCourse(c)}>✏️ {t.courseEditBtn || 'Редагувати'}</button>
                                                <button className="btn-small" style={{ background: '#3498db', color: 'white', width: '100%', display: 'block' }} onClick={() => openAttestationEditModal(c)}>📝 {t.attestationTab || 'Атестація'}</button>
                                                <button className="btn-small btn-danger" style={{ width: '100%', display: 'block' }} onClick={() => handleDeleteCourse(c)}>🗑️ {t.courseDeleteBtn || 'Видалити'}</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                </>
            )}
            {attestationModal && (
                <Modal show={true} onClose={() => setAttestationModal(null)} title={`${t.attestationTab || 'Атестація'}: ${attestationModal.title}`}>
                    <form onSubmit={handleSaveAttestationSettings}>
                        <input type="hidden" name="courseId" value={attestationModal.id} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <AttestationColumn
                                prefix="att1"
                                label={t.att1 || 'Атестація 1'}
                                settings={attestationModal.att1Settings}
                                assignments={attestationAssignments}
                                t={t}
                            />
                            <AttestationColumn
                                prefix="att2"
                                label={t.att2 || 'Атестація 2'}
                                settings={attestationModal.att2Settings}
                                assignments={attestationAssignments}
                                t={t}
                            />
                        </div>
                        <div style={{ marginTop: 20, textAlign: 'right' }}>
                            <button type="button" onClick={() => setAttestationModal(null)} className="btn-small" style={{ background: '#95a5a6', marginRight: 10 }}>{t.cancel || 'Скасувати'}</button>
                            <button type="submit" className="btn-small" style={{ background: '#f39c12', color: 'white' }}>{t.save || 'Зберегти'}</button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* ══ LOGS TAB ════════════════════════════════════════════════ */}
            {tab === 'logs' && (() => {
                // Color-code by action category
                const getActionStyle = (action) => {
                    if (action.includes('LOGIN_FAILED')) return { bg: 'var(--log-warning-bg)', color: 'var(--log-warning-text)', icon: '⚠️' };
                    if (action.includes('LOGIN'))        return { bg: 'var(--log-info-bg)', color: 'var(--log-info-text)', icon: '🔑' };
                    if (action.includes('LOGOUT'))       return { bg: 'var(--log-logout-bg)', color: 'var(--log-logout-text)', icon: '🚪' };
                    if (action.includes('DELETE'))       return { bg: 'var(--log-delete-bg)', color: 'var(--log-delete-text)', icon: '🗑️' };
                    if (action.includes('CREATE'))       return { bg: 'var(--log-create-bg)', color: 'var(--log-create-text)', icon: '➕' };
                    if (action.includes('ARCHIVE'))      return { bg: 'var(--log-archive-bg)', color: 'var(--log-archive-text)', icon: '📦' };
                    if (action.includes('UPDATE') || action.includes('ROSTER')) return { bg: 'var(--log-update-bg)', color: 'var(--log-update-text)', icon: '✏️' };
                    return { bg: 'var(--log-default-bg)', color: 'var(--log-default-text)', icon: '📌' };
                };

                return (
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <h3 style={{ margin: 0 }}>📋 {t.admin_ui_miss_11 || 'Журнал активності'}</h3>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <LogsAutoRefresh paused={logsPaused} onTick={loadLogs} />
                                <button className="btn-small" style={{ background: logsPaused ? '#27ae60' : '#f39c12', color: 'white' }}
                                    onClick={() => setLogsPaused(p => !p)}>
                                    {logsPaused ? (t.admin_ui_miss_12 || '▶ Поновити') : (t.admin_ui_miss_13 || '⏸ Пауза')}
                                </button>
                                <button className="btn-small" style={{ background: '#3498db', color: 'white' }} onClick={loadLogs}>
                                    🔄 {t.admin_ui_miss_14 || 'Оновити'}
                                </button>
                            </div>
                        </div>
                        <div style={{ fontSize: '0.8em', color: 'var(--text-muted)', marginBottom: 10 }}>
                            {t.admin_ui_miss_15_pre || 'Показано '} {logs.length} {t.admin_ui_miss_15_post || ' записів (останні 300) · оновлення щосекунди'}
                        </div>
                        <div style={{ maxHeight: 620, overflowY: 'auto', borderRadius: 8, border: '1px solid var(--ui-border)' }}>
                            {logs.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: '0.95em' }}>
                                    {t.admin_ui_40 || 'Логів поки що немає. Виконайте будь-яку дію в системі.'}
                                </div>
                            ) : (
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82em', fontFamily: 'monospace' }}>
                                    <thead>
                                        <tr style={{ background: 'var(--table-header)', position: 'sticky', top: 0, zIndex: 1 }}>
                                            <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '2px solid var(--ui-border)', width: 160 }}>{t.admin_ui_41 || 'Час'}</th>
                                            <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '2px solid var(--ui-border)', width: 200 }}>{t.admin_ui_42 || 'Дія'}</th>
                                            <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '2px solid var(--ui-border)', width: 160 }}>{t.admin_ui_43 || 'Виконавець'}</th>
                                            <th style={{ padding: '8px 12px', textAlign: 'left', borderBottom: '2px solid var(--ui-border)' }}>{t.admin_ui_44 || 'Деталі'}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {logs.map((entry, i) => {
                                            const s = getActionStyle(entry.action);
                                            const d = new Date(entry.timestamp);
                                            const timeStr = isNaN(d) ? entry.timestamp : d.toLocaleString('uk-UA', { day:'2-digit', month:'2-digit', year:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit' });
                                            return (
                                                <tr key={i} style={{ borderBottom: '1px solid var(--ui-border)' }}>
                                                    <td style={{ padding: '6px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{timeStr}</td>
                                                    <td style={{ padding: '6px 12px' }}>
                                                        <span style={{ background: s.bg, color: s.color, padding: '2px 8px', borderRadius: 10, fontWeight: 600, fontSize: '0.9em', whiteSpace: 'nowrap' }}>
                                                            {s.icon} {entry.action}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '6px 12px', color: 'var(--text-muted)' }}>{entry.actor}</td>
                                                    <td style={{ padding: '6px 12px', color: 'var(--text-color)' }}>{entry.message}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                );
            })()}
            {/* ══ SETTINGS TAB ════════════════════════════════════════════ */}
            {tab === 'settings' && serverSettings && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* ── Maintenance Mode Banner ── */}
                    <div style={{
                        background: serverSettings.maintenanceMode
                            ? 'linear-gradient(135deg, #1a1a4e 0%, #2d2d7a 100%)'
                            : 'linear-gradient(135deg, #1a3a2e 0%, #1e5c3a 100%)',
                        border: `2px solid ${serverSettings.maintenanceMode ? 'rgba(99,102,241,0.5)' : 'rgba(39,174,96,0.4)'}`,
                        borderRadius: 16,
                        padding: '28px 32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 20,
                        flexWrap: 'wrap',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                            <div style={{ fontSize: '3em', lineHeight: 1 }}>
                                {serverSettings.maintenanceMode ? '🚧' : '✅'}
                            </div>
                            <div>
                                <div style={{ fontWeight: 800, fontSize: '1.2em', color: 'white', marginBottom: 4 }}>
                                    {serverSettings.maintenanceMode ? (t.admin_ui_miss_16 || 'Технічні роботи АКТИВНІ') : (t.admin_ui_miss_17 || 'Сайт працює в штатному режимі')}
                                </div>
                                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.9em' }}>
                                    {serverSettings.maintenanceMode
                                        ? (t.admin_ui_set_15 || 'Всі користувачі окрім адмінів бачать сторінку технічних робіт')
                                        : (t.admin_ui_set_1 || 'Натисніть кнопку для увімкнення режиму технічних робіт')}
                                </div>
                            </div>
                        </div>
                        <button
                            onClick={() => setConfirm({
                                show: true,
                                title: serverSettings.maintenanceMode ? (t.admin_ui_set_2 || '✅ Вимкнути тех. роботи?') : (t.admin_ui_set_3 || '🚧 Увімкнути тех. роботи?'),
                                message: serverSettings.maintenanceMode
                                    ? (t.maintMsgOff || 'Сайт стане доступний для всіх користувачів.')
                                    : (t.maintMsgOn || 'Всі студенти та викладачі будуть перенаправлені на сторінку технічних робіт. Адміни зможуть продовжити роботу.'),
                                confirmText: serverSettings.maintenanceMode ? (t.admin_ui_set_4 || 'Вимкнути') : (t.admin_ui_set_5 || 'Увімкнути'),
                                confirmStyle: serverSettings.maintenanceMode ? 'success' : 'warning',
                                onConfirm: async () => {
                                    setConfirm(null);
                                    const newVal = !serverSettings.maintenanceMode;
                                    try {
                                        const res = await axios.post('/api/admin/settings', { ...serverSettings, maintenanceMode: newVal }, { withCredentials: true });
                                        setServerSettings(res.data);
                                        toast.success(newVal ? (t.maintenanceOn || '🚧 Режим тех. робіт увімкнено') : (t.siteRestored || '✅ Сайт відновлено'));
                                    } catch { toast.error(t.error || 'Помилка'); }
                                }
                            })}
                            style={{
                                background: serverSettings.maintenanceMode ? '#27ae60' : '#e74c3c',
                                color: 'white', border: 'none', borderRadius: 10,
                                padding: '12px 28px', cursor: 'pointer',
                                fontWeight: 800, fontSize: '1em',
                                whiteSpace: 'nowrap',
                                boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
                            }}
                        >
                            {serverSettings.maintenanceMode ? (t.admin_ui_set_6 || '✅ Вимкнути') : (t.admin_ui_set_7 || '🚧 Увімкнути')}
                        </button>
                    </div>

                    {/* ── Settings Form ── */}
                    <div className="card">
                        <h3 style={{ margin: '0 0 24px 0' }}>⚙️ {t.admin_ui_miss_18 || 'Глобальні налаштування сервера'}</h3>
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            try {
                                const res = await axios.post('/api/admin/settings', serverSettings, { withCredentials: true });
                                setServerSettings(res.data);
                                toast.success(t.settingsSaved || '✅ Налаштування збережено!');
                            } catch { toast.error(t.settingsSaveErr || 'Помилка збереження'); }
                        }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>

                                {/* Site Name */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        🏷️ {t.admin_ui_miss_19 || 'Назва системи'}
                                    </label>
                                    <input
                                        type="text"
                                        value={serverSettings.siteName || ''}
                                        onChange={e => setServerSettings(s => ({...s, siteName: e.target.value}))}
                                        placeholder="LMS Portal"
                                        style={{ width: '100%' }}
                                    />
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_45 || 'Відображається на сторінці тех. робіт та у заголовку'}
                                    </div>
                                </div>

                                {/* Timezone */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        🌍 {t.admin_ui_set_8 || 'Основний часовий пояс'}
                                    </label>
                                    <select
                                        value={serverSettings.timezone || 'Europe/Kyiv'}
                                        onChange={e => setServerSettings(s => ({...s, timezone: e.target.value}))}
                                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--ui-border)', fontSize: '1em' }}
                                    >
                                        {/* Curated timezone list grouped by region */}
                                        {(() => {
                                            const curatedZones = {
                                                'Європа': [
                                                    { val: 'Europe/Kyiv', label: 'Київ (UTC+2/3)' },
                                                    { val: 'Europe/Warsaw', label: 'Варшава (UTC+1/2)' },
                                                    { val: 'Europe/Berlin', label: 'Берлін (UTC+1/2)' },
                                                    { val: 'Europe/London', label: 'Лондон (UTC+0/1)' },
                                                    { val: 'Europe/Paris', label: 'Париж (UTC+1/2)' },
                                                    { val: 'Europe/Rome', label: 'Рим (UTC+1/2)' },
                                                    { val: 'Europe/Madrid', label: 'Мадрид (UTC+1/2)' },
                                                    { val: 'Europe/Athens', label: 'Афіни (UTC+2/3)' },
                                                ],
                                                'Америка': [
                                                    { val: 'America/New_York', label: 'Нью-Йорк (UTC-5/4)' },
                                                    { val: 'America/Chicago', label: 'Чикаго (UTC-6/5)' },
                                                    { val: 'America/Los_Angeles', label: 'Лос-Анджелес (UTC-8/7)' },
                                                    { val: 'America/Toronto', label: 'Торонто (UTC-5/4)' },
                                                ],
                                                'Азія': [
                                                    { val: 'Asia/Tokyo', label: 'Токіо (UTC+9)' },
                                                    { val: 'Asia/Shanghai', label: 'Шанхай (UTC+8)' },
                                                    { val: 'Asia/Dubai', label: 'Дубай (UTC+4)' },
                                                    { val: 'Asia/Singapore', label: 'Сінгапур (UTC+8)' },
                                                ],
                                                'Інші': [
                                                    { val: 'Australia/Sydney', label: 'Сідней (UTC+10/11)' },
                                                    { val: 'UTC', label: 'UTC±0' },
                                                ]
                                            };
                                            return Object.entries(curatedZones).map(([region, zones]) => (
                                                <optgroup key={region} label={region}>
                                                    {zones.map(z => (
                                                        <option key={z.val} value={z.val}>{z.label}</option>
                                                    ))}
                                                </optgroup>
                                            ));
                                        })()}
                                    </select>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_46 || 'Всі дедлайни та час відображаються у цьому поясі'}
                                    </div>
                                </div>


                                {/* Maintenance Message */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        🚧 {t.admin_ui_set_9 || 'Повідомлення тех. робіт'}
                                    </label>
                                    <input
                                        type="text"
                                        value={serverSettings.maintenanceMessage || ''}
                                        onChange={e => setServerSettings(s => ({...s, maintenanceMessage: e.target.value}))}
                                        placeholder={t.admin_ui_75 || 'Ми проводимо технічні роботи...'}
                                        style={{ width: '100%' }}
                                    />
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_47 || 'Текст що бачать користувачі під час тех. робіт'}
                                    </div>
                                </div>

                                {/* Max file size */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        📎 {t.admin_ui_set_10 || 'Макс. розмір файлу для здачі (МБ)'}
                                    </label>
                                    <input
                                        type="number" min="1" max="100"
                                        value={serverSettings.maxFileSizeMB}
                                        onChange={e => setServerSettings(s => ({...s, maxFileSizeMB: parseInt(e.target.value) || 1}))}
                                        style={{ width: '100%' }}
                                    />
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_48 || 'Обмеження для PDF-робіт студентів (1–100 МБ)'}
                                    </div>
                                </div>

                                {/* Session timeout */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        ⏱️ {t.admin_ui_set_11 || 'Час сесії (годин)'}
                                    </label>
                                    <input
                                        type="number" min="1" max="720"
                                        value={serverSettings.sessionTimeoutHours || 24}
                                        onChange={e => setServerSettings(s => ({...s, sessionTimeoutHours: parseInt(e.target.value) || 24}))}
                                        style={{ width: '100%' }}
                                    />
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_49 || 'Після скількох годин неактивності виконується автовихід (потрібен перезапуск сервера)'}
                                    </div>
                                </div>

                                {/* Max courses per teacher */}
                                <div className="form-group" style={{ marginBottom: 0 }}>
                                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: 8 }}>
                                        📚 {t.admin_ui_set_12 || 'Макс. курсів на викладача'}
                                    </label>
                                    <input
                                        type="number" min="0" max="100"
                                        value={serverSettings.maxCoursesPerTeacher ?? 0}
                                        onChange={e => setServerSettings(s => ({...s, maxCoursesPerTeacher: parseInt(e.target.value) || 0}))}
                                        style={{ width: '100%' }}
                                    />
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85em', marginTop: 5 }}>
                                        {t.admin_ui_50 || '0 = без обмежень. Обмежує скільки курсів може створити лектор'}
                                    </div>
                                </div>

                            </div>

                            {/* Toggle settings */}
                            <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--ui-border)' }}>
                                <h4 style={{ marginBottom: 16, color: 'var(--text-muted)' }}>{t.admin_ui_51 || 'Перемикачі'}</h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            checked={!!serverSettings.allowJoinByCode}
                                            onChange={e => setServerSettings(s => ({...s, allowJoinByCode: e.target.checked}))}
                                            style={{ width: 18, height: 18, accentColor: 'var(--primary-color)' }}
                                        />
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.95em' }}>🔑 {t.admin_ui_set_13 || 'Дозволити приєднання за постійним кодом групи'}</div>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '0.82em' }}>{t.admin_ui_52 || 'Студенти зможуть записатись на курс за постійним кодом (тимчасові 24-годинні коди працюватимуть завжди)'}</div>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            <div style={{ marginTop: 28 }}>
                                <button type="submit" className="btn-success" style={{ padding: '12px 30px', fontSize: '1em', fontWeight: 700 }}>
                                    💾 {t.admin_ui_set_14 || 'Зберегти налаштування'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {/* ══ MODAL: EDIT USER ══════════════════════════════════════ */}
            <Modal show={!!editModal} onClose={() => setEditModal(null)} title={`✏️ ${t.editUserTitle || 'Редагування:'} ${editModal?.fullName}`}>
                {editModal && (
                    <form onSubmit={handleSaveEdit}>
                        {formErr && <div style={{ background: '#fef0f0', color: '#e74c3c', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #e74c3c' }}>⚠️ {formErr}</div>}
                        {formMsg && <div style={{ background: '#f0fff0', color: '#27ae60', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #27ae60' }}>✅ {formMsg}</div>}
                        <div className="form-group">
                            <label>{t.admin_ui_53 || 'ПІБ *'}</label>
                            <input type="text" value={editForm.fullName || ''} onChange={e => setEditForm(f => ({ ...f, fullName: e.target.value }))} required />
                        </div>
                        <div className="form-group">
                            <label>{t.admin_ui_54 || 'Електронна пошта'}</label>
                            <input type="email" value={editForm.email || ''} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} placeholder={t.admin_ui_76 || '(необов\'язково)'} />
                        </div>
                        <div className="form-group">
                            <label>{t.admin_ui_55 || 'Група'}</label>
                            <input type="text" value={editForm.groupName || ''} onChange={e => setEditForm(f => ({ ...f, groupName: e.target.value }))} placeholder={t.admin_ui_77 || '(необов\'язково)'} />
                        </div>
                        <div className="form-group">
                            <label>{t.admin_ui_56 || 'Роль *'}</label>
                            <select value={editForm.role || 'student'} onChange={e => setEditForm(f => ({ ...f, role: e.target.value }))}>
                                <option value="student">{t.admin_ui_57 || 'Студент'}</option>
                                <option value="teacher">{t.admin_ui_58 || 'Викладач'}</option>
                                <option value="admin">{t.admin_ui_59 || 'Адмін'}</option>
                            </select>
                        </div>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
                            <button type="button" style={{ background: '#95a5a6' }} onClick={() => setEditModal(null)}>{t.cancel || 'Відмінити'}</button>
                            <button type="submit">{t.admin_ui_60 || 'Зберегти'}</button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* ══ MODAL: RESET PASSWORD ══════════════════════════════════ */}
            <Modal show={!!resetModal} onClose={() => setResetModal(null)} title={`🔑 ${t.resetPwdTitle || 'Скидання пароля:'} ${resetModal?.fullName}`}>
                {resetModal && (
                    <form onSubmit={handleResetPassword}>
                        {formErr && <div style={{ background: '#fef0f0', color: '#e74c3c', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #e74c3c' }}>⚠️ {formErr}</div>}
                        {formMsg && <div style={{ background: '#f0fff0', color: '#27ae60', padding: 10, borderRadius: 6, marginBottom: 12, borderLeft: '3px solid #27ae60' }}>✅ {formMsg}</div>}
                        <p style={{ margin: '0 0 15px', color: 'var(--text-muted)' }}>
                            {t.admin_ui_61 || 'Новий пароль для'} <b>{resetModal.fullName}</b> (<code>@{resetModal.username}</code>):
                        </p>
                        <div className="form-group">
                            <label>{t.admin_ui_62 || 'Новий пароль (мін. 4 символи) *'}</label>
                            <input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)}
                                placeholder={t.admin_ui_78 || 'Введіть новий пароль...'} required minLength={4} />
                        </div>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
                            <button type="button" style={{ background: '#95a5a6' }} onClick={() => setResetModal(null)}>{t.close || 'Закрити'}</button>
                            <button type="submit" style={{ background: '#f39c12' }}>🔑 {t.resetPassword || 'Скинути пароль'}</button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* ══ MODAL: EDIT COURSE (Admin) ════════════════════════════ */}
            <Modal show={!!editCourseModal} onClose={() => setEditCourseModal(null)} title={`✏️ ${t.editCourseTitle || 'Редагування курсу:'} ${editCourseModal?.title}`}>
                {editCourseModal && (
                    <form onSubmit={handleSaveEditCourse}>
                        <div className="form-group" style={{ marginBottom: 15 }}>
                            <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_63 || 'Назва курсу *'}</label>
                            <input type="text" value={editCourseModal.title || ''} onChange={e => setEditCourseModal(c => ({ ...c, title: e.target.value }))} required style={{ margin: 0, width: '100%' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 15 }}>
                            <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_64 || 'Код приєднання *'}</label>
                            <input type="text" value={editCourseModal.joinCode || ''} onChange={e => setEditCourseModal(c => ({ ...c, joinCode: e.target.value }))} required style={{ margin: 0, width: '100%' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 20 }}>
                            <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.editLecturer || 'Лектор (зміна лектора)'}</label>
                            <input list="edit-lecturer-list" value={editCourseLecturerStr} onChange={e => setEditCourseLecturerStr(e.target.value)} placeholder={t.admin_ui_79 || 'Почніть вводити ПІБ лектора...'} style={{ margin: 0, width: '100%' }} autoComplete="off" />
                            <datalist id="edit-lecturer-list">
                                {users.filter(u => u.role === 'teacher').map(t => (
                                    <option key={t.id} value={`${t.fullName} (@${t.username})`} />
                                ))}
                            </datalist>
                        </div>

                        <div className="form-group" style={{ marginBottom: 20, border: '1px solid var(--ui-border)', padding: 15, borderRadius: 8, background: 'transparent' }}>
                            <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.addPractitioners || 'Додати практиків (Додаткові викладачі)'}</label>
                            <input 
                                list="edit-prac-list" 
                                placeholder={t.admin_ui_80 || '🔍 Знайти та додати практика...'} 
                                value={pracEditSearch} 
                                onChange={e => {
                                    const val = e.target.value;
                                    setPracEditSearch(val);
                                    const found = users.find(u => u.role === 'teacher' && `${u.fullName} (@${u.username})` === val);
                                    if (found && !editCoursePracs.includes(found.id)) {
                                        setEditCoursePracs(prev => [...prev, found.id]);
                                        setPracEditSearch('');
                                    }
                                }} 
                                autoComplete="off"
                                style={{ margin: 0, width: '100%', marginBottom: 10 }} 
                            />
                            <datalist id="edit-prac-list">
                                {users.filter(u => u.role === 'teacher' && !editCoursePracs.includes(u.id)).map(t => (
                                    <option key={t.id} value={`${t.fullName} (@${t.username})`} />
                                ))}
                            </datalist>
                            {editCoursePracs.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {editCoursePracs.map(pid => {
                                        const t = users.find(u => u.id === pid);
                                        if (!t) return null;
                                        return (
                                            <div key={pid} style={{ padding: '4px 8px 4px 12px', fontSize: '0.85em', borderRadius: 15, background: '#27ae60', color: '#fff', display: 'flex', alignItems: 'center', gap: 6, userSelect: 'none' }}>
                                                {t.fullName}
                                                <span onClick={() => toggleEditPrac(pid)} style={{ cursor: 'pointer', background: 'rgba(255,255,255,0.2)', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8em', transition: 'all 0.2s' }} >✕</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="form-group" style={{ marginBottom: 20, border: '1px solid var(--ui-border)', padding: 15, borderRadius: 8, background: 'transparent' }}>
                            <label style={{ fontSize: '0.85em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.courseStudents || 'Студенти на курсі'}</label>
                            <input 
                                list="edit-student-list" 
                                placeholder={t.admin_ui_81 || '🔍 Шукати студента для зарахування...'} 
                                value={studentEditSearch} 
                                onChange={e => {
                                    const val = e.target.value;
                                    setStudentEditSearch(val);
                                    const found = users.find(u => u.role === 'student' && `${u.fullName} (@${u.username})` === val);
                                    if (found && !editCourseStudents.includes(found.id)) {
                                        setEditCourseStudents(prev => [...prev, found.id]);
                                        setStudentEditSearch('');
                                    }
                                }} 
                                autoComplete="off"
                                style={{ margin: 0, width: '100%', marginBottom: 10 }} 
                            />
                            <datalist id="edit-student-list">
                                {users.filter(u => u.role === 'student' && !editCourseStudents.includes(u.id)).map(s => (
                                    <option key={s.id} value={`${s.fullName} (@${s.username})`} />
                                ))}
                            </datalist>
                            <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginBottom: 6 }}>{t.enrolledCount || 'Зараховано:'} {editCourseStudents.length} {t.studentsSuffix || 'студентів'}</div>
                            {editCourseStudents.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 150, overflowY: 'auto', padding: '5px 0' }}>
                                    {editCourseStudents.map(sid => {
                                        const s = users.find(u => u.id === sid);
                                        if (!s) return null;
                                        return (
                                            <div key={sid} style={{ padding: '4px 8px', fontSize: '0.85em', borderRadius: 4, border: '1px solid #3498db', color: '#3498db', display: 'flex', alignItems: 'center', gap: 6, userSelect: 'none' }}>
                                                <span>{s.fullName} <b>({s.groupName || (t.noGroup || 'Без групи')})</b></span>
                                                <span onClick={() => toggleEditStudent(sid)} style={{ cursor: 'pointer', color: '#e74c3c', fontSize: '1.2em' }}>&times;</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        {/* ── Bulk add students to existing course ── */}
                        <div style={{ marginTop: 20, border: '1px solid var(--ui-border)', borderRadius: 8, padding: 15, background: 'transparent' }}>
                            <div style={{ fontWeight: 600, marginBottom: 12, fontSize: '0.9em', color: 'var(--text-color)' }}>📥 {t.bulkAddStudents || 'Bulk add students (by file or group)'}</div>

                            {/* Group selector */}
                            <div style={{ marginBottom: 10 }}>
                                <label style={{ fontSize: '0.82em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_65 || 'Groups'}</label>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 100, overflowY: 'auto' }}>
                                    {groups.map(g => (
                                        <span
                                            key={g.name}
                                            onClick={() => setAddStudentsGroups(prev =>
                                                prev.includes(g.name) ? prev.filter(x => x !== g.name) : [...prev, g.name]
                                            )}
                                            style={{
                                                padding: '3px 10px', borderRadius: 12, fontSize: '0.82em', cursor: 'pointer',
                                                background: addStudentsGroups.includes(g.name) ? 'var(--primary-color)' : 'var(--ui-bg)',
                                                color: addStudentsGroups.includes(g.name) ? '#fff' : 'var(--text-color)',
                                                userSelect: 'none', border: '1px solid var(--ui-border)'
                                            }}
                                        >{g.name} ({g.count})</span>
                                    ))}
                                </div>
                            </div>

                            {/* File upload */}
                            <div style={{ marginBottom: 10 }}>
                                <label style={{ fontSize: '0.82em', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{t.admin_ui_66 || 'або файл зі списком (.docx / .pdf / .xlsx)'}</label>
                                <input
                                    type="file"
                                    accept=".docx,.pdf,.xlsx,.xls"
                                    style={{ fontSize: '0.85em' }}
                                    onChange={e => setAddStudentsFile(e.target.files[0] || null)}
                                />
                                {addStudentsFile && <span style={{ fontSize: '0.8em', color: '#27ae60', marginLeft: 6 }}>✅ {addStudentsFile.name}</span>}
                            </div>

                            {addStudentsErr && <div style={{ color: '#e74c3c', fontSize: '0.85em', marginBottom: 8 }}>⚠️ {addStudentsErr}</div>}
                            {addStudentsResult && (
                                <div style={{ color: '#27ae60', fontSize: '0.85em', marginBottom: 8 }}>
                                    ✅ Додано: <b>{addStudentsResult.enrolledCount}</b>
                                    {addStudentsResult.notFoundNames?.length > 0 && (
                                        <span style={{ color: '#e74c3c' }}> · Не знайдено: {addStudentsResult.notFoundNames.join(', ')}</span>
                                    )}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={handleAddStudentsToExistingCourse}
                                disabled={addStudentsLoading}
                                style={{ background: '#3498db', margin: 0, padding: '8px 16px', fontSize: '0.88em', opacity: addStudentsLoading ? 0.7 : 1 }}
                            >
                                {addStudentsLoading ? '⏳ Adding...' : '📥 Add students'}
                            </button>
                        </div>

                        <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                            <Link to={`/course/${editCourseModal.id}`} style={{ textDecoration: 'none' }}>
                                <button type="button" style={{ background: '#3498db', color: 'white', display: 'flex', alignItems: 'center', gap: 6, margin: 0, padding: '8px 12px' }} title={t.admin_ui_82 || 'Log in as Lecturer'}>👁️ Go to course</button>
                            </Link>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button type="button" style={{ background: '#95a5a6' }} onClick={() => setEditCourseModal(null)}>{t.cancel || 'Cancel'}</button>
                                <button type="submit" style={{ background: '#27ae60' }}>💾 {t.saveChanges || 'Save changes'}</button>
                            </div>
                        </div>
                    </form>
                )}
            </Modal>

            {/* ══ TICKETS TAB ══════════════════════════════════════════════ */}
            {tab === 'tickets' && (
                <div className="card">
                    <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--border-color)', paddingBottom: 10 }}>💬 {t.tickets}</h3>
                    <input 
                        type="text" 
                        placeholder={t.searchTickets} 
                        value={ticketSearch}
                        onChange={e => setTicketSearch(e.target.value)}
                        style={{ marginBottom: 15, background: 'var(--bg-color)', color: 'var(--text-color)', border: '1px solid var(--border-color)' }}
                    />
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                        {tickets
                            .filter(tk => tk.topic?.toLowerCase().includes(ticketSearch.toLowerCase()) || tk.message?.toLowerCase().includes(ticketSearch.toLowerCase()))
                            .map(tk => (
                            <div key={tk.id} style={{ border: '1px solid var(--border-color)', borderRadius: 8, padding: 15, backgroundColor: tk.status === 'resolved' ? 'var(--bg-color)' : 'var(--card-bg)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                    <h4 style={{ margin: 0 }}>#{tk.id} - {tk.topic}</h4>
                                    <div>
                                        {tk.status === 'open' && <span className="badge badge-danger">{t.statusOpen}</span>}
                                        {tk.status === 'in_progress' && <span className="badge badge-warning">{t.statusInProgress}</span>}
                                        {tk.status === 'resolved' && <span className="badge badge-success">{t.statusResolved}</span>}
                                    </div>
                                </div>
                                <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginBottom: 10 }}>
                                    {t.from} {tk.author?.fullName} ({tk.author?.role}) • {new Date(tk.createdAt).toLocaleString()}
                                </div>
                                <p style={{ margin: '0 0 15px 0', whiteSpace: 'pre-wrap', backgroundColor: 'var(--bg-color)', color: 'var(--text-color)', padding: 10, borderRadius: 6 }}>
                                    {tk.message}
                                </p>
                                
                                {tk.screenshot && (
                                    <div style={{ marginBottom: 15 }}>
                                        <a href={`/api/tickets/image/${tk.screenshot}`} target="_blank" rel="noreferrer" style={{ color: 'var(--primary-color)', textDecoration: 'none', fontWeight: 'bold' }}>
                                            📷 {t.viewScreenshot}
                                        </a>
                                    </div>
                                )}
                                
                                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ fontSize: '0.85em', color: 'var(--text-muted)' }}>
                                        {tk.assignedTo ? `${t.assignedTo} ${tk.assignee?.fullName || 'Адмін'}` : t.awaitingAdmin}
                                    </div>
                                    <div style={{ display: 'flex', gap: 10 }}>
                                        {tk.status === 'open' && (
                                            <button className="btn-small btn-warning" onClick={() => handleTicketStatus(tk.id, 'in_progress')}>
                                                {t.takeInProgress}
                                            </button>
                                        )}
                                        {tk.status === 'in_progress' && user.id === tk.assignedTo && (
                                            <button className="btn-small btn-success" onClick={() => handleTicketStatus(tk.id, 'resolved')}>
                                                {t.markResolved}
                                            </button>
                                        )}
                                        {tk.status === 'resolved' && (
                                             <button className="btn-small btn-danger" onClick={() => handleTicketStatus(tk.id, 'open')}>
                                                {t.reopen}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {tickets.length === 0 && <div style={{ color: 'var(--text-muted)' }}>{t.admin_ui_67 || 'Немає звернень.'}</div>}
                    </div>
                </div>
            )}
        </div>
        {confirm && (
            <ConfirmModal
                show={confirm.show}
                title={confirm.title}
                message={confirm.message}
                confirmText={confirm.confirmText}
                confirmStyle={confirm.confirmStyle}
                promptLabel={confirm.promptLabel}
                promptExpected={confirm.promptExpected}
                onConfirm={confirm.onConfirm}
                onCancel={() => setConfirm(null)}
            />
        )}
        </>
    );
}
