const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'activity.log');
const MAX_LINES = 5000; // Keep last 5000 entries

// Ensure logs directory exists
if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

/**
 * Write a log entry to the file.
 * @param {string} action - Short action identifier, e.g. "USER_LOGIN"
 * @param {string} message - English description of what happened
 * @param {object} [by] - The user who performed the action { id, username, role }
 */
function log(action, message, by = null) {
    const timestamp = new Date().toISOString();
    const actor = by ? `[${by.role || 'system'}] @${by.username || by.id}` : '[system]';
    const line = `${timestamp} | ${action.padEnd(28)} | ${actor.padEnd(30)} | ${message}\n`;

    fs.appendFileSync(LOG_FILE, line, 'utf8');
    trimLogFile();
}

/**
 * Trim the log file to keep MAX_LINES most recent lines.
 */
function trimLogFile() {
    try {
        const content = fs.readFileSync(LOG_FILE, 'utf8');
        const lines = content.split('\n').filter(Boolean);
        if (lines.length > MAX_LINES) {
            const trimmed = lines.slice(lines.length - MAX_LINES).join('\n') + '\n';
            fs.writeFileSync(LOG_FILE, trimmed, 'utf8');
        }
    } catch (_) {}
}

/**
 * Read last N lines from the log file, newest first.
 * @param {number} [limit=200]
 * @returns {Array<{timestamp, action, actor, message}>}
 */
function readLogs(limit = 200) {
    try {
        if (!fs.existsSync(LOG_FILE)) return [];
        const content = fs.readFileSync(LOG_FILE, 'utf8');
        const lines = content.split('\n').filter(Boolean);
        return lines
            .slice(-limit)
            .reverse()
            .map(line => {
                const parts = line.split(' | ');
                return {
                    timestamp: parts[0] || '',
                    action:    (parts[1] || '').trim(),
                    actor:     (parts[2] || '').trim(),
                    message:   (parts[3] || '').trim(),
                };
            });
    } catch (_) {
        return [];
    }
}

module.exports = { log, readLogs };
