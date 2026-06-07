const { Op, Sequelize } = require('sequelize');
const bcrypt = require('bcrypt');
const { User, Course, Enrollment, Assignment, Grade, Attestation } = require('./models');
const { v4: uuidv4 } = require('uuid');
const { getSettings } = require('./serverSettings');

const db = {
    // --- USERS ---
    getUserByCredentials: async (loginInput, password) => {
        const user = await User.findOne({
            where: {
                [Op.or]: [
                    { username: loginInput },
                    { email: loginInput }
                ]
            }
        });
        if (!user) return null;
        
        // Bcrypt comparison
        const match = await bcrypt.compare(password, user.password);
        if (match) return user.toJSON();
        return null;
    },

    getUserByEmail: async (email) => {
        const user = await User.findOne({ where: { email } });
        return user ? user.toJSON() : null;
    },

    updateUser: async (id, updates) => {
        const user = await User.findByPk(id);
        if (user) {
            if (updates.password) {
                updates.password = await bcrypt.hash(updates.password, 10);
            }
            await user.update(updates);
            return user.toJSON();
        }
        return null;
    },

    findUserByResetToken: async (token) => {
        const user = await User.findOne({
            where: {
                resetToken: token,
                resetTokenExpires: { [Op.gt]: new Date() }
            }
        });
        return user ? user.toJSON() : null;
    },

    getAllUsers: async () => {
        return await User.findAll({ raw: true });
    },

    createUser: async (userData) => {
        const hashedPassword = await bcrypt.hash(userData.password, 10);
        const newUser = await User.create({
            id: uuidv4(),
            ...userData,
            password: hashedPassword
        });
        return newUser.toJSON();
    },

    deleteUser: async (id) => {
        await User.destroy({ where: { id } });
    },

    getUserById: async (id) => {
        const user = await User.findByPk(id);
        return user ? user.toJSON() : null;
    },

    checkPasswordMatch: async (userId, plainPassword) => {
        const user = await User.findByPk(userId);
        if (!user) return false;
        return bcrypt.compare(plainPassword, user.password);
    },


    // --- COURSES ---
    getCoursesByTeacher: async (teacherId) => {
        return await Course.findAll({ where: { teacherId }, raw: true });
    },

    getCoursesByIds: async (ids) => {
        if (!ids || ids.length === 0) return [];
        return await Course.findAll({ where: { id: ids }, raw: true });
    },

    getCourseById: async (courseId) => {
        const course = await Course.findByPk(courseId);
        return course ? course.toJSON() : null;
    },

    createCourse: async (courseData) => {
        const exists = await Course.findOne({ where: { joinCode: courseData.joinCode } });
        if (exists) return null;

        const newCourse = await Course.create({ id: uuidv4(), ...courseData });
        return newCourse.toJSON();
    },

    joinCourse: async (studentId, joinCode) => {
        const { allowJoinByCode } = getSettings();
        
        let course = await Course.findOne({ 
            where: { 
                tempJoinCode: joinCode,
                tempJoinCodeExpires: { [Op.gt]: new Date() }
            } 
        });

        if (!course && allowJoinByCode) {
            course = await Course.findOne({ where: { joinCode } });
        }

        if (!course) return false;

        const [enrollment, created] = await Enrollment.findOrCreate({
            where: { studentId, courseId: course.id }
        });
        return created;
    },

    getStudentCourses: async (studentId) => {
        const enrollments = await Enrollment.findAll({ where: { studentId } });
        const courseIds = enrollments.map(e => e.courseId);
        return await Course.findAll({ where: { id: courseIds }, raw: true });
    },

    updateCourse: async (id, data) => {
        await Course.update(data, { where: { id } });
    },

    // --- ASSIGNMENTS & GRADES ---
    createAssignment: async (data) => {
        let { deadline, maxScore } = data;
        let d = deadline ? new Date(deadline) : null;
        if (d && isNaN(d.getTime())) d = null;
        let ms = parseInt(maxScore) || 100;
        await Assignment.create({ id: uuidv4(), ...data, deadline: d, maxScore: ms });
    },

    updateAssignment: async (id, data) => {
        let { deadline, maxScore } = data;
        let d = deadline ? new Date(deadline) : null;
        if (d && isNaN(d.getTime())) d = null;
        let ms = parseInt(maxScore) || 100;
        await Assignment.update({ ...data, deadline: d, maxScore: ms }, { where: { id } });
    },

    deleteAssignment: async (id) => {
        await Assignment.destroy({ where: { id } });
    },

    getAssignmentById: async (id) => {
        const asg = await Assignment.findByPk(id);
        return asg ? asg.toJSON() : null;
    },

    getCourseAssignments: async (courseId) => {
        return await Assignment.findAll({ where: { courseId }, order: [['createdAt', 'ASC']], raw: true });
    },

    getAllAssignments: async () => {
        return await Assignment.findAll({ raw: true });
    },

    saveGradesBulk: async (updates) => {
        for (const update of updates) {
            if (update.score !== null || update.comment !== "") {
                const [grade, created] = await Grade.findOrCreate({
                    where: { studentId: update.studentId, assignmentId: update.assignmentId },
                    defaults: { score: update.score, comment: update.comment, gradedBy: update.gradedBy || null }
                });
                if (!created) {
                    await grade.update({ score: update.score, comment: update.comment, gradedBy: update.gradedBy || grade.gradedBy });
                }
            }
        }
    },

    getStudentGrades: async (studentId) => {
        return await Grade.findAll({ where: { studentId }, raw: true });
    },

    getCourseRoster: async (courseId) => {
        const enrollments = await Enrollment.findAll({ where: { courseId } });
        const studentIds = enrollments.map(e => e.studentId);
        return await User.findAll({ where: { id: studentIds }, raw: true });
    },


    // --- ATTESTATION LOGIC ---
    getAttestationsByCourse: async (courseId) => {
        return await Attestation.findAll({ where: { courseId }, raw: true });
    },

    getStudentAttestations: async (studentId) => {
        return await Attestation.findAll({ where: { studentId }, raw: true });
    },

    saveAttestationsBulk: async (courseId, updates) => {
        for (const update of updates) {
            const [att, created] = await Attestation.findOrCreate({
                where: { studentId: update.studentId, courseId: courseId },
                defaults: { att1: update.att1, att2: update.att2, id: uuidv4() }
            });
            if (!created) {
                await att.update({ att1: update.att1, att2: update.att2 });
            }
        }
    },

    updateCourseAttestationSettings: async (courseId, settings) => {
        await Course.update(settings, { where: { id: courseId } });
    },

    // --- ADMIN / SEARCH ---
    getAllCourses: async () => {
        return await Course.findAll({ raw: true });
    },

    searchCoursesAdmin: async (query) => {
        if (!query) return await Course.findAll({ raw: true });
        return await Course.findAll({
            where: {
                title: { [Op.iLike]: `%${query}%` }
            },
            raw: true
        });
    },

    getCourseAssignmentsBulk: async (courseIds) => {
        if (!courseIds || courseIds.length === 0) return [];
        return await Assignment.findAll({ where: { courseId: courseIds }, raw: true });
    },

    getStudentGradesBulk: async (studentIds) => {
        if (!studentIds || studentIds.length === 0) return [];
        return await Grade.findAll({ where: { studentId: studentIds }, raw: true });
    },

    searchStudentsPublic: async (query) => {
        if (!query) return [];

        const students = await User.findAll({
            where: {
                role: 'student',
                [Op.or]: [
                    Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('fullName')), 'LIKE', '%' + query.toLowerCase() + '%'),
                    Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('groupName')), 'LIKE', '%' + query.toLowerCase() + '%')
                ]
            },
            raw: true
        });

        if (students.length === 0) return [];

        const studentIds = students.map(s => s.id);
        const enrollments = await Enrollment.findAll({ where: { studentId: studentIds }, raw: true });

        let allCourses = [];
        let allAssignments = [];
        let allGrades = [];

        const courseIds = [...new Set(enrollments.map(e => e.courseId))];
        if (courseIds.length > 0) {
            allCourses = await Course.findAll({ where: { id: courseIds }, raw: true });
            allAssignments = await Assignment.findAll({ where: { courseId: courseIds }, raw: true });
            allGrades = await Grade.findAll({ where: { studentId: studentIds }, raw: true });
        }

        const results = [];
        for (const student of students) {
            const studentEnrollments = enrollments.filter(e => e.studentId === student.id);
            const myCourseIds = studentEnrollments.map(e => e.courseId);
            const myCourses = allCourses.filter(c => myCourseIds.includes(c.id));
            const myGradesList = allGrades.filter(g => g.studentId === student.id);

            // Use active courses if available, else fall back to all courses — same as StudentView.jsx
            const activeCourses = myCourses.filter(c => !c.isArchived);
            const coursesToConsider = activeCourses.length > 0 ? activeCourses : myCourses;

            let totalRatioSum = 0;
            let validCourseCount = 0;

            for (const course of coursesToConsider) {
                const courseAssignments = allAssignments.filter(a => a.courseId === course.id);
                if (courseAssignments.length === 0) continue;

                // Ungraded = 0 score, ALL assignments count in max — identical to /api/students/:id
                let cScore = 0;
                let cMax = 0;
                for (const asm of courseAssignments) {
                    const grade = myGradesList.find(g => g.assignmentId === asm.id);
                    const score = grade && grade.score !== null ? parseFloat(grade.score) : 0;
                    cScore += score;
                    cMax += parseInt(asm.maxScore) || 0;
                }
                // Cap per course, just like server.js /api/students/:id does
                if (cScore > 100) cScore = 100;
                if (cMax > 100) cMax = 100;

                if (cMax > 0) {
                    totalRatioSum += cScore / cMax;
                    validCourseCount++;
                }
            }

            const avgScore = validCourseCount > 0
                ? Math.round((totalRatioSum / validCourseCount) * 100)
                : 0;

            results.push({
                id: student.id,
                fullName: student.fullName,
                groupName: student.groupName,
                courseCount: myCourseIds.length,
                avgScore
            });
        }
        return results;
    }
};

module.exports = db;