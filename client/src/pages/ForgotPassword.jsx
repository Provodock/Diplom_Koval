import React, { useState } from 'react';
import axios from 'axios';
import { useT } from '../context/useT';

export default function ForgotPassword() {
    const t = useT();
    const [msg, setMsg] = useState('');
    const [err, setErr] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMsg(''); setErr('');
        try {
            const res = await axios.post('/api/forgot-password', { email: e.target.email.value }, { withCredentials: true });
            setMsg(res.data.message);
        } catch (er) {
            setErr(er.response?.data?.error || t.forgotError);
        }
    };

    return (
        <div className="login-container">
            <h1>{t.forgotHeading}</h1>
            {err && <div className="login-error">⚠️ {err}</div>}
            {msg && <div style={{ background: 'rgba(39,174,96,0.1)', color: 'var(--success)', padding: 12, borderRadius: 6, marginBottom: 20 }}>✅ {msg}</div>}
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>Email</label>
                    <input type="email" name="email" required placeholder="your@email.com" />
                </div>
                <button type="submit" className="btn-login">{t.forgotBtn}</button>
            </form>
        </div>
    );
}
