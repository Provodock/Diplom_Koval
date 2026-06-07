module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Course', {
        id: { type: DataTypes.STRING, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
        title: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        joinCode: { type: DataTypes.STRING, unique: true, allowNull: false },
        tempJoinCode: { type: DataTypes.STRING, allowNull: true },
        tempJoinCodeExpires: { type: DataTypes.DATE, allowNull: true },
        teacherId: { type: DataTypes.STRING, allowNull: false },
        att1Cond: { type: DataTypes.STRING, allowNull: true },
        att1Settings: { type: DataTypes.JSON, allowNull: true },
        att2Cond: { type: DataTypes.STRING, allowNull: true },
        att2Settings: { type: DataTypes.JSON, allowNull: true },
        isArchived: { type: DataTypes.BOOLEAN, defaultValue: false },
        archivedAt: { type: DataTypes.DATE, allowNull: true },
        attestationsLocked: { type: DataTypes.BOOLEAN, defaultValue: false },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    }, {
        timestamps: false
    });
};
