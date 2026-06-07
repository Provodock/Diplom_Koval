import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../context/useT';

// --- Template renderer ---
function renderNotification(notif, t) {
    const d = notif.data || {};
    switch (notif.type) {
        case 'grade_added':
            return {
                icon: '📝',
                text: (t.notif_grade_added || '{teacher} gave {score}/{max} for «{asg}» in «{course}»')
                    .replace('{teacher}', d.teacherName || '')
                    .replace('{score}', d.score ?? '')
                    .replace('{max}', d.maxScore ?? '')
                    .replace('{asg}', d.assignmentTitle || '')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'grade_updated':
            return {
                icon: '✏️',
                text: (t.notif_grade_updated || 'Grade for «{asg}» in «{course}» changed to {score}/{max}')
                    .replace('{asg}', d.assignmentTitle || '')
                    .replace('{course}', d.courseName || '')
                    .replace('{score}', d.score ?? '')
                    .replace('{max}', d.maxScore ?? ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'course_enrolled':
            return {
                icon: '🎓',
                text: (t.notif_course_enrolled || 'You have been added to course «{course}»')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'assignment_updated':
            return {
                icon: '⏳',
                text: (t.notif_assignment_updated || 'Deadline or conditions for assignment «{asg}» in course «{course}» were updated')
                    .replace('{asg}', d.assignmentTitle || '')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'new_comment':
            return {
                icon: '💬',
                text: (t.notif_new_comment || "Teacher left a comment on your work «{asg}»: '{commentPreview}'")
                    .replace('{asg}', d.assignmentTitle || '')
                    .replace('{commentPreview}', d.commentPreview || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'deadline_reminder':
            return {
                icon: '⏰',
                text: (t.notif_deadline_reminder || 'Reminder: tomorrow is the deadline for assignment «{asg}»')
                    .replace('{asg}', d.assignmentTitle || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'new_ticket_created':
            return {
                icon: '🆘',
                text: (t.notif_new_ticket_created || 'User {author} created a new ticket #{id}: «{subject}»')
                    .replace('{author}', d.authorName || '')
                    .replace('{id}', d.ticketId || '')
                    .replace('{subject}', d.ticketSubject || ''),
                link: '/admin'
            };
        case 'submission_uploaded':
            return {
                icon: '📥',
                text: (t.notif_submission_uploaded || '{student} submitted «{asg}» in course «{course}»')
                    .replace('{student}', d.studentName || '')
                    .replace('{asg}', d.assignmentTitle || '')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'attestation_manual':
            return {
                icon: '✅',
                text: (t.notif_attestation_manual || 'Teacher updated your attestation for course «{course}»')
                    .replace('{course}', d.courseName || ''),
                link: '/attestation'
            };
        case 'ticket_resolved':
            return {
                icon: '📩',
                text: (t.notif_ticket_resolved || 'Your ticket #{id} «{subject}» has been marked as resolved')
                    .replace('{id}', d.ticketId || '')
                    .replace('{subject}', d.ticketSubject || ''),
                link: null
            };
        case 'course_archived':
            return {
                icon: '🗄️',
                text: (t.notif_course_archived || 'Course «{course}» has been archived. Submission is blocked.')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        case 'course_unarchived':
            return {
                icon: '📂',
                text: (t.notif_course_unarchived || 'Course «{course}» has been unarchived and is available again.')
                    .replace('{course}', d.courseName || ''),
                link: d.courseId ? `/course/${d.courseId}` : null
            };
        default:
            return { icon: '🔔', text: t.notif_new || 'New notification', link: null };
    }
}

function timeAgo(dateStr, t) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return t.timeJustNow || 'just now';
    if (m < 60) return (t.timeMinutesAgo || '{n} min ago').replace('{n}', m);
    const h = Math.floor(m / 60);
    if (h < 24) return (t.timeHoursAgo || '{n} h ago').replace('{n}', h);
    return (t.timeDaysAgo || '{n} d ago').replace('{n}', Math.floor(h / 24));
}

export default function NotificationPanel({ notifications, unreadCount, onMarkRead, onMarkAllRead, onClose, isOpen }) {
    const navigate = useNavigate();
    const t = useT();
    const panelRef = useRef(null);

    // Close on outside click
    useEffect(() => {
        if (!isOpen) return;
        const handleClick = (e) => {
            if (panelRef.current && !panelRef.current.contains(e.target)) {
                onClose();
            }
        };
        // Delay to avoid closing immediately on bell click
        const timer = setTimeout(() => document.addEventListener('mousedown', handleClick), 50);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', handleClick);
        };
    }, [isOpen, onClose]);

    const handleNotifClick = (notif) => {
        if (!notif.isRead) onMarkRead(notif.id);
        const { link } = renderNotification(notif, t);
        if (link) {
            navigate(link);
            onClose();
        }
    };

    return (
        <div className={`notif-panel${isOpen ? ' notif-panel--open' : ''}`} ref={panelRef}>
            {/* Header */}
            <div className="notif-panel__header">
                <span>{t.notifications} {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}</span>
                <button className="notif-panel__close" onClick={onClose} title={t.close}>×</button>
            </div>

            {/* List */}
            <div className="notif-panel__list">
                {notifications.length === 0 ? (
                    <div className="notif-panel__empty">{t.noNotifications}</div>
                ) : (
                    notifications.map(notif => {
                        const { icon, text } = renderNotification(notif, t);
                        console.log('[NotifDebug] lang key:', t.notif_grade_updated, '| result:', text.slice(0, 40));
                        return (
                            <div
                                key={notif.id}
                                className={`notif-item${!notif.isRead ? ' notif-item--unread' : ''}`}
                                onClick={() => handleNotifClick(notif)}
                            >
                                <span className="notif-item__icon">{icon}</span>
                                <div className="notif-item__body">
                                    <p className="notif-item__text">{text}</p>
                                    <span className="notif-item__time">{timeAgo(notif.createdAt, t)}</span>
                                </div>
                                {!notif.isRead && <span className="notif-item__dot" />}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Footer */}
            {unreadCount > 0 && (
                <div className="notif-panel__footer">
                    <button className="notif-panel__read-all" onClick={onMarkAllRead}>
                        {t.markAllRead}
                    </button>
                </div>
            )}
        </div>
    );
}
