import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';
import { useNotifications } from '../context/useNotifications';
import NotificationPanel from './NotificationPanel';

export default function Navbar() {
    const { user, logout, lang, changeLang, theme, changeTheme } = useAuth();
    const t = useT();
    const navigate = useNavigate();
    const [userOpen, setUserOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const userRef = useRef(null);
    const bellRef = useRef(null);

    const { notifications, unreadCount, markRead, markAllRead } = useNotifications();

    useEffect(() => {
        const handleClick = (e) => {
            if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/');
    };

    return (
        <>
            <nav>
                <div className="nav-left">
                    <Link to="/" className="nav-brand">
                        <span style={{ fontSize: '1.2em' }}>🎓</span>
                        <span className="brand-text">{t.kpiLogo}</span>
                    </Link>
                    <Link to="/search" className="nav-link">{t.publicSearch}</Link>
                </div>

                <div className="nav-right">
                    {user ? (
                        <div className="dropdown" ref={userRef}>
                            <button className="dropbtn user-btn" onClick={() => { setUserOpen(o => !o); }}>
                                <span className="user-avatar">{user.fullName.charAt(0)}</span>
                                <span className="user-name">{user.fullName}</span>
                                <span className="arrow">▼</span>
                            </button>
                            {userOpen && (
                                <div className="dropdown-content show">
                                    <div className="dropdown-header">
                                        <strong>{user.fullName}</strong>
                                        <small style={{ color: '#777', display: 'block' }}>{user.role}</small>
                                    </div>
                                    <hr style={{ margin: 0, border: 0, borderTop: '1px solid #eee' }} />
                                    <Link to="/dashboard" onClick={() => setUserOpen(false)}>📊 {t.dashboard}</Link>
                                    {user.role !== 'admin' && (
                                        <Link to="/attestation" onClick={() => setUserOpen(false)}>📝 {t.attestationTab || 'Атестація'}</Link>
                                    )}
                                    <Link to="/settings" onClick={() => setUserOpen(false)}>⚙️ {t.settingsTitle || 'Налаштування'}</Link>
                                    <hr style={{ margin: 0, border: 0, borderTop: '1px solid #eee' }} />
                                    <a href="#" style={{ color: 'var(--danger)' }} onClick={(e) => { e.preventDefault(); handleLogout(); }}>🚪 {t.logout}</a>
                                </div>
                            )}
                        </div>
                    ) : (
                        <Link to="/login" className="nav-link">{t.login}</Link>
                    )}

                    {/* Language Switcher */}
                    <div style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', borderRadius: 20, padding: 4, position: 'relative', overflow: 'hidden', marginLeft: 10 }}>
                        <div style={{ 
                            position: 'absolute', 
                            height: 'calc(100% - 8px)', 
                            width: 'calc(50% - 4px)',
                            background: '#3498db', 
                            borderRadius: 16, 
                            boxShadow: '0 2px 4px rgba(52, 152, 219, 0.3)', 
                            transition: 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)', 
                            transform: lang === 'en' ? 'translateX(100%)' : 'translateX(0)' 
                        }} />
                        <button onClick={() => changeLang('ua')} style={{ position: 'relative', zIndex: 1, border: 'none', background: 'transparent', padding: '4px 12px', fontSize: '0.85em', fontWeight: lang === 'ua' ? 700 : 500, color: lang === 'ua' ? '#fff' : '#64748b', cursor: 'pointer', transition: 'color 0.3s', textTransform: 'uppercase' }}>UA</button>
                        <button onClick={() => changeLang('en')} style={{ position: 'relative', zIndex: 1, border: 'none', background: 'transparent', padding: '4px 12px', fontSize: '0.85em', fontWeight: lang === 'en' ? 700 : 500, color: lang === 'en' ? '#fff' : '#64748b', cursor: 'pointer', transition: 'color 0.3s', textTransform: 'uppercase' }}>EN</button>
                    </div>

                    {/* Theme Switcher */}
                    <button 
                        onClick={() => changeTheme(theme === 'light' ? 'dark' : 'light')} 
                        style={{ 
                            marginLeft: 10, 
                            background: 'transparent', 
                            border: 'none', 
                            fontSize: '1.2em', 
                            cursor: 'pointer',
                            padding: '4px 8px',
                            borderRadius: '50%',
                            transition: 'background 0.2s'
                        }}
                        title={theme === 'light' ? 'Темна тема' : 'Світла тема'}
                    >
                        {theme === 'light' ? '🌙' : '☀️'}
                    </button>

                    {/* Bell Icon */}
                    {user && (
                        <button
                            ref={bellRef}
                            className="notif-bell"
                            onClick={() => setNotifOpen(o => !o)}
                            title="Сповіщення"
                        >
                            🔔
                            {unreadCount > 0 && (
                                <span className="notif-bell__count">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </button>
                    )}
                </div>
            </nav>

            {/* Notification Panel (slide-in from right, outside nav) */}
            {user && (
                <NotificationPanel
                    notifications={notifications}
                    unreadCount={unreadCount}
                    onMarkRead={markRead}
                    onMarkAllRead={markAllRead}
                    onClose={() => setNotifOpen(false)}
                    isOpen={notifOpen}
                />
            )}
        </>
    );
}
