import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { useT } from '../context/useT';

export default function StudentView() {
    const { id } = useParams();
    const navigate = useNavigate();
    const t = useT();
    const [data, setData] = useState(null);

    useEffect(() => {
        axios.get(`/api/students/${id}`, { withCredentials: true })
            .then(r => setData(r.data))
            .catch(() => navigate('/search'));
    }, [id]);

    if (!data) return <div style={{ padding: 40, textAlign: 'center' }}>{t.loading}</div>;
    const { student, courses } = data;

    return (
        <div className="container">
            <div style={{ marginBottom: 20 }}>
                <button className="btn-back" onClick={() => navigate(-1)}><span>←</span> {t.back.replace('← ', '')}</button>
            </div>

            <div className="card" style={{ borderLeft: '5px solid var(--primary-color)' }}>
                <h2 style={{ margin: 0 }}>{student.fullName}</h2>
                <p style={{ color: 'var(--text-muted)', margin: '5px 0 0' }}>{t.group}: {student.groupName || '—'}</p>
            </div>

            {courses.length > 0 && (() => {
                const activeCourses = courses.filter(c => !c.isArchived && c.totalMax > 0);
                const totalCourses = courses.filter(c => c.totalMax > 0);

                const avgActive = activeCourses.length > 0 ? Math.round(activeCourses.reduce((acc, c) => acc + (c.totalScore / c.totalMax), 0) / activeCourses.length * 100) : 0;
                const avgTotal = totalCourses.length > 0 ? Math.round(totalCourses.reduce((acc, c) => acc + (c.totalScore / c.totalMax), 0) / totalCourses.length * 100) : 0;

                const pieData = [
                    { name: t.onTime, value: data.timeliness?.onTime || 0, color: '#27ae60' },
                    { name: t.late, value: data.timeliness?.late || 0, color: '#f39c12' },
                    { name: t.overdue, value: data.timeliness?.missing || 0, color: '#e74c3c' }
                ].filter(d => d.value > 0);

                const barData = courses.map(c => ({
                    name: c.title,
                    pct: c.totalMax > 0 ? Math.round((c.totalScore / c.totalMax) * 100) : 0,
                    isArchived: c.isArchived
                }));

                return (
                    <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 20 }}>
                            <div className="card" style={{ textAlign: 'center', padding: '20px 10px' }}>
                                <div style={{ fontSize: '2em', fontWeight: 'bold', color: avgActive >= 50 ? '#27ae60' : '#e74c3c' }}>{avgActive}%</div>
                                <div style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginTop: 5 }}>{t.avgScoreActive}</div>
                            </div>
                            <div className="card" style={{ textAlign: 'center', padding: '20px 10px' }}>
                                <div style={{ fontSize: '2em', fontWeight: 'bold', color: 'var(--text-color)' }}>{avgTotal}%</div>
                                <div style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginTop: 5 }}>{t.avgScoreAll}</div>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 20 }}>
                            {pieData.length > 0 && (
                                <div className="card">
                                    <h3 style={{ textAlign: 'center', margin: '0 0 10px 0' }}>{t.timelinessTitle}</h3>
                                    <div style={{ height: 250 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                                                    {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                                                </Pie>
                                                <RechartsTooltip />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )}
                            <div className="card">
                                <h3 style={{ textAlign: 'center', margin: '0 0 10px 0' }}>{t.successBySubject}</h3>
                                <div style={{ height: 250 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={(val) => val.length > 10 ? val.slice(0, 10) + '...' : val} />
                                            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                                            <RechartsTooltip formatter={(val) => [`${val}%`, t.pctCol]} />
                                            <Bar dataKey="pct" radius={[4, 4, 0, 0]}>
                                                {barData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.isArchived ? '#95a5a6' : (entry.pct >= 50 ? '#3498db' : '#e74c3c')} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </>
                );
            })()}

            {courses.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 40 }}>
                    <p style={{ color: 'var(--text-muted)' }}>{t.noCoursesStudent}</p>
                </div>
            ) : (
                <div className="card">
                    <h3>{t.studySection}</h3>
                    <div className="table-wrapper">
                        <table>
                            <thead><tr><th>{t.courseCol}</th><th>{t.scoreCol}</th><th>{t.pctCol}</th><th>{t.statusCol}</th></tr></thead>
                            <tbody>
                                {courses.map(c => {
                                    const pct = c.totalMax > 0 ? Math.round((c.totalScore / c.totalMax) * 100) : 0;
                                    return (
                                        <tr key={c.id}>
                                            <td><strong>{c.title}</strong><br /><small style={{ color: 'var(--text-muted)' }}>{c.teacherName}</small></td>
                                            <td><b>{c.totalScore}</b> / {c.totalMax}</td>
                                            <td><span style={{ fontWeight: 'bold', color: pct >= 50 ? '#27ae60' : '#e74c3c' }}>{pct}%</span></td>
                                            <td>{c.isAllCompleted ? <span className="badge badge-success">{t.completed}</span> : <span className="badge badge-warning">{t.inProgress}</span>}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
