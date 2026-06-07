import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(undefined); // undefined = loading, null = not logged in
    const [lang, setLang] = useState(localStorage.getItem('lang') || 'ua');
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    useEffect(() => {
        axios.get('/api/me', { withCredentials: true })
            .then(res => setUser(res.data.user))
            .catch(() => setUser(null));
    }, []);

    const login = async (username, password) => {
        const res = await axios.post('/api/login', { username, password }, { withCredentials: true });
        setUser(res.data.user);
        return res.data.user;
    };

    const logout = async () => {
        await axios.post('/api/logout', {}, { withCredentials: true });
        setUser(null);
    };

    const changeLang = (l) => {
        setLang(l);
        localStorage.setItem('lang', l);
    };

    const changeTheme = (t) => {
        setTheme(t);
        localStorage.setItem('theme', t);
    };

    return (
        <AuthContext.Provider value={{ user, setUser, login, logout, lang, changeLang, theme, changeTheme }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
