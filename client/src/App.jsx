import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import PrivateRoute from './components/PrivateRoute';
import axios from 'axios';

import Home from './pages/Home';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Course from './pages/Course';
import Attestation from './pages/Attestation';
import AttestationManual from './pages/AttestationManual';
import Search from './pages/Search';
import Settings from './pages/Settings';
import StudentView from './pages/StudentView';
import Admin from './pages/Admin';
import Maintenance from './pages/Maintenance';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './context/AuthContext';
import FeedbackWidget from './components/FeedbackWidget';

// Global maintenance mode guard
function MaintenanceGuard({ children }) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const EXCLUDED = ['/maintenance', '/login', '/forgot-password'];
    const isExcluded = EXCLUDED.some(p => location.pathname === p || location.pathname.startsWith('/reset-password'));

    useEffect(() => {
        if (isExcluded) return;
        axios.get('/api/status').then(r => {
            if (r.data.maintenanceMode && user !== undefined && user?.role !== 'admin') {
                navigate('/maintenance', { replace: true });
            }
        }).catch(() => {});
    }, [location.pathname, user]);

    return children;
}

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Toaster 
                    position="top-center" 
                    toastOptions={{ 
                        duration: 4500, 
                        style: { 
                            fontSize: '1em', 
                            padding: '12px 20px', 
                            borderRadius: '10px',
                            fontWeight: '500',
                            marginTop: '20px',
                            boxShadow: '0 8px 30px rgba(0,0,0,0.12)'
                        } 
                    }} 
                />
                <MaintenanceGuard>
                    <Navbar />
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/search" element={<Search />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/reset-password/:token" element={<ResetPassword />} />
                        <Route path="/maintenance" element={<Maintenance />} />
                        <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
                        <Route path="/course/:id" element={<PrivateRoute><Course /></PrivateRoute>} />
                        <Route path="/attestation" element={<PrivateRoute><Attestation /></PrivateRoute>} />
                        <Route path="/attestation/manual/:courseId" element={<PrivateRoute roles={['teacher']}><AttestationManual /></PrivateRoute>} />
                        <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
                        <Route path="/student/:id" element={<StudentView />} />
                        <Route path="/admin" element={<PrivateRoute roles={['admin']}><Admin /></PrivateRoute>} />
                    </Routes>
                    <FeedbackWidget />
                </MaintenanceGuard>
            </BrowserRouter>
        </AuthProvider>
    );
}
