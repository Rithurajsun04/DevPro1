const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getConnection, sql } = require('../config/db');

// Generate JWT Token
const generateToken = (userId, username, email) => {
    return jwt.sign(
        { userId, username, email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE }
    );
};

// Register User
const register = async (req, res) => {
    let transaction;
    try {
        const { username, email, password } = req.body;

        // Validation
        if (!username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields: username, email, password'
            });
        }

        const pool = await getConnection();
        
        // Check if user already exists
        const checkUserQuery = `
            SELECT * FROM users WHERE email = @email OR username = @username
        `;
        
        const checkResult = await pool.request()
            .input('email', sql.NVarChar, email)
            .input('username', sql.NVarChar, username)
            .query(checkUserQuery);

        if (checkResult.recordset.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'User already exists with this email or username'
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert user into database
        const insertQuery = `
            INSERT INTO users (username, email, password)
            OUTPUT INSERTED.id, INSERTED.username, INSERTED.email
            VALUES (@username, @email, @password)
        `;
        
        const insertResult = await pool.request()
            .input('username', sql.NVarChar, username)
            .input('email', sql.NVarChar, email)
            .input('password', sql.NVarChar, hashedPassword)
            .query(insertQuery);

        const newUser = insertResult.recordset[0];

        // Generate token
        const token = generateToken(newUser.id, newUser.username, newUser.email);

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            token,
            user: {
                id: newUser.id,
                username: newUser.username,
                email: newUser.email
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during registration',
            error: error.message
        });
    }
};

// Login User
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password'
            });
        }

        const pool = await getConnection();

        // Check if user exists
        const userQuery = `
            SELECT * FROM users WHERE email = @email
        `;
        
        const userResult = await pool.request()
            .input('email', sql.NVarChar, email)
            .query(userQuery);

        if (userResult.recordset.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        const user = userResult.recordset[0];

        // Check password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Generate token
        const token = generateToken(user.id, user.username, user.email);

        res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login',
            error: error.message
        });
    }
};

// Get current user (protected route example)
const getCurrentUser = async (req, res) => {
    try {
        const pool = await getConnection();
        
        const userQuery = `
            SELECT id, username, email, created_at 
            FROM users 
            WHERE id = @userId
        `;
        
        const userResult = await pool.request()
            .input('userId', sql.Int, req.user.userId)
            .query(userQuery);

        if (userResult.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.status(200).json({
            success: true,
            user: userResult.recordset[0]
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

module.exports = { register, login, getCurrentUser };