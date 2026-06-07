import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useT } from '../context/useT';
import axios from 'axios';

export default function Maintenance() {
    const { user } = useAuth();
    const t = useT();
    const navigate = useNavigate();
    const [settings, setSettings] = useState(null);

    useEffect(() => {
        axios.get('/api/status').then(r => setSettings(r.data)).catch(() => {});
        if (user?.role === 'admin') {
            navigate('/dashboard');
        }
    }, [user, navigate]);

    return (
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
            <div className="card" style={{ maxWidth: 600, width: '100%', textAlign: 'center', padding: '50px 30px' }}>
                <div style={{ fontSize: '4em', marginBottom: 20 }}>🚧</div>
                <h1 style={{ color: 'var(--text-color)', marginBottom: 20 }}>
                    {settings?.siteName || 'LMS Portal'}
                </h1>
                <h3 style={{ color: 'var(--text-color)', marginBottom: 15 }}>
                    {t.maintenanceTitle}
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '1.1em', lineHeight: 1.6, marginBottom: 30 }}>
                    {settings?.maintenanceMessage || t.maintenanceDesc}
                </p>
            </div>
        </div>
    );
}
