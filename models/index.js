const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const User = require('./User')(sequelize, DataTypes);
const Course = require('./Course')(sequelize, DataTypes);
const Enrollment = require('./Enrollment')(sequelize, DataTypes);
const Assignment = require('./Assignment')(sequelize, DataTypes);
const Grade = require('./Grade')(sequelize, DataTypes);
const Attestation = require('./Attestation')(sequelize, DataTypes);
const Submission = require('./Submission')(sequelize, DataTypes);
const CourseTeacher = require('./CourseTeacher')(sequelize, DataTypes);
const Ticket = require('./Ticket')(sequelize, DataTypes);
const Notification = require('./Notification')(sequelize, DataTypes);

// --- Associations ---

// Teacher -> Courses
User.hasMany(Course, { foreignKey: 'teacherId', as: 'teacherCourses' });
Course.belongsTo(User, { foreignKey: 'teacherId', as: 'teacher' });

// Students <-> Courses (Many-to-Many via Enrollment)
User.belongsToMany(Course, { through: Enrollment, foreignKey: 'studentId' });
Course.belongsToMany(User, { through: Enrollment, foreignKey: 'courseId' });

Enrollment.belongsTo(User, { foreignKey: 'studentId' });
Enrollment.belongsTo(Course, { foreignKey: 'courseId' });

// Course -> Assignments
Course.hasMany(Assignment, { foreignKey: 'courseId' });
Assignment.belongsTo(Course, { foreignKey: 'courseId' });

// Assignments -> Grades
Assignment.hasMany(Grade, { foreignKey: 'assignmentId' });
Grade.belongsTo(Assignment, { foreignKey: 'assignmentId' });

// User -> Grades
User.hasMany(Grade, { foreignKey: 'studentId' });
Grade.belongsTo(User, { foreignKey: 'studentId' });

// Course -> Attestations
Course.hasMany(Attestation, { foreignKey: 'courseId' });
Attestation.belongsTo(Course, { foreignKey: 'courseId' });

// User -> Attestations
User.hasMany(Attestation, { foreignKey: 'studentId' });
Attestation.belongsTo(User, { foreignKey: 'studentId' });

// Assignment -> Submissions
Assignment.hasMany(Submission, { foreignKey: 'assignmentId' });
Submission.belongsTo(Assignment, { foreignKey: 'assignmentId' });

// User -> Submissions
User.hasMany(Submission, { foreignKey: 'studentId' });
Submission.belongsTo(User, { foreignKey: 'studentId' });

// Course <-> CourseTeacher <-> User (multi-teacher)
Course.hasMany(CourseTeacher, { foreignKey: 'courseId', as: 'courseTeachers' });
CourseTeacher.belongsTo(Course, { foreignKey: 'courseId' });
User.hasMany(CourseTeacher, { foreignKey: 'teacherId', as: 'teachingCourses' });
CourseTeacher.belongsTo(User, { foreignKey: 'teacherId', as: 'teacher' });

// Grade -> grader (teacher who gave the grade)
Grade.belongsTo(User, { foreignKey: 'gradedBy', as: 'grader' });

// User <-> Ticket
User.hasMany(Ticket, { foreignKey: 'userId', as: 'tickets' });
Ticket.belongsTo(User, { foreignKey: 'userId', as: 'author' });

Ticket.belongsTo(User, { foreignKey: 'assignedTo', as: 'assignee' });
// Note: Notification.userId is stored as STRING (UUID) matching User.id — no FK association to avoid type constraint issues

module.exports = {
    sequelize,
    User,
    Course,
    Enrollment,
    Assignment,
    Grade,
    Attestation,
    Submission,
    CourseTeacher,
    Ticket,
    Notification
};
