import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function PrivateRoute({ children, roles }) {
    const { user } = useAuth();

    if (user === undefined) return <div style={{ padding: 40, textAlign: 'center' }}>Завантаження...</div>;
    if (!user) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;

    return children;
}
