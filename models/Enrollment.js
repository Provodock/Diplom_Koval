module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Enrollment', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        studentId: { type: DataTypes.STRING, allowNull: false },
        courseId: { type: DataTypes.STRING, allowNull: false }
    }, {
        timestamps: false
    });
};
