const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Database setup
let db;

function initDB() {
    return new Promise((resolve, reject) => {
        const dbDir = path.join(__dirname, '../database');
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir);
        }

        db = new sqlite3.Database(path.join(dbDir, 'lab.db'), (err) => {
            if (err) {
                console.error('❌ Database Error:', err);
                return reject(err);
            }
            
            console.log('✅ Database connected');
            createTables();
            resolve();
        });
    });
}

function createTables() {
    db.serialize(() => {
        // Users table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT DEFAULT 'student',
            accessLevel TEXT DEFAULT 'Full',
            authorized INTEGER DEFAULT 1,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Logs table  
        db.run(`CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId TEXT NOT NULL,
            name TEXT NOT NULL,
            action TEXT NOT NULL,
            status TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Insert sample students if empty
        db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
            if (err) return;
            
            if (row.count === 0) {
                const students = [
                    ['7001', 'Jaibharathi', 'Full'],
                    ['7002', 'Manikandan', 'Restricted'],
                    ['7003', 'Mathan', 'Full'],
                    ['7004', 'Gowrisankar', 'Restricted'],
                    ['7005', 'Karthik', 'Full'],
                    ['7006', 'Vignesh', 'Restricted'],
                    ['7007', 'Surya', 'Full'],
                    ['7008', 'Praveen', 'Restricted'],
                    ['7009', 'Dinesh', 'Full'],
                    ['7010', 'Rajesh', 'Restricted']
                ];

                const stmt = db.prepare('INSERT INTO users (id, name, accessLevel) VALUES (?, ?, ?)');
                students.forEach(s => stmt.run(s));
                stmt.finalize();
                console.log('✅ Sample students added');
            }
        });
    });
}

// ========== API ROUTES ==========

// Get all users
app.get('/api/users', (req, res) => {
    db.all('SELECT * FROM users ORDER BY id', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get specific user
app.get('/api/users/:id', (req, res) => {
    db.get('SELECT * FROM users WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'User not found' });
        res.json(row);
    });
});

// Log entry/exit
app.post('/api/log', (req, res) => {
    const { id } = req.body;
    
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
        if (err) return res.json({ success: false, message: 'Database error' });
        if (!user) return res.json({ success: false, message: 'Invalid ID!' });
        if (!user.authorized) return res.json({ success: false, message: 'Access Denied!' });

        db.get('SELECT * FROM logs WHERE userId = ? ORDER BY id DESC LIMIT 1', [id], (err, lastLog) => {
            const isInside = lastLog && lastLog.status === 'Inside';
            const action = isInside ? 'Exit' : 'Entry';
            const status = isInside ? 'Outside' : 'Inside';

            db.run(
                'INSERT INTO logs (userId, name, action, status) VALUES (?, ?, ?, ?)',
                [id, user.name, action, status],
                function(err) {
                    if (err) return res.json({ success: false, message: 'Log failed' });
                    
                    res.json({ 
                        success: true, 
                        message: `${user.name} - ${action}`,
                        action, 
                        status 
                    });
                }
            );
        });
    });
});

// Get logs with filters
app.get('/api/logs', (req, res) => {
    const { startDate, endDate, userId } = req.query;
    let query = 'SELECT * FROM logs WHERE 1=1';
    let params = [];

    if (startDate && endDate) {
        query += ' AND DATE(timestamp) BETWEEN DATE(?) AND DATE(?)';
        params.push(startDate, endDate);
    }
    if (userId) {
        query += ' AND userId = ?';
        params.push(userId);
    }

    query += ' ORDER BY timestamp DESC';
    
    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get active users
app.get('/api/active', (req, res) => {
    db.all(`
        SELECT DISTINCT u.id, u.name 
        FROM logs l 
        JOIN users u ON l.userId = u.id
        WHERE l.status = 'Inside' 
        ORDER BY l.timestamp DESC
    `, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Admin login
app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    res.json({ success: password === 'admin123' });
});

// Add student
app.post('/api/admin/users', (req, res) => {
    const { id, name, accessLevel } = req.body;
    
    if (!id || !name) {
        return res.json({ success: false, message: 'ID and Name required' });
    }

    db.get('SELECT id FROM users WHERE id = ?', [id], (err, row) => {
        if (row) {
            return res.json({ success: false, message: 'ID already exists!' });
        }

        db.run(
            'INSERT INTO users (id, name, accessLevel) VALUES (?, ?, ?)',
            [id, name, accessLevel || 'Full'],
            function(err) {
                if (err) return res.json({ success: false, message: 'Add failed' });
                res.json({ success: true, message: 'Student added!' });
            }
        );
    });
});

// Update student
app.put('/api/admin/users/:id', (req, res) => {
    const { name, accessLevel } = req.body;
    
    db.run(
        'UPDATE users SET name = ?, accessLevel = ? WHERE id = ?',
        [name, accessLevel, req.params.id],
        function(err) {
            if (err) return res.json({ success: false });
            res.json({ success: true, message: 'Updated!' });
        }
    );
});

// Toggle status
app.put('/api/admin/users/:id/status', (req, res) => {
    const { authorized } = req.body;
    
    db.run(
        'UPDATE users SET authorized = ? WHERE id = ?',
        [authorized, req.params.id],
        function(err) {
            if (err) return res.json({ success: false });
            res.json({ success: true });
        }
    );
});

// Delete student
app.delete('/api/admin/users/:id', (req, res) => {
    db.serialize(() => {
        db.run('DELETE FROM logs WHERE userId = ?', [req.params.id]);
        db.run('DELETE FROM users WHERE id = ?', [req.params.id], function(err) {
            if (err) return res.json({ success: false });
            res.json({ success: true, message: 'Deleted!' });
        });
    });
});

// ========== FRONTEND ROUTE (FIXED) ==========
// Serve index.html for all non-API routes
app.use((req, res, next) => {
    // Skip API routes
    if (req.path.startsWith('/api')) {
        return next();
    }
    // Serve index.html for all other routes
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});

// Start server
initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`\n🚀 Server: http://localhost:${PORT}`);
        console.log(`👑 Admin Password: admin123\n`);
    });
}).catch(err => {
    console.error('❌ Failed to start server:', err);
});