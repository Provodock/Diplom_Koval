module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Ticket', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.STRING, allowNull: false },
        topic: { type: DataTypes.STRING, allowNull: false },
        message: { type: DataTypes.TEXT, allowNull: false },
        screenshot: { type: DataTypes.STRING, allowNull: true },
        status: { 
            type: DataTypes.ENUM('open', 'in_progress', 'resolved'), 
            defaultValue: 'open' 
        },
        assignedTo: { type: DataTypes.STRING, allowNull: true },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });
};
