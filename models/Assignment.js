module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Assignment', {
        id: { type: DataTypes.STRING, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
        courseId: { type: DataTypes.STRING, allowNull: false },
        title: { type: DataTypes.STRING, allowNull: false },
        maxScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
        deadline: { type: DataTypes.DATE, allowNull: true },
        testLink: { type: DataTypes.STRING, allowNull: true },
        allowFileUpload: { type: DataTypes.BOOLEAN, defaultValue: true },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    }, {
        timestamps: false
    });
};
