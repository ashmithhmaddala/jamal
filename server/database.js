const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, '../game.db'), (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT,
      team TEXT NOT NULL CHECK(team IN ('red', 'blue', 'admin')),
      score INTEGER DEFAULT 0,
      google_id TEXT UNIQUE,
      email TEXT,
      display_name TEXT,
      profile_picture TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Keys/Challenges table
    db.run(`CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      key_value TEXT UNIQUE NOT NULL,
      points INTEGER NOT NULL,
      location TEXT NOT NULL,
      hint TEXT,
      difficulty TEXT DEFAULT 'medium' CHECK(difficulty IN ('easy', 'medium', 'hard', 'expert')),
      file_attachments TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Submissions table (tracks found keys)
    db.run(`CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      challenge_id INTEGER NOT NULL,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (challenge_id) REFERENCES challenges(id),
      UNIQUE(user_id, challenge_id)
    )`);

    // Activity logs table
    db.run(`CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT NOT NULL,
      team TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // Announcements table (admin broadcasts hints/messages)
    db.run(`CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      admin_name TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      priority TEXT DEFAULT 'normal' CHECK(priority IN ('low', 'normal', 'high', 'urgent')),
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (admin_id) REFERENCES users(id)
    )`);

    // Create default admin user (COMMENTED OUT FOR PRODUCTION - Use Google OAuth instead)
    // const adminPassword = bcrypt.hashSync('admin123', 10);
    // db.run(`INSERT OR IGNORE INTO users (username, password, team, email, google_id) VALUES (?, ?, ?, ?, ?)`,
    //   ['admin', adminPassword, 'admin', 'ashmith.maddala@gmail.com', null], (err) => {
    //     if (err) console.error('Error creating admin:', err);
    //     else console.log('Admin user created (username: admin, email: ashmith.maddala@gmail.com, password: admin123)');
    //   });

    // Create sample red team user
    const redPassword = bcrypt.hashSync('red123', 10);
    db.run(`INSERT OR IGNORE INTO users (username, password, team) VALUES (?, ?, ?)`,
      ['redteam', redPassword, 'red'], (err) => {
        if (err) console.error('Error creating red team user:', err);
        else console.log('Red team user created (username: redteam, password: red123)');
      });

    // Create sample blue team user
    const bluePassword = bcrypt.hashSync('blue123', 10);
    db.run(`INSERT OR IGNORE INTO users (username, password, team) VALUES (?, ?, ?)`,
      ['blueteam', bluePassword, 'blue'], (err) => {
        if (err) console.error('Error creating blue team user:', err);
        else console.log('Blue team user created (username: blueteam, password: blue123)');
      });

    // Create sample challenges
    const challenges = [
      {
        name: 'Hidden in Plain Sight',
        description: 'Your first challenge! The flag is waiting for you at a special API endpoint. This is a beginner-friendly challenge to get you started.',
        key: 'FLAG{w3lc0m3_t0_th3_g4m3}',
        points: 100,
        location: '/api/hidden/welcome',
        hint: 'Check the welcome API endpoint',
        difficulty: 'easy'
      },
      {
        name: 'Console Detective',
        description: 'Developers often leave traces in their code. Open your browser\'s developer console and see what secrets you can uncover.',
        key: 'FLAG{j4v4scr1pt_m4st3r}',
        points: 150,
        location: 'Browser Console',
        hint: 'Look in the browser developer console',
        difficulty: 'easy'
      },
      {
        name: 'Secret Route',
        description: 'Not all paths are visible on the surface. Some routes are hidden from the main navigation. Can you discover the secret path?',
        key: 'FLAG{r0ut3_d1sc0v3ry}',
        points: 200,
        location: '/secret-path-12345',
        hint: 'Try exploring unusual URL paths',
        difficulty: 'medium'
      },
      {
        name: 'Header Hunter',
        description: 'HTTP headers can contain valuable information that isn\'t displayed in the browser. Use your network tools to inspect the response headers.',
        key: 'FLAG{http_h34d3r_hunt}',
        points: 250,
        location: 'HTTP Headers',
        hint: 'Inspect the HTTP response headers',
        difficulty: 'medium'
      },
      {
        name: 'Source Code Sleuth',
        description: 'Sometimes the most valuable information is hidden in plain sight. View the HTML source code to find what others might miss.',
        key: 'FLAG{v13w_s0urc3_p0w3r}',
        points: 150,
        location: 'HTML Source',
        hint: 'View the page source code',
        difficulty: 'easy'
      }
    ];

    const stmt = db.prepare(`INSERT OR IGNORE INTO challenges (name, description, key_value, points, location, hint, difficulty) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    challenges.forEach(challenge => {
      stmt.run(challenge.name, challenge.description, challenge.key, challenge.points, challenge.location, challenge.hint, challenge.difficulty);
    });
    stmt.finalize();

    console.log('Database initialized with sample challenges');
  });
}

module.exports = db;
