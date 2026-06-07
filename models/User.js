module.exports = (sequelize, DataTypes) => {
    return sequelize.define('User', {
        id: { type: DataTypes.STRING, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
        username: { type: DataTypes.STRING, unique: true, allowNull: false },
        password: { type: DataTypes.STRING, allowNull: false },
        email: { type: DataTypes.STRING, unique: true, allowNull: true },
        fullName: { type: DataTypes.STRING, allowNull: false },
        role: { type: DataTypes.ENUM('admin', 'teacher', 'student'), allowNull: false },
        groupName: { type: DataTypes.STRING, allowNull: true },
        resetToken: { type: DataTypes.STRING, allowNull: true },
        resetTokenExpires: { type: DataTypes.DATE, allowNull: true },
        pendingEmail: { type: DataTypes.STRING, allowNull: true },
        emailVerificationCode: { type: DataTypes.STRING, allowNull: true },
        emailVerificationExpires: { type: DataTypes.DATE, allowNull: true }
    }, {
        timestamps: false
    });
};
