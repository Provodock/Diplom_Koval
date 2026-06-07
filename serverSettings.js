const fs = require('fs');
const path = require('path');
const settingsPath = path.join(__dirname, 'serverSettings.json');

const defaultSettings = {
    maintenanceMode: false,
    maintenanceMessage: 'Ми проводимо технічні роботи. Зустріньте згодом.',
    maxFileSizeMB: 10,
    timezone: 'Europe/Kyiv',
    siteName: 'LMS Portal',
    allowJoinByCode: true,
    sessionTimeoutHours: 24,
    maxCoursesPerTeacher: 0
};

function getSettings() {
    if (!fs.existsSync(settingsPath)) {
        fs.writeFileSync(settingsPath, JSON.stringify(defaultSettings, null, 2));
    }
    try {
        return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    } catch (e) {
        return defaultSettings;
    }
}

function updateSettings(newSettings) {
    const current = getSettings();
    const updated = { ...current, ...newSettings };
    fs.writeFileSync(settingsPath, JSON.stringify(updated, null, 2));
    return updated;
}

module.exports = { getSettings, updateSettings };
