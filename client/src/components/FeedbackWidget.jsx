import React, { useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/useT';

export default function FeedbackWidget() {
    const { user } = useAuth();
    const t = useT();
    const [isOpen, setIsOpen] = useState(false);
    const [topic, setTopic] = useState('');
    const [message, setMessage] = useState('');
    const [file, setFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!topic.trim() || !message.trim()) {
            toast.error(t.feedbackFill);
            return;
        }

        setIsSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('topic', topic);
            fd.append('message', message);
            if (file) {
                fd.append('screenshot', file);
            }

            await axios.post('/api/tickets', fd, { 
                withCredentials: true,
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            toast.success(t.feedbackSuccess);
            setIsOpen(false);
            setTopic('');
            setMessage('');
            setFile(null);
        } catch (error) {
            toast.error(error.response?.data?.error || t.feedbackError);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!user) return null;

    return (
        <>
            {/* Floating Button */}
            <div 
                onClick={() => setIsOpen(true)}
                style={{
                    position: 'fixed',
                    bottom: '30px',
                    left: '30px',
                    width: '60px',
                    height: '60px',
                    backgroundColor: 'var(--primary-color)',
                    color: 'white',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '24px',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                    cursor: 'pointer',
                    zIndex: 9999,
                    transition: 'transform 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                title={t.contactAdmin}
            >
                💬
            </div>

            {/* Modal */}
            {isOpen && (
                <div 
                    style={{
                        position: 'fixed',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        zIndex: 10000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setIsOpen(false);
                    }}
                >
                    <div style={{
                        backgroundColor: 'var(--card-bg)',
                        color: 'var(--text-color)',
                        padding: '30px',
                        borderRadius: '12px',
                        width: '90%',
                        maxWidth: '500px',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
                        position: 'relative'
                    }}>
                        <span 
                            onClick={() => setIsOpen(false)}
                            style={{
                                position: 'absolute',
                                top: '15px',
                                right: '20px',
                                fontSize: '24px',
                                cursor: 'pointer',
                                color: 'var(--text-muted)'
                            }}
                        >
                            &times;
                        </span>
                        
                        <h2 style={{ marginTop: 0, marginBottom: '20px' }}>{t.contactAdmin}</h2>
                        
                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>{t.topic}</label>
                                <input 
                                    type="text" 
                                    value={topic}
                                    onChange={e => setTopic(e.target.value)}
                                    required 
                                    placeholder={t.topicPlaceholder}
                                    style={{ width: '100%', boxSizing: 'border-box' }}
                                />
                            </div>
                            
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>{t.message}</label>
                                <textarea 
                                    value={message}
                                    onChange={e => setMessage(e.target.value)}
                                    required 
                                    placeholder={t.messagePlaceholder}
                                    rows="5"
                                    style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical' }}
                                ></textarea>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>{t.screenshot}</label>
                                <input 
                                    type="file" 
                                    accept="image/*"
                                    onChange={e => setFile(e.target.files[0])}
                                    style={{ width: '100%' }}
                                />
                                {file && <small style={{ color: 'var(--success)', display: 'block', marginTop: '5px' }}>{t.fileSelected} {file.name}</small>}
                            </div>

                            <button 
                                type="submit" 
                                disabled={isSubmitting}
                                style={{
                                    marginTop: '10px',
                                    padding: '12px',
                                    backgroundColor: 'var(--primary-color)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    fontWeight: 'bold',
                                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                                    opacity: isSubmitting ? 0.7 : 1
                                }}
                            >
                                {isSubmitting ? t.sending : t.send}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
