import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';
import { EditorProvider, Editor, Toolbar, BtnUndo, BtnRedo, Separator, BtnBold, BtnItalic, BtnUnderline, BtnStrikeThrough, BtnNumberedList, BtnBulletList, BtnStyles, BtnClearFormatting } from 'react-simple-wysiwyg';
import Skeleton from '../components/Skeleton';
import ConfirmModal from '../components/ConfirmModal';

function linkify(text) {
    if (!text) return '';
    // (?<!["']) prevents matching URLs that are immediately preceded by a quote (like in href="https://...")
    // [^\s<"']+ stops matching if it encounters a space, tag bracket, or quote.
    return text.replace(/(?<!["'])(https?:\/\/[^\s<"']+)/g, '<a href="$1" target="_blank" style="color:#3498db;text-decoration:underline">$1</a>');
}

function Modal({ show, onClose, children, preventClickOut = false, hideCross = false }) {
    useEffect(() => {
        if (show) document.body.style.overflow = 'hidden';
        else document.body.style.overflow = '';
        return () => { document.body.style.overflow = ''; };
    }, [show]);

    if (!show) return null;
    return (
        <div className="modal" style={{ display: 'block' }} onClick={preventClickOut ? undefined : (e) => { if (e.target.classList.contains('modal')) onClose(); }}>
            <div className="modal-content">
                {!hideCross && <span className="close" onClick={onClose}>×</span>}
                {children}
            </div>
        </div>
    );
}

// File submission component for student
function SubmissionCell({ assignment, mySubmissions, onRefresh, course, grade, t }) {
    const [uploading, setUploading] = useState(false);
    const [err, setErr] = useState('');
    const [confirm, setConfirm] = useState(null);
    const inputRef = useRef();
    const sub = mySubmissions.find(s => s.assignmentId === assignment.id);

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true); setErr('');
        const fd = new FormData();
        fd.append('file', file);
        fd.append('assignmentId', assignment.id);
        fd.append('assignmentTitle', assignment.title);
        try {
            await axios.post('/api/submissions/upload', fd, { withCredentials: true });
            onRefresh();
        } catch (er) {
            console.error('Upload Error:', er.response?.data?.error || er.message || er);
            setErr(t.uploadErrorMsg || 'Не вдалося завантажити файл. Спробуйте пізніше.');
        } finally {
            setUploading(false);
            if (inputRef.current) inputRef.current.value = '';
        }
    };

    const handleDelete = async () => {
        setConfirm({ show: true, title: t.revokeWorkTitle || 'Відкликати роботу?', message: t.revokeWorkMsg || 'Зданий файл буде видалено. Цю дію неможливо відмінити.', confirmText: t.revokeBtn || 'Відкликати', confirmStyle: 'warning', onConfirm: async () => {
            setConfirm(null);
            await axios.delete(`/api/submissions/${sub.id}`, { withCredentials: true });
            onRefresh();
        }});
    };

    return (
        <div style={{ marginTop: 8 }}>
            {sub ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <a href={sub.viewUrl} target="_blank" rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', background: '#e8f4fd', border: '1px solid #3498db', borderRadius: 20, color: '#3498db', fontSize: '0.82em', fontWeight: '600', textDecoration: 'none' }}>
                        📎 {sub.fileName.length > 20 ? sub.fileName.slice(0, 20) + '…' : sub.fileName}
                    </a>
                    {!(grade && grade.score !== null) && (
                        <button onClick={handleDelete} style={{ background: 'none', border: 'none', color: '#e74c3c', cursor: 'pointer', padding: '2px 4px', fontSize: '1em', boxShadow: 'none' }} title={t.revokeBtn || "Відкликати"}>🗑️</button>
                    )}
                </div>
            ) : assignment.allowFileUpload !== false ? (
                <label style={{ cursor: course?.isArchived ? 'not-allowed' : 'pointer' }}>
                    <input ref={inputRef} type="file" accept=".pdf" style={{ display: 'none' }} onChange={handleUpload} disabled={uploading || course?.isArchived} />
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', background: uploading ? '#eee' : (course?.isArchived ? '#f9f9f9' : '#f0f7ff'), border: course?.isArchived ? '1px dashed #ccc' : '1px dashed #3498db', borderRadius: 20, color: uploading || course?.isArchived ? '#999' : '#3498db', fontSize: '0.85em', fontWeight: '600' }}>
                        {uploading ? (t.uploading || '⏳ Завантаження...') : (t.submitWork || '📤 Здати роботу')}
                    </span>
                </label>
            ) : (
                <span style={{ color: '#999', fontSize: '0.85em' }}>{t.fileUploadDisabled || 'Завантаження вимкнено'}</span>
            )}
            {err && (
                <Modal show={true} onClose={() => setErr('')} hideCross={true}>
                    <h3 style={{ color: '#e74c3c', marginTop: 0 }}>{t.uploadErrorTitle || 'Помилка завантаження'}</h3>
                    <div style={{ background: '#fef0f0', padding: 10, borderRadius: 6, borderLeft: '4px solid #e74c3c', margin: '10px 0', overflowWrap: 'anywhere', wordBreak: 'break-all', whiteSpace: 'pre-wrap', maxHeight: '250px', overflowY: 'auto', color: '#555', fontSize: '0.95em' }}>
                        {err}
                    </div>
                    <div style={{ marginTop: 15, textAlign: 'right' }}>
                        <button className="btn-small btn-danger" onClick={() => setErr('')}>{t.closeBtn || 'Закрити'}</button>
                    </div>
                </Modal>
            )}
            {confirm && (
                <ConfirmModal
                    show={confirm.show}
                    title={confirm.title}
                    message={confirm.message}
                    confirmText={confirm.confirmText}
                    confirmStyle={confirm.confirmStyle}
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)}
                />
            )}
        </div>
    );
}



export default function Course() {
    const { id } = useParams();
    const { user } = useAuth();
    const t = useT();
    const [data, setData] = useState(null);
    const [mySubmissions, setMySubmissions] = useState([]);
    const [search, setSearch] = useState('');
    const [saveStatus, setSaveStatus] = useState('');
    const [modal, setModal] = useState(null);
    const [editAsg, setEditAsg] = useState(null);
    const [reviewState, setReviewState] = useState(null);
    const [tempCode, setTempCode] = useState(null);
    const [tempExpires, setTempExpires] = useState(null);

    const [comments, setComments] = useState({});
    // Edit course modal state
    const [editDesc, setEditDesc] = useState('');
    const [linkPromptUrl, setLinkPromptUrl] = useState('');
    const [showLinkPrompt, setShowLinkPrompt] = useState(false);
    const savedSelection = useRef(null);
    // Shared confirm modal state
    const [confirm, setConfirm] = useState(null);

    const fetchData = () => {
        axios.get(`/api/courses/${id}`, { withCredentials: true }).then(r => {
            setData(r.data);
            const cm = {};
            r.data.allGrades?.forEach(g => { cm[`${g.studentId}_${g.assignmentId}`] = g.comment || ''; });
            setComments(cm);
            if (r.data.course?.tempJoinCode) {
                setTempCode(r.data.course.tempJoinCode);
                setTempExpires(r.data.course.tempJoinCodeExpires);
            }
        });
    };

    const fetchMySubmissions = () => {
        if (user?.role === 'student') {
            axios.get('/api/submissions/my', { withCredentials: true }).then(r => setMySubmissions(r.data));
        }
    };

    useEffect(() => { fetchData(); fetchMySubmissions(); }, [id]);

    const handleGenerateTempCode = async () => {
        try {
            const res = await axios.post(`/api/course/${id}/temp-code`, {}, { withCredentials: true });
            setTempCode(res.data.tempJoinCode);
            setTempExpires(res.data.expires);
            toast.success(t.tempCodeSuccess || 'Тимчасовий код створено! Він діє 24 години.');
        } catch (e) {
            toast.error(e.response?.data?.error || t.tempCodeError || 'Помилка генерації коду');
        }
    };

    const saveAllGrades = async () => {
        setSaveStatus('saving');
        const updates = [];
        data.students?.forEach(s => {
            data.assignments?.forEach(a => {
                const scoreEl = document.getElementById(`grade_${s.id}_${a.id}`);
                const score = scoreEl ? scoreEl.value : '';
                const comment = comments[`${s.id}_${a.id}`] || '';
                if (score !== '' || comment !== '') updates.push({ studentId: s.id, assignmentId: a.id, score, comment });
            });
        });
        try {
            await axios.post('/api/grades/save-all', { courseId: id, updates }, { withCredentials: true });
            setSaveStatus('saved'); setTimeout(() => setSaveStatus(''), 2000); fetchData();
        } catch { setSaveStatus('error'); setTimeout(() => setSaveStatus(''), 2000); }
    };

    const openReview = (student, assignment, grade, submission) => {
        const commentKey = `${student.id}_${assignment.id}`;
        const existingComment = comments[commentKey] !== undefined ? comments[commentKey] : (grade ? grade.comment : '');
        setReviewState({ student, assignment, grade, submission, tempComment: existingComment, tempGrade: grade?.score || '' });
        setModal('reviewWork');
    };

    const saveReview = async () => {
        const { student, assignment, tempComment, tempGrade } = reviewState;
        
        // Update comments local state
        setComments(prev => ({ ...prev, [`${student.id}_${assignment.id}`]: tempComment }));
        
        // Update the table input element so `saveAllGrades` behaves correctly
        const scoreEl = document.getElementById(`grade_${student.id}_${assignment.id}`);
        if (scoreEl) scoreEl.value = tempGrade;

        // Optionally autosave immediately
        await axios.post('/api/grades/save-all', { courseId: id, updates: [{ studentId: student.id, assignmentId: assignment.id, score: tempGrade, comment: tempComment }] }, { withCredentials: true });
        
        setModal(null);
        fetchData();
    };
    const handleEditCourse = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd);
        body.description = editDesc; // use controlled textarea value
        await axios.post('/api/course/update', body, { withCredentials: true });
        setModal(null);
        fetchData();
    };

    const openEditCourseModal = () => {
        setEditDesc(data.course.description || '');
        setModal('editCourse');
    };

    const handleArchiveCourse = async () => {
        setConfirm({
            show: true,
            title: t.archiveCourseConfirmTitle || '📦 Архівувати курс?',
            message: t.archiveCourseConfirmMsg || 'Після архівування редагування буде заблоковано. Відновити може лише адміністратор.',
            confirmText: t.archiveBtn || 'Архівувати',
            confirmStyle: 'neutral',
            onConfirm: async () => {
                setConfirm(null);
                try {
                    await axios.post(`/api/course/${course.id}/archive`, {}, { withCredentials: true });
                    fetchData();
                } catch (err) {
                    alert(err.response?.data?.error || 'Помилка');
                }
            }
        });
    };

    const openLinkPrompt = (e) => {
        e.preventDefault();
        const sel = window.getSelection();
        if (sel.rangeCount > 0) {
            savedSelection.current = sel.getRangeAt(0).cloneRange();
        } else {
            savedSelection.current = null;
        }
        setLinkPromptUrl('');
        setShowLinkPrompt(true);
    };

    const confirmLink = () => {
        setShowLinkPrompt(false);
        if (!linkPromptUrl) return;
        
        const ce = document.querySelector('.rsw-ce');
        if (ce) ce.focus(); // focus editor before restoring selection

        if (savedSelection.current) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(savedSelection.current);
        }

        document.execCommand('createLink', false, linkPromptUrl);
        
        if (ce) ce.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const formatForDatetimeLocal = (isoString) => {
        if (!isoString) return '';
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return '';
        const pad = n => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const handleCreateAsg = async (e) => { 
        e.preventDefault(); 
        const fd = new FormData(e.target); 
        const body = Object.fromEntries(fd); 
        if (body.deadline) body.deadline = new Date(body.deadline).toISOString(); 
        body.allowFileUpload = fd.get('allowFileUpload') === 'on';
        await axios.post('/api/assignment/create', body, { withCredentials: true }); 
        setModal(null); 
        fetchData(); 
    };
    const handleUpdateAsg = async (e) => { 
        e.preventDefault(); 
        const fd = new FormData(e.target); 
        const body = Object.fromEntries(fd); 
        if (body.deadline) body.deadline = new Date(body.deadline).toISOString(); 
        body.allowFileUpload = fd.get('allowFileUpload') === 'on';
        await axios.post('/api/assignment/update', body, { withCredentials: true }); 
        setModal(null); 
        fetchData(); 
    };
    const handleDeleteAsg = async () => { 
        setConfirm({
            show: true,
            title: t.deleteAssignmentTitle || 'Видалити завдання?',
            message: (t.deleteAssignmentMsg || '"«{title}»" буде видалено разом з усіма оцінками. Цю дію неможливо відмінити.').replace('{title}', editAsg?.title),
            confirmText: t.delete || 'Видалити',
            confirmStyle: 'danger',
            onConfirm: async () => {
                setConfirm(null);
                await axios.post('/api/assignment/delete', { id: editAsg.id }, { withCredentials: true });
                setModal(null);
                fetchData();
            }
        });
    };

    if (!data) return (
        <div className="container">
            <Skeleton height="40px" width="100px" style={{ marginBottom: 20 }} />
            <Skeleton height="150px" borderRadius="10px" style={{ marginBottom: 20 }} />
            <Skeleton height="400px" borderRadius="10px" />
        </div>
    );
    const { course, assignments } = data;
    const myRole = data.myRole; // 'lecturer' | 'practitioner' | undefined
    const isLecturer = myRole === 'lecturer';
    const isTeacherView = user?.role === 'teacher' || user?.role === 'admin';
    const filteredStudents = (data.students || []).filter(s => !search || s.fullName?.toLowerCase().includes(search.toLowerCase()) || s.groupName?.toLowerCase().includes(search.toLowerCase()));
    const btnLabel = saveStatus === 'saving' ? '⏳ Saving...' : saveStatus === 'saved' ? '✅ Saved' : saveStatus === 'error' ? '❌ Error' : `💾 ${t.save}`;


    return (
        <>
        <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <Link to="/dashboard" className="btn-back"><span>←</span> {t.backBtn?.replace('← ', '') || 'Назад'}</Link>
                {/* Only lecturer can edit course. Hidden if archived. */}
                {!course.isArchived && isTeacherView && isLecturer && <button className="btn-warning" onClick={openEditCourseModal}>{t.editCourse}</button>}
                {isTeacherView && isLecturer && !course.isArchived && (
                    <button onClick={handleArchiveCourse} style={{ background: '#7f8c8d', color: 'white', border: 'none', borderRadius: 6, padding: '10px 18px', cursor: 'pointer', fontWeight: 'bold' }}>
                        {t.archiveBtn || 'Архівувати курс'}
                    </button>
                )}
                {isTeacherView && (
                    <a href={`/api/courses/${course.id}/export`} target="_blank" rel="noreferrer" className="btn-success" style={{ textDecoration: 'none', padding: '10px 20px', borderRadius: 5, display: 'inline-flex', alignItems: 'center', fontWeight: 'bold' }}>
                        {t.exportExcel || 'Експорт (Excel)'}
                    </a>
                )}
            </div>

            <div className="card">
                <div style={{ wordWrap: 'break-word' }}>
                    <h1 style={{ marginBottom: 10, fontSize: '2.2em', lineHeight: 1.2 }}>{course.title}</h1>
                    {course.description && <div className="course-description-content" style={{ color: '#555', whiteSpace: 'pre-wrap', marginBottom: 15 }} dangerouslySetInnerHTML={{ __html: linkify(course.description) }} />}
                    {data.allowJoinByCode && (
                        <div style={{ background: '#f1f5f9', display: 'inline-block', padding: '5px 15px', borderRadius: 20, marginBottom: 10 }}>
                            <small style={{ color: '#555', fontWeight: 'bold' }}>{t.permanentCode || 'Постійний Код: '}<span style={{ color: 'var(--primary-color)', fontSize: '1.1em' }}>{course.joinCode}</span></small>
                        </div>
                    )}
                    {isTeacherView && (
                        <div style={{ marginTop: 5 }}>
                            <button onClick={handleGenerateTempCode} className="btn-small" style={{ marginBottom: 10, background: '#8e44ad' }}>{t.generateCode24h || 'Згенерувати код (24 год)'}</button>
                            {tempCode && new Date(tempExpires) > new Date() && (
                                <div style={{ background: '#fff3cd', border: '1px solid #ffeeba', color: '#856404', padding: '8px 15px', borderRadius: 8, display: 'inline-block', marginLeft: 10 }}>
                                    {t.tempCodeLabel || 'Тимчасовий код: '} <strong style={{ fontSize: '1.1em' }}>{tempCode}</strong> <small>({t.validUntil || 'до'} {new Date(tempExpires).toLocaleString(t.lang === 'en' ? 'en-US' : 'uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})</small>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* TEACHER VIEW */}
            {isTeacherView && (
                <>
                    {course.isArchived && (() => {
                        const dateStr = course.archivedAt
                            ? new Date(course.archivedAt).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                            : null;
                        return (
                            <div style={{ background: '#f0f4f8', border: '1px solid #7f8c8d', color: '#555', padding: '12px 18px', borderRadius: 8, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span style={{ fontSize: '1.4em' }}>📦</span>
                                <div>
                                    <strong>{t.courseArchivedBlock || 'Курс архівовано.'}</strong> {t.editingLocked || 'Редагування заблоковано.'}
                                    {dateStr && <span style={{ display: 'block', fontSize: '0.85em', color: '#888', marginTop: 2 }}>{t.archivedDate || 'Архівовано:'} {dateStr}</span>}
                                </div>
                            </div>
                        );
                    })()}
                    <div className="toolbar-card">
                        <input type="text" placeholder={t.search || 'Пошук...'} value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1 }} />
                        {!course.isArchived && <button type="button" className="btn-success" onClick={saveAllGrades} style={{ whiteSpace: 'nowrap' }} disabled={saveStatus === 'saving'}>{btnLabel}</button>}
                    </div>

                    <div className="card" style={{ padding: 0 }}>
                        <div className="table-wrapper">
                            <table id="gradingTable">
                                <thead style={{ background: '#f8f9fa' }}>
                                    <tr>
                                        <th className="sticky-col-header-1" style={{ paddingLeft: 25, textTransform: 'none' }}>{t.student}</th>
                                        <th className="sticky-col-header-2" style={{ textAlign: 'center', textTransform: 'none' }}>{t.group}</th>
                                        {assignments.map(a => (
                                            <th key={a.id} style={{ textAlign: 'center', minWidth: 120, textTransform: 'none' }}>
                                                <div style={{ marginBottom: 5, fontWeight: 'bold' }}>{a.title}</div>
                                                <small style={{ color: '#999', fontWeight: 'normal' }}>max: {a.maxScore}</small>
                                                <div style={{ marginTop: 5, display: 'flex', gap: 4, justifyContent: 'center' }}>
                                                    {!course.isArchived && <button type="button" className="btn-small" style={{ background: '#ecf0f1', color: '#333', padding: '2px 8px' }}
                                                        onClick={() => { setEditAsg(a); setModal('editAsg'); }}>✎</button>}
                                                </div>
                                            </th>
                                        ))}
                                        <th className="sticky-col-header-right">
                                            {!course.isArchived && <button type="button" className="btn-add-asg" onClick={() => setModal('createAsg')} title={t.addAssignment}>+</button>}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredStudents.length === 0 ? (
                                        <tr>
                                            <td colSpan={assignments.length + 3} style={{ textAlign: 'center', padding: '40px 20px', color: '#777' }}>
                                                <div style={{ fontSize: '3em', marginBottom: 10 }}>📂</div>
                                                <h3 style={{ margin: '0 0 10px 0', color: '#555' }}>{t.noStudentsYet || 'Студентів ще немає'}</h3>
                                                {data.allowJoinByCode ? (
                                                    <p style={{ margin: 0 }}>{t.provideCodeDesc || 'Надайте студентам код курсу: '} <b style={{ color: 'var(--primary-color)' }}>{course.joinCode}</b></p>
                                                ) : (
                                                    <p style={{ margin: 0 }}>{t.generateCodeDesc || 'Згенеруйте тимчасовий код або додайте студентів самостійно.'}</p>
                                                )}
                                            </td>
                                        </tr>
                                    ) : (
                                    filteredStudents.map(student => (
                                        <tr key={student.id} className="student-row">
                                            <td className="student-name sticky-col-1" style={{ paddingLeft: 25 }}>
                                                <Link to={`/student/${student.id}`} className="student-link">{student.fullName}</Link>
                                            </td>
                                            <td className="student-group sticky-col-2" style={{ textAlign: 'center' }}>
                                                <span className="badge badge-info">{student.groupName}</span>
                                            </td>
                                            {assignments.map(a => {
                                                const grade = data.allGrades?.find(g => g.studentId === student.id && g.assignmentId === a.id);
                                                const score = grade && grade.score !== null ? grade.score : '';
                                                const commentKey = `${student.id}_${a.id}`;
                                                const hasComment = !!(comments[commentKey] || (grade && grade.comment));
                                                const submission = data.allSubmissions?.find(s => s.studentId === student.id && s.assignmentId === a.id);
                                                
                                                const now = new Date(); now.setHours(0, 0, 0, 0);
                                                const isOverdue = a.deadline && new Date(a.deadline) < now && (score === '' && !submission);
                                                
                                                let isLateSubmission = false;
                                                if (a.deadline && submission && submission.createdAt) {
                                                    const ddlDate = new Date(a.deadline);
                                                    ddlDate.setHours(23, 59, 59, 999);
                                                    if (new Date(submission.createdAt) > ddlDate) {
                                                        isLateSubmission = true;
                                                    }
                                                }
                                                
                                                const isRetake = score === '' && hasComment && (comments[commentKey]?.toLowerCase().includes('перездач') || grade?.comment?.toLowerCase().includes('перездач'));
                                                const inputBg = isRetake ? '#e2e8f0' : (isOverdue ? '#ffcccc' : (isLateSubmission ? '#fff3cd' : '#fff'));

                                                let defaultIcon = '✏️';
                                                if (submission) defaultIcon = '📂';
                                                else if (hasComment) defaultIcon = '💬';

                                                return (
                                                    <td key={a.id} style={{ textAlign: 'center', padding: '5px' }}>
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                                                            <input type="number" id={`grade_${student.id}_${a.id}`}
                                                                defaultValue={score} step="0.01" min="0" max={a.maxScore} disabled={course.isArchived}
                                                                style={{ width: 65, textAlign: 'center', padding: '6px 4px', height: 35, backgroundColor: course.isArchived ? '#f9f9f9' : inputBg, border: '1px solid #ccc', borderRadius: 4, cursor: course.isArchived ? 'not-allowed' : 'text' }}
                                                                onInput={e => { if (parseFloat(e.target.value) > a.maxScore) e.target.style.backgroundColor = '#ffcccc'; else e.target.style.backgroundColor = inputBg; }}
                                                            />
                                                            <button 
                                                                type="button" 
                                                                title="Перевірити роботу / Коментувати"
                                                                style={{ 
                                                                    background: 'none', border: 'none', cursor: 'pointer',
                                                                    fontSize: submission || hasComment ? '1.1em' : '0.9em', padding: 0, 
                                                                    opacity: (submission || hasComment) ? 1 : 0.3,
                                                                    filter: 'none'
                                                                }}
                                                                onClick={() => openReview(student, a, grade, submission)}>
                                                                {defaultIcon}
                                                            </button>
                                                        </div>
                                                    </td>
                                                );
                                            })}
                                            <td className="sticky-col-cell-right"></td>
                                        </tr>
                                    )))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* STUDENT VIEW */}
            {user?.role === 'student' && (
                <>
                    {course.isArchived && (() => {
                        const dateStr = course.archivedAt
                            ? new Date(course.archivedAt).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                            : null;
                        return (
                            <div style={{ background: '#f0f4f8', border: '1px solid #7f8c8d', color: '#555', padding: '12px 18px', borderRadius: 8, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span style={{ fontSize: '1.4em' }}>📦</span>
                                <div>
                                    <strong>{t.courseArchivedNoSubmit || 'Курс архівовано. Здавати нові роботи неможна.'}</strong>
                                    {dateStr && <span style={{ display: 'block', fontSize: '0.85em', color: '#888', marginTop: 2 }}>{t.archivedDate || 'Архівовано: '} {dateStr}</span>}
                                </div>
                            </div>
                        );
                    })()}
                    <div className="card">
                    <h3>{t.myScoresSubmits || 'Мої бали та здачі'}</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>{t.assignment}</th>
                                <th>{t.deadline}</th>
                                <th>{t.grade}</th>
                                <th>{t.dateAssigned || 'Дата оцінки'}</th>
                                <th>{t.grader || 'Хто оцінив'}</th>
                                <th>{t.submission || 'Здача'}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {assignments.length === 0 ? (
                                <tr>
                                    <td colSpan="6" style={{ textAlign: 'center', padding: '40px 20px', color: '#777' }}>
                                        <div style={{ fontSize: '3em', marginBottom: 10 }}>🏖️</div>
                                        <h3 style={{ margin: '0 0 10px 0', color: '#555' }}>{t.noAssignmentsYet || 'Завдань ще немає'}</h3>
                                        <p style={{ margin: 0 }}>{t.noAssignmentsDesc || 'Викладач поки не додав жодного завдання. Відпочивайте!'}</p>
                                    </td>
                                </tr>
                            ) : (
                            assignments.map(a => {
                                const grade = data.myGrades?.find(g => g.assignmentId === a.id);
                                const isRetake = grade && grade.score === null && grade.comment?.toLowerCase().includes('перездач');
                                return (
                                    <tr key={a.id} style={{ backgroundColor: isRetake ? '#f8fafc' : 'transparent' }}>
                                        <td>
                                            <strong style={{ color: isRetake ? '#64748b' : 'inherit' }}>{a.title}</strong>
                                            {a.testLink && (
                                                <a href={a.testLink} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginLeft: 8, fontSize: '0.85em', color: '#3498db', textDecoration: 'none', background: '#e8f4fd', padding: '2px 8px', borderRadius: 12, fontWeight: 'bold' }}>{t.openTest || '🔗 Відкрити тест'}</a>
                                            )}
                                            {grade?.comment && <><br /><small style={{ color: isRetake ? '#e74c3c' : '#3498db' }}>💬 {grade.comment}</small></>}
                                        </td>
                                        <td>{a.deadline ? a.deadline.slice(0, 10) : '—'}</td>
                                        <td>
                                            {isRetake ? (
                                                <span style={{ fontWeight: 'bold', fontSize: '0.9em', color: '#e74c3c', backgroundColor: '#fdeeea', padding: '4px 8px', borderRadius: '12px' }}>{t.retakeBadge || '🔄 Перездача'}</span>
                                            ) : (
                                                <><span style={{ fontWeight: 'bold', fontSize: '1.1em' }}>{grade?.score !== null && grade?.score !== undefined ? grade.score : '—'}</span> / {a.maxScore}</>
                                            )}
                                        </td>
                                        <td style={{ color: '#777', fontSize: '0.9em' }}>
                                            {grade?.updatedAt ? new Date(grade.updatedAt).toLocaleDateString('uk-UA') : '—'}
                                        </td>
                                        <td style={{ fontSize: '0.9em' }}>
                                            {grade?.graderName
                                                ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#555' }}>
                                                    {grade.graderName}
                                                  </span>
                                                : <span style={{ color: '#ccc' }}>—</span>
                                            }
                                        </td>
                                        <td>
                                            <SubmissionCell
                                                assignment={a}
                                                mySubmissions={mySubmissions}
                                                onRefresh={fetchMySubmissions}
                                                course={course}
                                                grade={grade}
                                                t={t}
                                            />
                                        </td>
                                    </tr>
                                );
                            }))}
                        </tbody>
                    </table>
                </div>
                </>
            )}

            {/* MODALS */}
            <Modal show={modal === 'editCourse'} onClose={() => setModal(null)} preventClickOut>
                <h3>{t.editCourse}</h3>
                <form onSubmit={handleEditCourse}>
                    <input type="hidden" name="id" value={course.id} />

                    {/* Title */}
                    <div className="form-group">
                        <label>{t.title}</label>
                        <input type="text" name="title" defaultValue={course.title} required />
                    </div>

                    {/* Description — WYSIWYG Editor */}
                    <div className="form-group">
                        <label>{t.desc}</label>
                        <EditorProvider>
                            <Editor
                                value={editDesc}
                                onChange={e => setEditDesc(e.target.value)}
                                containerProps={{ style: { backgroundColor: 'var(--input-bg)', color: 'var(--text-color)', minHeight: '350px', border: '2px solid var(--border-color)', borderRadius: '6px' } }}
                            >
                                <Toolbar>
                                    <BtnUndo />
                                    <BtnRedo />
                                    <Separator />
                                    <BtnBold />
                                    <BtnItalic />
                                    <BtnUnderline />
                                    <BtnStrikeThrough />
                                    <Separator />
                                    <BtnNumberedList />
                                    <BtnBulletList />
                                    <Separator />
                                    <button type="button" className="rsw-btn" title={t.addLink || "Додати посилання"} onMouseDown={openLinkPrompt}>
                                        <b style={{ fontSize: '1.2em' }}>🔗</b>
                                    </button>
                                    <Separator />
                                    <BtnStyles />
                                    <BtnClearFormatting />
                                </Toolbar>
                            </Editor>
                        </EditorProvider>
                        <small style={{ color: '#999', fontSize: '0.8em', display: 'block', marginTop: '8px' }}>{t.visualFormatHint || '* Ви можете форматувати текст візуально або додати кастомні посилання через форму вище.'}</small>
                    </div>

                    {/* Join code (read-only display) */}
                    {data.allowJoinByCode && (
                        <div className="form-group">
                            <label>{t.joinCode}</label>
                            <div style={{ padding: 10, background: '#eee', borderRadius: 6, color: '#555', fontFamily: 'monospace', fontSize: '1.1em' }}>{course.joinCode}</div>
                            <input type="hidden" name="joinCode" value={course.joinCode} />
                        </div>
                    )}

                    <button type="submit" style={{ width: '100%' }}>{t.saveChanges}</button>
                </form>
            </Modal>

            <Modal show={modal === 'createAsg'} onClose={() => setModal(null)}>
                <h3>{t.addAssignment}</h3>
                <form onSubmit={handleCreateAsg}>
                    <input type="hidden" name="courseId" value={id} />
                    <div className="form-group"><label>{t.title}</label><input type="text" name="title" placeholder={t.labTitlePlaceholder || "Назва лабораторної..."} required /></div>
                    <div className="form-group"><label>Max Score</label><input type="number" name="maxScore" placeholder="10" required /></div>
                    <div className="form-group"><label>{t.testUrlLabel || 'Посилання (URL)'}</label><input type="url" name="testLink" placeholder="https://forms.google.com/..." /></div>
                    <div className="form-group"><label>{t.deadline}</label><input type="datetime-local" name="deadline" min={new Date().toISOString().slice(0,16)} /></div>
                    <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input type="checkbox" name="allowFileUpload" id="allowFileUploadCreate" defaultChecked={true} style={{ width: 'auto', margin: 0 }} />
                        <label htmlFor="allowFileUploadCreate" style={{ marginBottom: 0 }}>{t.allowFileUpload || 'Дозволити завантаження файлів студентам'}</label>
                    </div>
                    <button type="submit" className="btn-success" style={{ width: '100%' }}>{t.createBtn || '+ Створити'}</button>
                </form>
            </Modal>

            <Modal show={modal === 'editAsg'} onClose={() => setModal(null)}>
                {editAsg && (<>
                    <h3>{t.editAssignment}</h3>
                    <form onSubmit={handleUpdateAsg}>
                        <input type="hidden" name="courseId" value={id} />
                        <input type="hidden" name="id" value={editAsg.id} />
                        <div className="form-group"><label>{t.title}</label><input type="text" name="title" defaultValue={editAsg.title} required /></div>
                        <div className="form-group"><label>Max Score</label><input type="number" name="maxScore" defaultValue={editAsg.maxScore} required /></div>
                        <div className="form-group"><label>{t.testUrlLabel || 'Посилання на тест (URL)'}</label><input type="url" name="testLink" defaultValue={editAsg.testLink} placeholder="https://forms.google.com/..." /></div>
                        <div className="form-group"><label>{t.deadline}</label><input type="datetime-local" name="deadline" defaultValue={formatForDatetimeLocal(editAsg.deadline)} min={new Date().toISOString().slice(0,16)} /></div>
                        <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <input type="checkbox" name="allowFileUpload" id="allowFileUploadEdit" defaultChecked={editAsg.allowFileUpload !== false} style={{ width: 'auto', margin: 0 }} />
                            <label htmlFor="allowFileUploadEdit" style={{ marginBottom: 0 }}>{t.allowFileUpload || 'Дозволити завантаження файлів студентам'}</label>
                        </div>
                        <button type="submit" style={{ width: '100%' }}>{t.saveChanges}</button>
                    </form>
                    <hr style={{ margin: '20px 0', border: 0, borderTop: '1px solid #eee' }} />
                    <button className="btn-danger" style={{ width: '100%' }} onClick={handleDeleteAsg}>🗑️ {t.delete}</button>
                </>)}
            </Modal>

            <Modal show={modal === 'reviewWork'} onClose={() => setModal(null)}>
                {reviewState && (<>
                    <h3>{t.reviewWorkTitle || 'Перевірка роботи:'} <span style={{ color: 'var(--primary-color)' }}>{reviewState.student.fullName}</span></h3>
                    <p style={{ margin: '0 0 15px 0', color: '#555', fontSize: '0.9em' }}>
                        {t.assignmentLabel || 'Завдання:'} {reviewState.assignment.title} {reviewState.assignment.deadline ? `(${reviewState.assignment.deadline.slice(0, 10)})` : ''}
                    </p>
                    
                    {reviewState.submission ? (
                        <div style={{ marginBottom: 20 }}>
                            <a href={reviewState.submission.viewUrl} target="_blank" rel="noreferrer"
                                style={{ display: 'block', textAlign: 'center', padding: '12px', background: '#e8f4fd', border: '1px solid #3498db', borderRadius: 8, color: '#3498db', fontWeight: 'bold', textDecoration: 'none' }}>
                                {t.openFileBtn || '📂 Відкрити файл'} ({reviewState.submission.fileName})
                            </a>
                            <p style={{ marginTop: 8, marginBottom: 0, fontSize: '0.9em', color: '#555', textAlign: 'left' }}>
                                {t.uploadDateLabel || 'Дата завантаження роботи:'} {new Date(reviewState.submission.createdAt).toLocaleDateString(t.lang === 'en' ? 'en-US' : 'uk-UA')}
                            </p>
                        </div>
                    ) : (
                        <div style={{ marginBottom: 20, padding: 10, background: '#f5f5f5', borderRadius: 8, color: '#777', textAlign: 'center', fontSize: '0.9em' }}>
                            {t.noFilesUploaded || 'Студент не завантажував файли на диск'}
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: 15, marginBottom: 15 }}>
                        <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                            <label style={{ fontSize: '0.85em' }}>{t.gradeMax ? t.gradeMax.replace('{max}', reviewState.assignment.maxScore) : `Оцінка (max ${reviewState.assignment.maxScore})`}</label>
                            <input type="number" step="0.01" min="0" max={reviewState.assignment.maxScore}
                                value={reviewState.tempGrade}
                                onChange={e => setReviewState(prev => ({...prev, tempGrade: e.target.value}))}
                                style={{ width: '100%', padding: '8px', fontSize: '1.05em' }}
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label style={{ fontSize: '0.85em' }}>{t.teacherCommentLabel || 'Коментар викладача'}</label>
                        <textarea rows="4" placeholder={t.feedbackPlaceholder || 'Введіть ваш відгук...'} style={{ width: '100%', padding: 10 }}
                            value={reviewState.tempComment}
                            onChange={e => setReviewState(prev => ({ ...prev, tempComment: e.target.value }))}
                        />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <button className="btn-small btn-warning" title={t.retakeHover || "Очистити бал і повернути на перездачу"} onClick={() => {
                            setReviewState(prev => ({ 
                                ...prev, 
                                tempGrade: '', 
                                tempComment: (prev.tempComment ? prev.tempComment + '\n' : '') + (t.retakeCommentMsg || 'На перездачу: виправте помилки та завантажте новий файл.') 
                            }));
                        }}>{t.sendToRetake || '🔄 На перездачу'}</button>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <button className="btn-small" style={{ background: '#95a5a6' }} onClick={() => setModal(null)}>{t.cancel || 'Скасувати'}</button>
                            <button className="btn-small btn-success" onClick={saveReview}>{t.saveBtn || '💾 Зберегти'}</button>
                        </div>
                    </div>
                </>)}
            </Modal>



            <Modal show={showLinkPrompt} onClose={() => setShowLinkPrompt(false)}>
                <h3>{t.addLinkTitle || '🔗 Додати посилання'}</h3>
                <div className="form-group" style={{ marginTop: 15 }}>
                    <label>{t.urlLabel || 'URL адреса'}</label>
                    <input 
                        type="url" 
                        placeholder="https://..." 
                        value={linkPromptUrl} 
                        onChange={e => setLinkPromptUrl(e.target.value)}
                        autoFocus
                    />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: 20 }}>
                    <button type="button" className="btn-small" style={{ background: '#95a5a6' }} onClick={() => setShowLinkPrompt(false)}>{t.cancel || 'Скасувати'}</button>
                    <button type="button" className="btn-small btn-success" onClick={confirmLink}>{t.confirmBtn || 'Підтвердити'}</button>
                </div>
            </Modal>
        </div>
        {confirm && (
            <ConfirmModal
                show={confirm.show}
                title={confirm.title}
                message={confirm.message}
                confirmText={confirm.confirmText}
                confirmStyle={confirm.confirmStyle}
                onConfirm={confirm.onConfirm}
                onCancel={() => setConfirm(null)}
            />
        )}
        </>
    );
}
