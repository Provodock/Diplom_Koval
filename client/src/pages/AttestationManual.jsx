import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useT } from '../context/useT';

export default function AttestationManual() {
    const { courseId } = useParams();
    const t = useT();
    const [data, setData] = useState(null);
    const [statuses, setStatuses] = useState({});
    const [msg, setMsg] = useState('');

    useEffect(() => {
        axios.get(`/api/attestation/manual/${courseId}`, { withCredentials: true }).then(r => {
            setData(r.data);
            const s = {};
            r.data.roster?.forEach(st => { s[st.id] = { att1: st.att1, att2: st.att2 }; });
            setStatuses(s);
        });
    }, [courseId]);

    const toggle = (studentId, field) => {
        setStatuses(prev => ({
            ...prev,
            [studentId]: { ...prev[studentId], [field]: !prev[studentId][field] }
        }));
    };

    const handleSave = async () => {
        const updates = Object.entries(statuses).map(([studentId, s]) => ({ studentId, att1: s.att1, att2: s.att2 }));
        await axios.post('/api/attestation/save-manual', { courseId, updates }, { withCredentials: true });
        setMsg(t.save); setTimeout(() => setMsg(''), 2000);
    };

    if (!data) return <div style={{ padding: 40, textAlign: 'center' }}>{t.loading}</div>;

    return (
        <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <Link to="/attestation" className="btn-back"><span>←</span> {t.back.replace('← ', '')}</Link>
                <button className="btn-success" onClick={handleSave}>{t.saveAtt}</button>
            </div>

            <h2 style={{ color: 'var(--text-color)' }}>{t.attHeading} {data.course?.title}</h2>
            {msg && <div style={{ background: 'rgba(39,174,96,0.1)', color: 'var(--success)', padding: 10, borderRadius: 8, marginBottom: 15 }}>✅ {msg}</div>}

            <div className="card" style={{ padding: 0 }}>
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>{t.studentCol}</th>
                                <th>{t.groupCol}</th>
                                <th style={{ textAlign: 'center' }}>{t.att1}</th>
                                <th style={{ textAlign: 'center' }}>{t.att2}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.roster?.map(student => {
                                const s = statuses[student.id] || { att1: false, att2: false };
                                return (
                                    <tr key={student.id}>
                                        <td><strong>{student.fullName}</strong></td>
                                        <td><span className="badge badge-info">{student.groupName || '—'}</span></td>
                                        <td style={{ textAlign: 'center' }}>
                                            <button onClick={() => toggle(student.id, 'att1')}
                                                className={s.att1 ? 'btn-success' : ''}
                                                style={{ minWidth: 80, background: s.att1 ? undefined : '#95a5a6' }}>
                                                {s.att1 ? `✅ ${t.yes}` : `❌ ${t.no}`}
                                            </button>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <button onClick={() => toggle(student.id, 'att2')}
                                                className={s.att2 ? 'btn-success' : ''}
                                                style={{ minWidth: 80, background: s.att2 ? undefined : '#95a5a6' }}>
                                                {s.att2 ? `✅ ${t.yes}` : `❌ ${t.no}`}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
