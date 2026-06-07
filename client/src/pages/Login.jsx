import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';

export default function Login() {
    const { login } = useAuth();
    const t = useT();
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(''); setLoading(true);
        const { username, password } = e.target.elements;
        try {
            await login(username.value, password.value);
            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.error || t.loginError);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <h1>{t.loginHeading}</h1>
            {error && <div className="login-error">⚠️ {error}</div>}
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label htmlFor="username">{t.loginLabel}</label>
                    <input type="text" id="username" name="username" placeholder={t.loginPlaceholder} required />
                </div>
                <div className="form-group">
                    <label htmlFor="password">{t.passwordLabel}</label>
                    <input type="password" id="password" name="password" placeholder="••••••••" required />
                    <div style={{ textAlign: 'right', marginTop: 5 }}>
                        <Link to="/forgot-password" style={{ fontSize: '0.85em', color: '#7f8c8d' }}>{t.forgotPassword}</Link>
                    </div>
                </div>
                <button type="submit" className="btn-login" disabled={loading}>{loading ? t.loggingIn : t.loginBtn}</button>
            </form>
        </div>
    );
}
