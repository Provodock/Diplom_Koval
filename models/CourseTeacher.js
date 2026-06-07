module.exports = (sequelize, DataTypes) => {
    return sequelize.define('CourseTeacher', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        courseId: { type: DataTypes.STRING, allowNull: false },
        teacherId: { type: DataTypes.STRING, allowNull: false },
        role: {
            type: DataTypes.ENUM('lecturer', 'practitioner'),
            allowNull: false,
            defaultValue: 'practitioner'
        }
    }, {
        timestamps: false,
        indexes: [
            { unique: true, fields: ['courseId', 'teacherId'] }
        ]
    });
};
