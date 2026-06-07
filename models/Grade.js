module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Grade', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        studentId: { type: DataTypes.STRING, allowNull: false },
        assignmentId: { type: DataTypes.STRING, allowNull: false },
        score: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
        comment: { type: DataTypes.TEXT, allowNull: true },
        gradedBy: { type: DataTypes.STRING, allowNull: true }
    }, {
        timestamps: true
    });
};
