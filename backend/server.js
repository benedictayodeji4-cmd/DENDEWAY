const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Security Headers (Manual Implementation of core Helmet features)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' https://photon.komoot.io; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://photon.komoot.io; connect-src 'self' https://photon.komoot.io;");
    next();
});

// Simple Rate Limiter for API (prevents spamming)
const rateLimitMap = new Map();
const rateLimitMiddleware = (req, res, next) => {
    const ip = req.ip;
    const now = Date.now();
    const timeframe = 15 * 60 * 1000; // 15 mins
    const limit = 50;

    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, { count: 1, resetAt: now + timeframe });
    } else {
        const stats = rateLimitMap.get(ip);
        if (now > stats.resetAt) {
            rateLimitMap.set(ip, { count: 1, resetAt: now + timeframe });
        } else if (stats.count >= limit) {
            return res.status(429).json({ "error": "Too many requests, please try again later." });
        } else {
            stats.count++;
        }
    }
    next();
};

app.use('/api/', rateLimitMiddleware);

// Serve Static Files (Frontend)
// Only serve the 'public' directory to prevent exposing backend source code or database
app.use(express.static(path.join(__dirname, '../public')));

// API Routes

// Create a new order (Called before redirecting to WhatsApp if we wanted to log it)
app.post('/api/orders', (req, res) => {
    const { name, pickup, dropoff } = req.body;

    if (!name || !pickup || !dropoff) {
        res.status(400).json({ "error": "Missing required fields" });
        return;
    }

    const sql = 'INSERT INTO orders (name, pickup, dropoff) VALUES (?,?,?)';
    const params = [name, pickup, dropoff];

    db.run(sql, params, function (err, result) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": {
                id: this.lastID,
                name,
                pickup,
                dropoff
            }
        });
    });
});

// Note: /api/orders GET route removed to prevent exposing customer data via the backend API.
// If you need an admin panel, consider adding authentication.

// Start Server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
