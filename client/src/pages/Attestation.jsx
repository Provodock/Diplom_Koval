import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import Skeleton from '../components/Skeleton';
import ConfirmModal from '../components/ConfirmModal';
import { useT } from '../context/useT';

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

// ============================================================
// TEACHER: Attestation settings form rendered inline per course
// ============================================================
export function AttestationColumn({ prefix, label, settings, assignments, t }) {
    const safeSettings = settings || { mode: 'none' };
    const [mode, setMode] = useState(safeSettings.mode || 'none');
    const [logic, setLogic] = useState(safeSettings.logic || 'OR');
    const [scoreVal, setScoreVal] = useState(() => {
        if (safeSettings.mode === 'score') return safeSettings.value || '';
        if (safeSettings.mode === 'mixed') return safeSettings.value?.score || '';
        return '';
    });
    const [selectedIds, setSelectedIds] = useState(() => {
        if (safeSettings.mode === 'list') return Array.isArray(safeSettings.value) ? safeSettings.value : [];
        if (safeSettings.mode === 'mixed') return Array.isArray(safeSettings.value?.list) ? safeSettings.value.list : [];
        return [];
    });

    const toggleId = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const showScore = mode === 'score' || mode === 'mixed';
    const showList = mode === 'list' || mode === 'mixed';
    const showLogic = mode === 'mixed';

    return (
        <div className="att-column">
            <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--border-color)', paddingBottom: 10, color: 'var(--text-color)' }}>{label}</h3>

            {/* Hidden inputs carry the state to the form */}
            <input type="hidden" name={`${prefix}_mode`} value={mode} />
            {showLogic && <input type="hidden" name={`${prefix}_logic`} value={logic} />}
            {showScore && <input type="hidden" name={`${prefix}_score_val`} value={scoreVal} />}
            {showList && selectedIds.map(id => (
                <input key={id} type="hidden" name={`${prefix}_list_val`} value={id} />
            ))}

            {[
                { value: 'none', emoji: '⛔', label: t.notNeeded || 'Не потрібно' },
                { value: 'score', emoji: '🔢', label: t.scoreOnly || 'Тільки бали' },
                { value: 'list', emoji: '📝', label: t.assignmentsOnly || 'Тільки завдання' },
                { value: 'mixed', emoji: '🧩', label: t.mixedOption || 'Комбінація (Бали + Завдання)' },
            ].map(({ value, emoji, label: optLabel }, idx, arr) => (
                <React.Fragment key={value}>
                    <label className="att-option">
                        <input
                            type="radio"
                            name={`${prefix}_mode_display`}
                            value={value}
                            checked={mode === value}
                            onChange={() => setMode(value)}
                        />
                        <span>{emoji} {optLabel}</span>
                    </label>
                    {idx < arr.length - 1 && <div className="or-divider">{t.attOr || 'або'}</div>}
                </React.Fragment>
            ))}

            {/* Logic selector (AND / OR) — visible only for mixed */}
            {showLogic && (
                <div style={{ margin: '15px 0 15px 30px' }}>
                    <select
                        value={logic}
                        onChange={e => setLogic(e.target.value)}
                        style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--primary-color)', fontWeight: 'bold', background: 'var(--input-bg)' }}
                    >
                        <option value="OR">{t.orLogic || 'АБО (Виконати щось одне)'}</option>
                        <option value="AND">{t.andLogic || 'І (Виконати одночасно)'}</option>
                    </select>
                </div>
            )}

            {/* Score input */}
            {showScore && (
                <div className="att-input-box" style={{ marginTop: 15 }}>
                    <label style={{ fontSize: '0.9em', marginBottom: 5, display: 'block' }}>{t.minScoreLabel || 'Мінімальна кількість балів:'}</label>
                    <input
                        type="number"
                        placeholder="Напр. 30"
                        value={scoreVal}
                        onChange={e => setScoreVal(e.target.value)}
                    />
                </div>
            )}

            {/* Assignment list checkboxes */}
            {showList && (
                <div className="att-input-box att-list" style={{ marginTop: 15 }}>
                    <label style={{ fontSize: '0.9em', marginBottom: 5, display: 'block' }}>{t.selectMandatoryLabel || 'Оберіть обов\'язкові завдання:'}</label>
                    {!assignments || assignments.length === 0
                        ? <small style={{ color: 'gray' }}>{t.noAssignmentsCourse || 'Немає завдань у курсі'}</small>
                        : assignments.map(a => (
                            <label key={a.id} className="task-check">
                                <input
                                    type="checkbox"
                                    checked={selectedIds.includes(a.id)}
                                    onChange={() => toggleId(a.id)}
                                />
                                {a.title}
                            </label>
                        ))
                    }
                </div>
            )}
        </div>
    );
}

function TeacherCourseCard({ course, t }) {
    const [open, setOpen] = useState(false);
    const [msg, setMsg] = useState('');
    const [error, setError] = useState('');
    const [confirm, setConfirm] = useState(null);
    const isLocked = course.attestationsLocked || (course.createdAt && (Date.now() - new Date(course.createdAt)) > 21 * 24 * 60 * 60 * 1000);

    const handleLock = async () => {
        setConfirm({
            show: true,
            title: t.lockConditionsTitle || '🔒 Закрити умови атестації?',
            message: t.lockConditionsMsg || 'Після цього умови атестації неможливо буде змінити. Цю дію неможливо відмінити!',
            confirmText: t.lockForever || 'Закрити назавжди',
            confirmStyle: 'danger',
            onConfirm: async () => {
                setConfirm(null);
                try {
                    await axios.post('/api/attestation/lock', { courseId: course.id }, { withCredentials: true });
                    window.location.reload();
                } catch (err) {
                    setError(err.response?.data?.error || 'Помилка');
                }
            }
        });
    };

    // We use a key to force-remount columns when settings saved (to re-initialise state)
    const [formKey, setFormKey] = useState(0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMsg(''); setError('');

        const fd = new FormData(e.target);
        const body = {};
        for (const [key, val] of fd.entries()) {
            if (body[key] !== undefined) {
                body[key] = Array.isArray(body[key]) ? [...body[key], val] : [body[key], val];
            } else {
                body[key] = val;
            }
        }

        // Fix: mode comes from hidden input (name=att1_mode / att2_mode)
        // The display radios have a different name so they don't conflict

        try {
            await axios.post('/api/attestation/settings', body, { withCredentials: true });
            setMsg('✅ Збережено!');
            setFormKey(k => k + 1); // re-init column state from new saved values
            setTimeout(() => setMsg(''), 3000);
        } catch (err) {
            setError(err.response?.data?.error || 'Помилка збереження');
        }
    };

    return (
        <>
        <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
            {/* Header / summary row */}
            <div
                onClick={() => setOpen(o => !o)}
                style={{
                    padding: '20px 25px',
                    background: 'var(--card-bg)',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    userSelect: 'none',
                }}
            >
                <span style={{ fontWeight: 'bold', fontSize: '1.1em', color: 'var(--text-color)' }}>
                    📚 {course.title}{' '}
                    <small style={{ color: 'var(--text-muted)', fontWeight: 'normal' }}>({course.joinCode})</small>
                </span>
                <span style={{ fontSize: '0.85em', color: 'var(--primary-color)', fontWeight: 600 }}>
                    {t.manage || 'Налаштувати'} {open ? '▲' : '▼'}
                </span>
            </div>

            {/* Expandable settings panel */}
            {open && (
                <div style={{ padding: '25px', borderTop: '1px solid var(--border-color)', background: 'var(--input-bg)' }}>
                    {msg && (
                        <div style={{ background: '#f0fff0', color: '#27ae60', padding: '10px 15px', borderRadius: 6, marginBottom: 15, fontWeight: 600 }}>
                            {msg}
                        </div>
                    )}
                    {error && (
                        <div className="login-error" style={{ marginBottom: 15 }}>⚠️ {error}</div>
                    )}

                    <form onSubmit={handleSubmit} key={formKey}>
                        <input type="hidden" name="courseId" value={course.id} />

                        <div className="att-grid">
                            <AttestationColumn
                                prefix="att1"
                                label={t.att1 || 'Атестація 1'}
                                settings={course.att1Settings}
                                assignments={course.assignments}
                                t={t}
                            />
                            <AttestationColumn
                                prefix="att2"
                                label={t.att2 || 'Атестація 2'}
                                settings={course.att2Settings}
                                assignments={course.assignments}
                                t={t}
                            />
                        </div>

                        <div style={{
                            marginTop: 20,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderTop: '1px solid var(--border-color)',
                            paddingTop: 20,
                        }}>
                            {isLocked ? (
                                <div style={{ color: '#e74c3c', fontWeight: 'bold' }}>{t.conditionsLockedLabel || '🔒 Умови атестації зафіксовано'}</div>
                            ) : (
                                <div style={{ display: 'flex', gap: 10 }}>
                                    <button type="submit" className="btn-warning" style={{ gap: 8 }}>
                                        {t.saveConditionsBtn || '💾 Зберегти умови'}
                                    </button>
                                    <button type="button" onClick={handleLock} style={{ background: '#e74c3c', color: 'white', padding: '10px 15px', borderRadius: 6, border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
                                        {t.lockForever || '🔒 Закрити назавжди'}
                                    </button>
                                </div>
                            )}
                            <Link
                                to={`/attestation/manual/${course.id}`}
                                className="btn-success"
                                style={{
                                    textDecoration: 'none',
                                    padding: '10px 20px',
                                    borderRadius: 6,
                                    fontWeight: 600,
                                    fontSize: '0.95em',
                                    color: 'white',
                                    background: 'var(--success)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                }}
                            >
                                👥 {t.manualAttestationBtn || 'Перейти до виставлення атестації'} →
                            </Link>
                        </div>
                    </form>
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
                onConfirm={confirm.onConfirm}
                onCancel={() => setConfirm(null)}
            />
        )}
        </>
    );
}

// ============================================================
export default function Attestation() {
    const { user } = useAuth();
    const t = useT();
    const [data, setData] = useState(null);
    const [selectedCourse, setSelectedCourse] = useState(null);

    useEffect(() => {
        axios.get('/api/attestation', { withCredentials: true }).then(r => setData(r.data));
    }, []);

    if (!data) return (
        <div className="container">
            <Skeleton height="80px" borderRadius="10px" style={{ marginBottom: 20 }} />
            <Skeleton height="300px" borderRadius="10px" style={{ marginBottom: 20 }} />
        </div>
    );

    return (
        <div className="container">
            <div style={{ marginBottom: 20 }}>
                <Link to="/dashboard" className="btn-back"><span>←</span> {t.backBtn?.replace('← ', '') || 'Назад'}</Link>
            </div>
            <h1 style={{ color: 'var(--text-color)', marginBottom: 30 }}>{t.attestationTab || 'Атестація'}</h1>

            {/* =================== STUDENT VIEW =================== */}
            {user?.role === 'student' && (
                data.courses?.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: 50 }}>
                        <p style={{ color: '#999' }}>{t.noCoursesYetStudent || 'Ви ще не записані на жоден курс.'}</p>
                    </div>
                ) : (
                    <div className="card">
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <th style={{ padding: '15px 10px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9em', textTransform: 'uppercase' }}>{t.courseCol || 'Курс'}</th>
                                    <th style={{ padding: '15px 10px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9em', textTransform: 'uppercase' }}>{t.att1 || 'Атестація 1'}</th>
                                    <th style={{ padding: '15px 10px', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9em', textTransform: 'uppercase' }}>{t.att2 || 'Атестація 2'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.courses?.map(c => (
                                    <tr 
                                        key={c.id} 
                                        style={{ borderBottom: '1px solid var(--border-color)', cursor: 'pointer', transition: 'background 0.2s' }} 
                                        onClick={() => setSelectedCourse(c)}
                                        onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--input-bg)'}
                                        onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                                    >
                                        <td style={{ padding: '15px 10px' }}>
                                            <div style={{ fontWeight: 'bold', color: 'var(--text-color)', marginBottom: 4 }}>{c.title}</div>
                                            <div style={{ fontSize: '0.8em', color: 'var(--text-muted)' }}>{t.clickForDetails || 'Натисніть для деталей'}</div>
                                        </td>
                                        <td style={{ padding: '15px 10px', textAlign: 'center' }}>
                                            {c.att1Status ? (
                                                <span className="badge badge-success" style={{ background: '#27ae60', color: 'white', padding: '4px 12px', borderRadius: 20, fontSize: '0.85em', fontWeight: 'bold', display: 'inline-block' }}>{t.attPassed || 'ЗАРАХОВАНО'}</span>
                                            ) : (
                                                <span className="badge" style={{ background: 'var(--border-color)', color: 'var(--text-muted)', padding: '4px 12px', borderRadius: 20, fontSize: '0.85em', fontWeight: 'bold', display: 'inline-block' }}>{t.na || 'Н/А'}</span>
                                            )}
                                        </td>
                                        <td style={{ padding: '15px 10px', textAlign: 'center' }}>
                                            {c.att2Status ? (
                                                <span className="badge badge-success" style={{ background: '#27ae60', color: 'white', padding: '4px 12px', borderRadius: 20, fontSize: '0.85em', fontWeight: 'bold', display: 'inline-block' }}>{t.attPassed || 'ЗАРАХОВАНО'}</span>
                                            ) : (
                                                <span className="badge" style={{ background: 'var(--border-color)', color: 'var(--text-muted)', padding: '4px 12px', borderRadius: 20, fontSize: '0.85em', fontWeight: 'bold', display: 'inline-block' }}>{t.na || 'Н/А'}</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        
                        <Modal show={!!selectedCourse} onClose={() => setSelectedCourse(null)}>
                            {selectedCourse && (
                                <>
                                    <h3>{t.attConditions || 'Умови атестації:'} <span style={{ color: 'var(--primary-color)' }}>{selectedCourse.title}</span></h3>

                                    {[
                                        { label: t.att1_label || '1-ша атестація', settings: selectedCourse.att1Settings },
                                        { label: t.att2_label || '2-га атестація', settings: selectedCourse.att2Settings }
                                    ].map((att, idx) => (
                                        <div key={idx} style={{ marginBottom: 15, background: 'var(--input-bg)', padding: '15px', borderRadius: 8 }}>
                                            <strong>{att.label}:</strong>
                                            
                                            {!att.settings || att.settings.mode === 'none' ? (
                                                <p style={{ margin: '5px 0 0 0', color: '#555' }}>{t.noConditions || 'Немає умов (автоматично або не потрібно).'}</p>
                                            ) : (
                                                <>
                                                    {(att.settings.mode === 'score' || att.settings.mode === 'mixed') && (
                                                        <div style={{ marginTop: 5, color: '#444' }}>🔢 {t.needScoreMin || 'Потрібно набрати мінімум'} <b>{att.settings.value?.score || att.settings.value}</b> {t.points || 'балів.'}</div>
                                                    )}

                                                    {att.settings.mode === 'mixed' && (
                                                        <div style={{ textAlign: 'center', fontWeight: 'bold', margin: '10px 0', color: 'var(--primary-color)' }}>
                                                            {att.settings.logic === 'AND' ? (t.andSimultaneously || '— ТА ОДНОЧАСНО —') : (t.orAtt || '— АБО —')}
                                                        </div>
                                                    )}

                                                    {(att.settings.mode === 'list' || att.settings.mode === 'mixed') && (
                                                        <>
                                                            <div style={{ marginTop: 5, color: '#444' }}>📝 {t.needSubmitWorks || 'Необхідно здати наступні роботи:'}</div>
                                                            <ul style={{ margin: '5px 0 0 0', paddingLeft: 20, color: '#555' }}>
                                                                {(() => {
                                                                    let reqs = att.settings.mode === 'list' ? att.settings.value : att.settings.value?.list;
                                                                    if (!reqs) reqs = [];
                                                                    if (!Array.isArray(reqs)) reqs = [reqs];
                                                                    
                                                                    const matchedAsgs = selectedCourse.assignments?.filter(a => reqs.includes(a.id)) || [];
                                                                    if (matchedAsgs.length === 0) {
                                                                        return <li><em style={{ color: '#999' }}>{t.tasksNotSpecified || 'Список завдань не уточнено (або завдання видалені).'}</em></li>;
                                                                    }
                                                                    return matchedAsgs.map(a => <li key={a.id}>{a.title}</li>);
                                                                })()}
                                                            </ul>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    ))}
                                    
                                    <div style={{ textAlign: 'right', marginTop: 20 }}>
                                        <button className="btn-small" style={{ background: '#95a5a6' }} onClick={() => setSelectedCourse(null)}>{t.closeBtn || 'Закрити'}</button>
                                    </div>
                                </>
                            )}
                        </Modal>
                    </div>
                )
            )}

            {/* =================== TEACHER VIEW =================== */}
            {user?.role === 'teacher' && (
                data.courses?.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: 50 }}>
                        <p style={{ color: '#999' }}>{t.noCoursesYet || 'У вас поки немає курсів.'}</p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                        {data.courses.map(c => (
                            <TeacherCourseCard key={c.id} course={c} t={t} />
                        ))}
                    </div>
                )
            )}
        </div>
    );
}
