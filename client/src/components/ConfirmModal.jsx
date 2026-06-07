import React, { useState, useEffect } from 'react';
import { useT } from '../context/useT';

/**
 * Custom styled confirmation/prompt modal.
 * 
 * Usage (confirm):
 *   <ConfirmModal
 *     show={true}
 *     title="Archive course?"
 *     message="Editing will be blocked after archiving."
 *     confirmText="Archive"
 *     confirmStyle="danger"   // 'danger' | 'warning' | 'success' | 'neutral'
 *     onConfirm={() => doAction()}
 *     onCancel={() => setShow(false)}
 *   />
 *
 * Usage (prompt — requires typed confirmation):
 *   <ConfirmModal
 *     show={true}
 *     title="Delete group?"
 *     message="Enter group name to confirm:"
 *     promptLabel='Group Name'
 *     promptExpected="KN-31"
 *     onConfirm={() => doDelete()}
 *     onCancel={() => setShow(false)}
 *   />
 */
export default function ConfirmModal({
    show,
    title,
    message,
    confirmText = 'Confirm',
    cancelText,
    confirmStyle = 'danger',  // 'danger' | 'warning' | 'success' | 'neutral'
    onConfirm,
    onCancel,
    // Prompt mode
    promptLabel = null,
    promptExpected = null,
}) {
    const t = useT();
    const [inputVal, setInputVal] = useState('');

    useEffect(() => {
        if (show) {
            setInputVal('');
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [show]);

    if (!show) return null;

    const isPromptMode = promptLabel !== null && promptExpected !== null;
    const canConfirm = !isPromptMode || inputVal === promptExpected;

    const colorMap = {
        danger:  { bg: '#e74c3c', hover: '#c0392b' },
        warning: { bg: '#f39c12', hover: '#d68910' },
        success: { bg: '#27ae60', hover: '#219a52' },
        neutral: { bg: '#7f8c8d', hover: '#6c7a7d' },
    };
    const colors = colorMap[confirmStyle] || colorMap.danger;

    const iconMap = {
        danger:  '⚠️',
        warning: '🟡',
        success: '✅',
        neutral: 'ℹ️',
    };

    return (
        <div
            onClick={onCancel}
            style={{
                position: 'fixed', inset: 0, zIndex: 9999,
                background: 'rgba(0,0,0,0.45)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: 20,
            }}
        >
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    background: 'white',
                    borderRadius: 14,
                    boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
                    width: '100%',
                    maxWidth: 440,
                    overflow: 'hidden',
                    animation: 'modalIn 0.18s ease',
                }}
            >
                {/* Header stripe */}
                <div style={{
                    background: colors.bg,
                    padding: '18px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                }}>
                    <span style={{ fontSize: '1.5em' }}>{iconMap[confirmStyle]}</span>
                    <h3 style={{ margin: 0, color: 'white', fontSize: '1.1em', fontWeight: 700 }}>{title}</h3>
                </div>

                {/* Body */}
                <div style={{ padding: '22px 24px' }}>
                    <p style={{ margin: '0 0 16px', color: '#444', lineHeight: 1.6, fontSize: '0.97em' }}>
                        {message}
                    </p>

                    {isPromptMode && (
                        <div style={{ marginBottom: 4 }}>
                            <label style={{ fontSize: '0.85em', color: '#666', display: 'block', marginBottom: 6 }}>
                                {promptLabel}: <strong style={{ color: '#333' }}>{promptExpected}</strong>
                            </label>
                            <input
                                type="text"
                                autoFocus
                                value={inputVal}
                                onChange={e => setInputVal(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter' && canConfirm) onConfirm(); }}
                                placeholder={`${t.enter || 'Введіть'} "${promptExpected}"`}
                                style={{
                                    width: '100%', padding: '9px 12px', fontSize: '1em',
                                    border: `2px solid ${inputVal === promptExpected ? '#27ae60' : '#ddd'}`,
                                    borderRadius: 8, outline: 'none',
                                    transition: 'border-color 0.2s',
                                    boxSizing: 'border-box',
                                }}
                            />
                        </div>
                    )}
                </div>

                {/* Footer buttons */}
                <div style={{
                    display: 'flex', gap: 10, justifyContent: 'flex-end',
                    padding: '0 24px 22px',
                }}>
                    <button
                        onClick={onCancel}
                        style={{
                            padding: '9px 22px', borderRadius: 8, border: '1px solid #ddd',
                            background: 'white', color: '#555', cursor: 'pointer',
                            fontWeight: 600, fontSize: '0.95em', transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#f5f5f5'}
                        onMouseLeave={e => e.currentTarget.style.background = 'white'}
                    >
                        {cancelText || t.cancel || 'Скасувати'}
                    </button>
                    <button
                        onClick={canConfirm ? onConfirm : undefined}
                        disabled={!canConfirm}
                        style={{
                            padding: '9px 22px', borderRadius: 8, border: 'none',
                            background: canConfirm ? colors.bg : '#ccc',
                            color: 'white', cursor: canConfirm ? 'pointer' : 'not-allowed',
                            fontWeight: 700, fontSize: '0.95em', transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { if (canConfirm) e.currentTarget.style.background = colors.hover; }}
                        onMouseLeave={e => { if (canConfirm) e.currentTarget.style.background = colors.bg; }}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}
