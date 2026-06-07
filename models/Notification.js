module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Notification', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.STRING, allowNull: false },
        type: { type: DataTypes.STRING(50), allowNull: false },
        data: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
        isRead: { type: DataTypes.BOOLEAN, defaultValue: false }
    }, {
        timestamps: true,
        updatedAt: false
    });
};
