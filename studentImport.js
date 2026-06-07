/**
 * studentImport.js - Mass student import module
 *
 * Supported input formats:
 *
 * === EXCEL (.xlsx / .xls) ===
 * Each sheet = one group.
 * Sheet name = group name (e.g., "IV-21").
 * Rows: Student Full Name (single column).
 *
 * === DOCX (.docx) ===
 * Each paragraph containing a group marker starts a new group block.
 *
 * === Returns ===
 * Promise<{ created: number, failed: string[], credentials: object[] }>
 * credentials are stored only in memory for ZIP generation.
 */

const xlsx  = require('xlsx');
const JSZip = require('jszip');
const docx  = require('docx');
const pdf   = require('pdf-parse');
const { Document, Packer, Paragraph, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, TextRun, BorderStyle } = docx;

// --- Login Generation ---
// Ukrainian transliteration map
const TRANSLIT = {
    'а':'a','б':'b','в':'v','г':'h','ґ':'g','д':'d','е':'e','є':'ye',
    'ж':'zh','з':'z','и':'y','і':'i','ї':'yi','й':'y','к':'k','л':'l',
    'м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u',
    'ф':'f','х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'shch','ь':'',
    'ю':'yu','я':'ya',' ':'.','\'':''
};

function transliterate(str) {
    return str.toLowerCase().split('').map(c => TRANSLIT[c] ?? c).join('');
}

/**
 * Generates a unique login from Full Name (max 10 chars).
 * Format: First 6 chars of surname + 1st char of first name + 1st char of patronymic.
 */
function generateLogin(fullName) {
    const parts = fullName.trim().split(/\s+/);
    let login = '';
    if (parts.length >= 3) {
        // Surname First_Name Middle_Name
        const surname   = transliterate(parts[0]).slice(0, 6);
        const firstName = transliterate(parts[1]).charAt(0);
        const patronym  = transliterate(parts[2]).charAt(0);
        login = `${surname}${firstName}${patronym}`;
    } else if (parts.length === 2) {
        const surname   = transliterate(parts[0]).slice(0, 7);
        const firstName = transliterate(parts[1]).charAt(0);
        login = `${surname}${firstName}`;
    } else {
        login = transliterate(parts[0]).slice(0, 8);
    }
    // Remove non-alphanumeric characters
    return login.replace(/[^a-z0-9]/g, '').slice(0, 10);
}

/**
 * Generates a random 8-character password.
 */
const { randomInt } = require('crypto');
const CHARS = 'abcdefghjkmnpqrstuvwxyz';
const CAPS  = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const NUMS  = '23456789';
function generatePassword() {
    let pw = '';
    pw += CAPS[randomInt(0, CAPS.length)];
    pw += NUMS[randomInt(0, NUMS.length)];
    for (let i = 0; i < 6; i++) {
        const pool = i % 2 === 0 ? CHARS : NUMS;
        pw += pool[randomInt(0, pool.length)];
    }
    // Shuffle
    return pw.split('').sort(() => Math.random() - 0.5).join('');
}

// --- Parse Excel File ---
/**
 * @returns {Array<{groupName: string, students: string[]}>}
 */
function parseExcel(buffer) {
    const wb = xlsx.read(buffer, { type: 'buffer' });
    const result = {}; // groupName -> students[]

    for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' });
        if (rows.length === 0) continue;

        // --- Detect format ---
        // Check first 5 rows for column B data
        const sampleRows = rows.filter(r => String(r[0] || '').trim().length > 2).slice(0, 5);
        const colBValues = sampleRows.map(r => String(r[1] || '').trim()).filter(Boolean);

        // Two-column format: Column B contains group name
        const isTwoColumn = colBValues.length > 0
            && colBValues.every(v => v.length > 0 && v.length < 30);

        if (isTwoColumn) {
            // === Format 1: | Full Name | Group | ===
            for (const row of rows) {
                const name  = String(row[0] || '').trim();
                const group = String(row[1] || '').trim();
                if (name.length > 3 && /[а-яА-ЯіІїЇєЄ]/.test(name) && group) {
                    if (!result[group]) result[group] = [];
                    result[group].push(name);
                }
            }
        } else {
            // === Format 2: Single column, sheet name = group name ===
            const gName = sheetName.trim();
            for (const row of rows) {
                // Scan all cells in the row
                for (const cell of row) {
                    const name = String(cell || '').trim();
                    if (name.length > 3 && /[а-яА-ЯіІїЇєЄ]/.test(name)) {
                        if (!result[gName]) result[gName] = [];
                        result[gName].push(name);
                    }
                }
            }
        }
    }

    return Object.entries(result).map(([groupName, students]) => ({ groupName, students }));
}


// --- Parse DOCX File ---
/**
 * Paragraphs like "Group: IV-21" indicate a new group block.
 * Other Cyrillic lines are considered students.
 */
function parseDocx(buffer) {
    // DOCX = ZIP, extract word/document.xml
    const JSZip = require('jszip');
    throw new Error('error_docx_jszip');
}

// --- Parse PDF ---
async function parsePdfStudentList(buffer) {
    const data = await pdf(buffer);
    const text = data.text;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l);

    // Regex fix: \b doesn't work well with Cyrillic in JS. 
    const groupRegex = /(?:^|\s)([А-ЯІЇЄҐA-Z]{2,4}-\d{2}(?:-\d)?)(?:\s|$)/ig;
    const nameRegex = /(?:^|\s|\d+\s+)([А-ЯІЇЄҐ][а-яіїєґa-z'`’]+(?:\-[А-ЯІЇЄҐ][а-яіїєґa-z'`’]+)?\s+[А-ЯІЇЄҐ][а-яіїєґa-z'`’]+(?:\s+[А-ЯІЇЄҐ][а-яіїєґa-z'`’]+)?)/g;

    const namesFound = [];
    const groupsFound = [];

    lines.forEach((line, index) => {
        let gMatch;
        const gRegex = new RegExp(groupRegex);
        while ((gMatch = gRegex.exec(line)) !== null) {
            groupsFound.push({ value: gMatch[1].toUpperCase(), lineIndex: index });
        }

        let nMatch;
        const nRegex = new RegExp(nameRegex);
        while ((nMatch = nRegex.exec(line)) !== null) {
            const name = nMatch[1].trim();
            // Basic filtering for false positives
            if (name.length > 5 && !name.includes('Група') && !name.includes('Спец') && !name.includes('Рейтинг') && !name.includes('Бал')) {
                if (name.split(/\s+/).length >= 2) {
                    namesFound.push({ value: name, lineIndex: index });
                }
            }
        }
    });

    const students = [];
    
    // Strategy 1: Header style (few groups, many names)
    if (groupsFound.length > 0 && groupsFound.length < namesFound.length * 0.3) {
        namesFound.forEach(n => {
            let assignedGroup = groupsFound[0].value;
            const precedingGroups = groupsFound.filter(g => g.lineIndex <= n.lineIndex);
            if (precedingGroups.length > 0) {
                assignedGroup = precedingGroups[precedingGroups.length - 1].value;
            }
            if (!students.find(s => s.fullName === n.value && s.groupName === assignedGroup)) {
                students.push({ fullName: n.value, groupName: assignedGroup, username: generateLogin(n.value), password: generatePassword() });
            }
        });
    } else {
        // Strategy 2: Table style (pairing name with closest group line-wise)
        namesFound.forEach((n) => {
            let assignedGroup = "Невідома група";
            if (groupsFound.length > 0) {
                let closestGroup = groupsFound[0];
                let minDistance = Math.abs(groupsFound[0].lineIndex - n.lineIndex);
                
                for (let j = 1; j < groupsFound.length; j++) {
                    const dist = Math.abs(groupsFound[j].lineIndex - n.lineIndex);
                    if (dist < minDistance) {
                        minDistance = dist;
                        closestGroup = groupsFound[j];
                    }
                }
                assignedGroup = closestGroup.value;
            }
            if (!students.find(s => s.fullName === n.value && s.groupName === assignedGroup)) {
                students.push({ fullName: n.value, groupName: assignedGroup, username: generateLogin(n.value), password: generatePassword() });
            }
        });
    }

    const groupsDict = {};
    for (const s of students) {
        if (!groupsDict[s.groupName]) groupsDict[s.groupName] = [];
        groupsDict[s.groupName].push(s.fullName);
    }
    return Object.keys(groupsDict).map(name => ({ groupName: name, students: groupsDict[name] }));
}

// --- Main Import Function ---
/**
 * @param {Buffer} fileBuffer
 * @param {string} mimeType  - 'xlsx' | 'xls' | 'docx'
 * @param {object} db        - dbService
 * @returns {Promise<{created: number, failed: string[], credentials: Array}>}
 */
async function importStudents(fileBuffer, fileExt, db) {
    let groups = [];

    if (fileExt === 'xlsx' || fileExt === 'xls') {
        groups = parseExcel(fileBuffer);
    } else if (fileExt === 'docx') {
        groups = parseDocx(fileBuffer);
    } else if (fileExt === 'pdf') {
        groups = await parsePdfStudentList(fileBuffer);
    } else {
        throw new Error('Непідтримуваний формат. Використовуйте .xlsx, .xls, .docx або .pdf');
    }

    if (groups.length === 0 || groups.every(g => g.students.length === 0)) {
        throw new Error('Студентів не знайдено. Перевірте структуру файлу.');
    }

    const credentials = [];
    const failed = [];
    let created = 0;

    // Load existing users to check login uniqueness
    const existingUsers = await db.getAllUsers();
    const usedLogins = new Set(existingUsers.map(u => u.username));

    for (const group of groups) {
        for (const fullName of group.students) {
            try {
                let baseLogin = generateLogin(fullName);
                if (!baseLogin) baseLogin = 'student';

                // Ensure uniqueness by appending a digit
                let login = baseLogin;
                let suffix = 1;
                while (usedLogins.has(login)) {
                    login = `${baseLogin.slice(0, 8)}${suffix}`;
                    suffix++;
                }
                usedLogins.add(login);

                const password = generatePassword();

                await db.createUser({
                    username: login,
                    password,
                    fullName,
                    role: 'student',
                    groupName: group.groupName,
                    email: null,
                });

                credentials.push({ fullName, username: login, password, groupName: group.groupName });
                created++;
            } catch (err) {
                failed.push(`${fullName} (${group.groupName}): ${err.message}`);
            }
        }
    }

    return { created, failed, credentials };
}

// --- Generate Group DOCX ---
/**
 * @param {string} groupName
 * @param {Array<{fullName, username, password}>} students
 * @returns {Promise<Buffer>}
 */
async function generateGroupDocx(groupName, students) {
    const headerRow = new TableRow({
        tableHeader: true,
        children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'ПІБ', bold: true })] })], width: { size: 45, type: WidthType.PERCENTAGE } }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Логін', bold: true })] })], width: { size: 27, type: WidthType.PERCENTAGE } }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Пароль', bold: true })] })], width: { size: 28, type: WidthType.PERCENTAGE } }),
        ]
    });

    const dataRows = students.map((s, i) => new TableRow({
        children: [
            new TableCell({ children: [new Paragraph(s.fullName)], shading: i % 2 === 1 ? { fill: 'F5F5F5' } : undefined }),
            new TableCell({ children: [new Paragraph(s.username)] }),
            new TableCell({ children: [new Paragraph(s.password)] }),
        ]
    }));

    const doc = new Document({
        sections: [{
            children: [
                new Paragraph({ text: `Група: ${groupName}`, heading: HeadingLevel.HEADING_1 }),
                new Paragraph({ text: `Дата генерації: ${new Date().toLocaleString('uk-UA')}`, spacing: { after: 300 } }),
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [headerRow, ...dataRows],
                }),
            ]
        }]
    });
    return Packer.toBuffer(doc);
}

// --- Generate Credentials ZIP ---
/**
 * Returns a ZIP buffer. Each file in the archive is a DOCX for a specific group.
 * Stored only in memory.
 */
async function generateZip(credentials) {
    const JSZip = require('jszip');
    const zip = new JSZip();

    // Group by groupName
    const byGroup = {};
    for (const c of credentials) {
        if (!byGroup[c.groupName]) byGroup[c.groupName] = [];
        byGroup[c.groupName].push(c);
    }

    for (const [groupName, students] of Object.entries(byGroup)) {
        const docBuffer = await generateGroupDocx(groupName, students);
        // Sanitize filename
        const safeName = groupName.replace(/[\\/:*?"<>|]/g, '_');
        zip.file(`${safeName}.docx`, docBuffer);
    }

    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

/**
 * Parses a DOCX buffer to extract student Full Names for course enrollment verification.
 * Targets strings formatted like Cyrillic names (3 words typically).
 * @param {Buffer} buffer - Initial DOCX buffer
 * @returns {Promise<string[]>} - Array of Full Names found in the document
 */
async function parseDocxStudentList(buffer) {
    const JSZip = require('jszip');
    const zip = await JSZip.loadAsync(buffer);
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) throw new Error("Некоректний формат DOCX");

    const xml = await xmlFile.async('string');
    const text = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    
    // Pattern to grab ~3 words starting with capital letters (Cyrillic) supporting apostrophes. 
    const regex = /([А-ЯІЇЄҐ][а-яіїєґ`'’]+(?:\s+[А-ЯІЇЄҐ][а-яіїєґ`'’]+){1,2})/g;
    
    let match;
    const names = [];
    while ((match = regex.exec(text)) !== null) {
        names.push(match[1]);
    }
    return names;
}

module.exports = { importStudents, generateZip, generateLogin, generatePassword, parseDocxStudentList, parsePdfStudentList, parseExcel };
