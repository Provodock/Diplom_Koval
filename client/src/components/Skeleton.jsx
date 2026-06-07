import React from 'react';

/**
 * Animated placeholder for loading states.
 * Uses inline keyframes via a style tag for simplicity.
 */
export default function Skeleton({ width = '100%', height = '20px', borderRadius = '4px', style = {}, circle = false }) {
    return (
        <>
            <style>{`
                @keyframes pulse-skeleton {
                    0% { opacity: 1; }
                    50% { opacity: 0.5; }
                    100% { opacity: 1; }
                }
            `}</style>
            <div style={{
                width,
                height,
                borderRadius: circle ? '50%' : borderRadius,
                backgroundColor: '#e2e8f0', // Tailwind slate-200
                animation: 'pulse-skeleton 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                ...style
            }} />
        </>
    );
}
