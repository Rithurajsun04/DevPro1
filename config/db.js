const sql = require('mssql');
const dotenv = require('dotenv');

dotenv.config();

// MSSQL Configuration
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 1433,
    database: process.env.DB_NAME,
    options: {
        encrypt: true, // For Azure or if using SSL
        trustServerCertificate: true, // Change to false in production
        enableArithAbort: true
    },
    connectionTimeout: 30000,
    requestTimeout: 30000,
};

// For Windows Authentication (optional)
if (process.env.DB_DOMAIN) {
    dbConfig.domain = process.env.DB_DOMAIN;
}

// Create connection pool
let pool = null;

const getConnection = async () => {
    try {
        if (!pool) {
            pool = await sql.connect(dbConfig);
            console.log('MSSQL Database connected successfully');
        }
        return pool;
    } catch (error) {
        console.error('Database connection failed:', error);
        throw error;
    }
};

// Create users table if not exists
const createUsersTable = async () => {
    try {
        const connection = await getConnection();
        
        const createTableQuery = `
            IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='users' AND xtype='U')
            CREATE TABLE users (
                id INT IDENTITY(1,1) PRIMARY KEY,
                username NVARCHAR(50) UNIQUE NOT NULL,
                email NVARCHAR(100) UNIQUE NOT NULL,
                password NVARCHAR(255) NOT NULL,
                created_at DATETIME DEFAULT GETDATE(),
                updated_at DATETIME DEFAULT GETDATE()
            )
        `;
        
        await connection.request().query(createTableQuery);
        console.log('Users table created or already exists');
        
        // Create a trigger to auto-update updated_at
        const createTriggerQuery = `
            IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='trg_users_update' AND xtype='TR')
            BEGIN
                EXEC('
                    CREATE TRIGGER trg_users_update
                    ON users
                    AFTER UPDATE
                    AS
                    BEGIN
                        SET NOCOUNT ON;
                        UPDATE users SET updated_at = GETDATE()
                        FROM users u
                        INNER JOIN inserted i ON u.id = i.id
                    END
                ')
            END
        `;
        
        await connection.request().query(createTriggerQuery);
        
    } catch (error) {
        console.error('Error creating users table:', error);
        throw error;
    }
};

// Close connection pool
const closeConnection = async () => {
    if (pool) {
        await pool.close();
        console.log('Database connection closed');
    }
};

module.exports = { getConnection, createUsersTable, closeConnection, sql };