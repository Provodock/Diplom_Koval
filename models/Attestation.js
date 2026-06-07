module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Attestation', {
        id: { type: DataTypes.STRING, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
        courseId: { type: DataTypes.STRING, allowNull: false },
        studentId: { type: DataTypes.STRING, allowNull: false },
        att1: { type: DataTypes.BOOLEAN, defaultValue: false },
        att2: { type: DataTypes.BOOLEAN, defaultValue: false }
    }, {
        timestamps: false
    });
};
