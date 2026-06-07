import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';

export default function Settings() {
    const { user, setUser } = useAuth();
    const t = useT();
    const navigate = useNavigate();
    const [msg, setMsg] = useState('');
    const [err, setErr] = useState('');
    
    // State for 2-step verification
    const [step, setStep] = useState(1);
    const [pendingEmail, setPendingEmail] = useState('');
    const [code, setCode] = useState('');

    const handleEmailRequest = async (e) => {
        e.preventDefault(); setMsg(''); setErr('');
        const newEmail = e.target.email.value;
        try {
            const res = await axios.post('/api/settings/email/request-code', { email: newEmail }, { withCredentials: true });
            setPendingEmail(newEmail);
            setStep(2);
            setMsg(res.data.message || 'Код надіслано');
        } catch (er) { setErr(er.response?.data?.error || 'Помилка'); }
    };

    const handleCodeVerify = async (e) => {
        e.preventDefault(); setMsg(''); setErr('');
        try {
            const res = await axios.post('/api/settings/email/verify-code', { code }, { withCredentials: true });
            setUser(res.data.user);
            setStep(1);
            setPendingEmail('');
            setCode('');
            setMsg('Пошту успішно підтверджено та оновлено!');
        } catch (er) { setErr(er.response?.data?.error || 'Помилка'); }
    };

    const handlePassword = async (e) => {
        e.preventDefault(); setMsg(''); setErr('');
        const { oldPassword, newPassword, confirmPassword } = e.target.elements;
        try {
            const res = await axios.post('/api/settings/password', {
                oldPassword: oldPassword.value, newPassword: newPassword.value, confirmPassword: confirmPassword.value
            }, { withCredentials: true });
            setUser(res.data.user);
            setMsg('Пароль змінено');
            e.target.reset();
        } catch (er) { setErr(er.response?.data?.error || 'Помилка'); }
    };

    return (
        <div className="container">
            <div style={{ marginBottom: 20 }}>
                <Link to="/dashboard" className="btn-back"><span>←</span> {t.backBtn?.replace('← ', '') || 'Назад'}</Link>
            </div>
            <h1 style={{ color: 'var(--text-color)', marginBottom: 30 }}>{t.settingsTitle}</h1>

            {msg && <div style={{ background: '#f0fff0', color: '#27ae60', padding: 12, borderRadius: 8, marginBottom: 20 }}>✅ {msg}</div>}
            {err && <div className="login-error">⚠️ {err}</div>}

            <div className="card">
                <h3>{t.emailHeading}</h3>
                <p style={{ color: 'var(--text-muted)' }}>{t.currentEmail} <strong>{user?.email || t.notSpecified}</strong></p>
                
                {step === 1 ? (
                    <form onSubmit={handleEmailRequest} className="flex-row">
                        <div style={{ flex: 1 }}><input type="email" name="email" placeholder="new@email.com" required /></div>
                        <div><button type="submit">{t.changeEmail}</button></div>
                    </form>
                ) : (
                    <form onSubmit={handleCodeVerify}>
                        <p style={{ fontSize: '0.9em', color: 'var(--text-muted)', marginBottom: 15 }}>
                            {t.emailSentTo} <b>{pendingEmail}</b>. {t.enterCodeBelow}
                        </p>
                        <div className="flex-row">
                            <div style={{ flex: 1 }}>
                                <input 
                                    type="text" 
                                    placeholder="123456" 
                                    value={code} 
                                    onChange={(e) => setCode(e.target.value)} 
                                    maxLength="6" 
                                    required 
                                    style={{ letterSpacing: '3px', fontSize: '1.1em', fontWeight: 'bold' }}
                                />
                            </div>
                            <div><button type="submit">{t.confirmCode}</button></div>
                        </div>
                        <div style={{ marginTop: 10 }}>
                            <a href="#" style={{ fontSize: '0.8em', color: 'var(--text-muted)' }} onClick={(e) => { e.preventDefault(); setStep(1); setMsg(''); setErr(''); }}>{t.cancelEmailInput}</a>
                        </div>
                    </form>
                )}
            </div>

            <div className="card">
                <h3>{t.passwordHeading}</h3>
                <form onSubmit={handlePassword}>
                    <div className="form-group"><label>{t.oldPassword}</label><input type="password" name="oldPassword" required /></div>
                    <div className="form-group"><label>{t.newPassword}</label><input type="password" name="newPassword" required /></div>
                    <div className="form-group"><label>{t.confirmPasswordInput}</label><input type="password" name="confirmPassword" required /></div>
                    <button type="submit">{t.changePasswordBtn}</button>
                </form>
            </div>
        </div>
    );
}
