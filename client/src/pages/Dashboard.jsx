import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';
import Skeleton from '../components/Skeleton';

export default function Dashboard() {
    const { user } = useAuth();
    const t = useT();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [showJoin, setShowJoin] = useState(false);
    const [openDetails, setOpenDetails] = useState({});
    const [error, setError] = useState('');
    const [showArchived, setShowArchived] = useState(false);

    useEffect(() => {
        axios.get('/api/dashboard', { withCredentials: true }).then(r => setData(r.data));
    }, []);

    // handleCreateCourse has been removed per requirements

    const handleJoinCourse = async (e) => {
        e.preventDefault();
        try {
            await axios.post('/api/course/join', { joinCode: e.target.elements.joinCode.value }, { withCredentials: true });
            window.location.reload();
        } catch (er) { setError(er.response?.data?.error || 'Помилка'); }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await axios.post('/api/admin/create-user', Object.fromEntries(fd), { withCredentials: true });
        window.location.reload();
    };

    const handleDeleteUser = async (id) => {
        if (!window.confirm(t.confirmDelete)) return;
        await axios.post('/api/admin/delete-user', { id }, { withCredentials: true });
        window.location.reload();
    };

    if (!data) return (
        <div className="container">
            <Skeleton height="80px" borderRadius="10px" style={{ marginBottom: 20 }} />
            <Skeleton height="200px" borderRadius="10px" style={{ marginBottom: 20 }} />
            <Skeleton height="150px" borderRadius="10px" />
        </div>
    );

    return (
        <div className="container">
            <div style={{ marginBottom: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2em', color: 'var(--text-color)' }}>{t.dashboard}</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: 5 }}>{t.welcome}, {user.fullName}</p>
                </div>
                {user.role === 'student' && (
                    <button onClick={() => setShowJoin(s => !s)} style={{ boxShadow: '0 4px 15px rgba(52, 152, 219, 0.4)' }}>
                        <span>+</span> {t.joinCourse}
                    </button>
                )}
            </div>

            {/* ADMIN */}
            {user.role === 'admin' && (
                <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                    <div style={{ fontSize: 52, marginBottom: 12 }}>🛡️</div>
                    <h2 style={{ margin: '0 0 8px', color: 'var(--text-color)' }}>{t.adminPanel}</h2>
                    <p style={{ color: 'var(--text-muted)', margin: '0 0 24px' }}>{t.adminPanelDesc}</p>
                    <Link to="/admin">
                        <button style={{ fontSize: '1.05em', padding: '12px 32px', boxShadow: '0 4px 15px rgba(52,152,219,0.4)' }}>
                            {t.openAdminPanel}
                        </button>
                    </Link>
                </div>
            )}

            {/* TEACHER */}
            {user.role === 'teacher' && (
                <>
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ margin: 0 }}>{t.myCourses}</h3>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                    onClick={() => setShowArchived(false)}
                                    style={{ padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: !showArchived ? 'var(--primary-color)' : 'var(--bg-color)', color: !showArchived ? 'white' : 'var(--text-color)' }}
                                >{t.active}</button>
                                <button
                                    onClick={() => setShowArchived(true)}
                                    style={{ padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: showArchived ? 'var(--text-muted)' : 'var(--bg-color)', color: showArchived ? 'white' : 'var(--text-color)' }}
                                >{t.archived} ({data.courses?.filter(c => c.isArchived).length || 0})</button>
                            </div>
                        </div>
                        <div className="table-wrapper">
                            <table>
                                <thead><tr><th>{t.title}</th><th>{t.role}</th><th>{t.code}</th><th>{t.studentsCount}</th><th>{t.assignmentsCount}</th><th>{t.actions}</th></tr></thead>
                                <tbody>
                                    {data.courses?.filter(c => showArchived ? c.isArchived : !c.isArchived).map(c => (
                                        <tr key={c.id} style={{ opacity: c.isArchived ? 0.7 : 1 }}>
                                            <td><strong>{c.title}</strong>{c.isArchived && <span className="badge" style={{ backgroundColor: 'var(--text-muted)', marginLeft: 8, fontSize: '0.75em' }}>{t.archiveBadge}</span>}</td>
                                            <td>
                                                {c.courseRole === 'lecturer'
                                                    ? <span className="badge badge-info">{t.lecturer}</span>
                                                    : <span className="badge" style={{ backgroundColor: '#9b59b6' }}>{t.practitioner}</span>
                                                }
                                            </td>
                                            <td>
                                                {data.allowJoinByCode ? 
                                                    <code style={{ background: 'var(--bg-color)', padding: '2px 5px', borderRadius: 4 }}>{c.joinCode}</code> 
                                                    : <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85em' }}>{t.disabled}</span>
                                                }
                                            </td>
                                            <td>{c.studentCount}</td>
                                            <td>{c.assignmentCount}</td>
                                            <td><Link to={`/course/${c.id}`}><button className="btn-small">{t.goToCourse}</button></Link></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* STUDENT */}
            {user.role === 'student' && (
                <>
                    {showJoin && (
                        <div className="card" style={{ borderLeft: '5px solid var(--primary-color)' }}>
                            <h3 style={{ marginTop: 0 }}>{t.joinNewCourse}</h3>
                            {error && <div className="login-error">⚠️ {error}</div>}
                            <form onSubmit={handleJoinCourse} className="flex-row">
                                <div style={{ flexGrow: 1 }}>
                                    <input type="text" name="joinCode" placeholder={t.enterCourseCode} required />
                                </div>
                                <button type="submit">{t.join}</button>
                                <button type="button" onClick={() => setShowJoin(false)} style={{ backgroundColor: 'var(--info)' }}>{t.cancel}</button>
                            </form>
                        </div>
                    )}
                    {(!data.courses || data.courses.length === 0) ? (
                        <div className="card empty-state" style={{ textAlign: 'center', padding: 60 }}>
                            <div style={{ fontSize: '3em', marginBottom: 15 }}>📂</div>
                            <h3>{t.noCoursesYet}</h3>
                            <p>{t.noCoursesDesc}</p>
                        </div>
                    ) : (
                        <div className="card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <h3 style={{ margin: 0 }}>{t.myCourses}</h3>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    <button
                                        onClick={() => setShowArchived(false)}
                                        style={{ padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: !showArchived ? 'var(--primary-color)' : 'var(--bg-color)', color: !showArchived ? 'white' : 'var(--text-color)' }}
                                    >{t.active}</button>
                                    <button
                                        onClick={() => setShowArchived(true)}
                                        style={{ padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 'bold', background: showArchived ? 'var(--text-muted)' : 'var(--bg-color)', color: showArchived ? 'white' : 'var(--text-color)' }}
                                    >{t.archived} ({data.courses?.filter(c => c.isArchived).length || 0})</button>
                                </div>
                            </div>
                            <div className="table-wrapper">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>{t.title}</th>
                                            <th>{t.grade} / {t.max}</th>
                                            <th>{t.teacher}</th>
                                            <th>{t.nextDeadline}</th>
                                            <th>{t.actions}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.courses.filter(c => showArchived ? c.isArchived : !c.isArchived).map((c, index) => {
                                            let titleColor = '#333333';
                                            if (c.isAllCompleted) titleColor = '#27ae60';
                                            else if (c.nextDeadline) {
                                                const now = new Date(); now.setHours(0, 0, 0, 0);
                                                const diffDays = Math.ceil((new Date(c.nextDeadline) - now) / 86400000);
                                                if (diffDays <= 7) titleColor = '#e74c3c';
                                                else if (diffDays <= 14) titleColor = '#f39c12';
                                            }
                                            const score = c.totalScore || 0, max = c.totalMax || 0;
                                            let scoreColor = '#e74c3c';
                                            if (max === 0) scoreColor = '#7f8c8d';
                                            else if (score >= max / 2) scoreColor = '#27ae60';
                                            const detailsKey = `d-${index}`;
                                            const rowStyle = c.isArchived ? { cursor: 'pointer', opacity: 0.6, background: 'var(--input-bg)' } : { cursor: 'pointer' };
                                            return (
                                                <React.Fragment key={c.id}>
                                                    <tr onClick={() => setOpenDetails(s => ({ ...s, [detailsKey]: !s[detailsKey] }))} style={rowStyle}>
                                                        <td>
                                                            <strong style={{ color: titleColor, fontSize: '1.1em' }}>{c.title}</strong> 
                                                            {c.isArchived && <span className="badge" style={{ backgroundColor: '#7f8c8d', marginLeft: 8, fontSize: '0.75em' }}>{t.archiveBadge || 'Архів'}</span>}
                                                            <small style={{ color: '#999', marginLeft: 6 }}>▼</small>
                                                        </td>
                                                        <td><span style={{ fontWeight: 'bold', color: scoreColor }}>{score}</span> <span style={{ color: '#ccc' }}>/</span> {max}</td>
                                                        <td>
                                                            <div style={{ marginBottom: 4 }}>
                                                                {c.lecturerName && c.lecturerName !== 'Unknown' ? c.lecturerName : t.notAssigned}
                                                            </div>
                                                            {c.practitioners?.length > 0 && (
                                                                <div style={{ fontSize: '0.85em', color: 'var(--text-muted)' }}>
                                                                    {c.practitioners.join(', ')}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td>{c.nextDeadline ? new Date(c.nextDeadline).toLocaleDateString(t.lang === 'en' ? 'en-US' : 'uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}</td>
                                                        <td><Link to={`/course/${c.id}`} onClick={e => e.stopPropagation()}><button className="btn-small">{t.goToCourse}</button></Link></td>
                                                    </tr>
                                                    {openDetails[detailsKey] && (
                                                        <tr style={{ background: 'var(--input-bg)' }}>
                                                            <td colSpan="5" style={{ padding: 20 }}>
                                                                <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 15 }}>
                                                                    <h4 style={{ marginTop: 0, marginBottom: 15, borderBottom: '1px solid var(--border-color)', paddingBottom: 10 }}>{t.assignment} Details</h4>
                                                                    {c.assignmentDetails?.length > 0 ? (
                                                                        <table className="inner-table">
                                                                            <thead><tr><th>{t.title}</th><th>{t.score}</th><th>{t.status}</th></tr></thead>
                                                                            <tbody>
                                                                                {c.assignmentDetails.map(a => {
                                                                                    const now = new Date(); now.setHours(0, 0, 0, 0);
                                                                                    let badge = <span className="badge" style={{ backgroundColor: 'var(--info)' }}>{t.activeBadge}</span>;
                                                                                    if (a.score > 0) badge = <span className="badge badge-success">{t.doneBadge}</span>;
                                                                                    else if (a.deadline) {
                                                                                        const diffDays = Math.ceil((new Date(a.deadline) - now) / 86400000);
                                                                                        if (diffDays <= 7) badge = <span className="badge badge-danger">{t.deadlineBadge}</span>;
                                                                                        else if (diffDays <= 14) badge = <span className="badge badge-warning">{t.deadlineBadge}</span>;
                                                                                    }
                                                                                    return (
                                                                                        <tr key={a.id}>
                                                                                            <td>{a.title}</td>
                                                                                            <td><b>{a.score}</b> / {a.maxScore}</td>
                                                                                            <td>{badge}</td>
                                                                                        </tr>
                                                                                    );
                                                                                })}
                                                                            </tbody>
                                                                        </table>
                                                                    ) : <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>{t.noAssignments}</p>}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
