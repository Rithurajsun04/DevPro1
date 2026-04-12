const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { createUsersTable, closeConnection } = require('./config/db');
const authRoutes = require('./routes/authRoutes');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);

// Basic route
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to Node Auth API with MSSQL',
        endpoints: {
            register: 'POST /api/auth/register',
            login: 'POST /api/auth/login',
            getMe: 'GET /api/auth/me (requires token)'
        }
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        success: false,
        message: 'Something went wrong!'
    });
});

// Initialize database and start server
const startServer = async () => {
    try {
        // Create users table if not exists
        await createUsersTable();
        
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(`API available at http://localhost:${PORT}`);
        });
        
        // Handle graceful shutdown
        process.on('SIGINT', async () => {
            console.log('\nShutting down gracefully...');
            await closeConnection();
            process.exit(0);
        });
        
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();