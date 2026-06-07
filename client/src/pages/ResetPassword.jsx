import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useT } from '../context/useT';

export default function ResetPassword() {
    const { token } = useParams();
    const navigate = useNavigate();
    const t = useT();
    const [valid, setValid] = useState(null);
    const [err, setErr] = useState('');

    useEffect(() => {
        axios.get(`/api/validate-reset-token/${token}`)
            .then(r => setValid(r.data.valid))
            .catch(() => setValid(false));
    }, [token]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErr('');
        const { newPassword, confirmPassword } = e.target.elements;
        try {
            await axios.post(`/api/reset-password/${token}`, { newPassword: newPassword.value, confirmPassword: confirmPassword.value }, { withCredentials: true });
            navigate('/login');
        } catch (er) {
            setErr(er.response?.data?.error || t.forgotError);
        }
    };

    if (valid === null) return <div style={{ padding: 40, textAlign: 'center' }}>{t.loading}</div>;
    if (!valid) return <div style={{ padding: 40, textAlign: 'center' }}>{t.forgotError}</div>;

    return (
        <div className="login-container">
            <h1>{t.resetHeading}</h1>
            {err && <div className="login-error">⚠️ {err}</div>}
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>{t.resetNewPass}</label>
                    <input type="password" name="newPassword" required />
                </div>
                <div className="form-group">
                    <label>{t.resetConfirm}</label>
                    <input type="password" name="confirmPassword" required />
                </div>
                <button type="submit" className="btn-login">{t.resetBtn}</button>
            </form>
        </div>
    );
}
