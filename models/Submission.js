module.exports = (sequelize, DataTypes) => {
    return sequelize.define('Submission', {
        id: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        studentId: {
            type: DataTypes.STRING,
            allowNull: false
        },
        assignmentId: {
            type: DataTypes.STRING,
            allowNull: false
        },
        driveFileId: {
            type: DataTypes.STRING,
            allowNull: false
        },
        fileName: {
            type: DataTypes.STRING,
            allowNull: false
        },
        mimeType: {
            type: DataTypes.STRING,
            defaultValue: 'application/octet-stream'
        }
    }, {
        timestamps: true
    });
};
