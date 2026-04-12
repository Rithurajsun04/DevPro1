const { getConnection } = require('./config/db');

const testConnection = async () => {
    try {
        const pool = await getConnection();
        const result = await pool.request().query('SELECT GETDATE() as currentTime');
        console.log('✅ Database connected successfully!');
        console.log('Server time:', result.recordset[0].currentTime);
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
    }
};

testConnection();