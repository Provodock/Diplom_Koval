import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';

export default function Home() {
    const { user } = useAuth();
    const t = useT();
    return (
        <>
            <div className="hero-section" style={{ padding: '80px 20px', marginTop: 0 }}>
                <h1 className="hero-title">{t.homeTitle}</h1>
                <p className="hero-subtitle" style={{ maxWidth: 600, margin: '0 auto 30px auto' }}>
                    {t.homeSubtitle}
                </p>
                <div style={{ display: 'flex', gap: 15, justifyContent: 'center' }}>
                    <Link to="/search">
                        <button className="search-btn-hero" style={{ background: '#f39c12', color: '#2c3e50' }}>{t.findStudent}</button>
                    </Link>
                    {!user ? (
                        <Link to="/login">
                            <button className="search-btn-hero" style={{ background: 'transparent', border: '2px solid white', color: 'white' }}>{t.loginToSystem}</button>
                        </Link>
                    ) : (
                        <Link to="/dashboard">
                            <button className="search-btn-hero" style={{ background: '#3498db', color: 'white' }}>{t.myDashboard}</button>
                        </Link>
                    )}
                </div>
            </div>

            <div className="container">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 40 }}>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat1Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat1Desc}</p>
                    </div>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat2Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat2Desc}</p>
                    </div>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat3Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat3Desc}</p>
                    </div>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat4Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat4Desc}</p>
                    </div>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat5Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat5Desc}</p>
                    </div>
                    <div className="card" style={{ height: '100%' }}>
                        <h3>{t.feat6Title}</h3>
                        <p style={{ color: 'var(--text-muted)' }}>{t.feat6Desc}</p>
                    </div>
                </div>
            </div>
        </>
    );
}
