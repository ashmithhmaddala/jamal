const db = require('./database');

// User operations
const userOperations = {
  create: (username, password, team) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, password, team) VALUES (?, ?, ?)',
        [username, password, team],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, username, team });
        }
      );
    });
  },

  findByUsername: (username) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  findById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT id, username, team, score, email FROM users WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  findByGoogleId: (googleId) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE google_id = ?', [googleId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  createWithGoogle: (googleId, username, email, displayName, profilePicture) => {
    return new Promise((resolve, reject) => {
      // Default to red team for Google sign-ups, can be changed later
      const team = 'red';
      db.run(
        'INSERT INTO users (google_id, username, email, display_name, profile_picture, team) VALUES (?, ?, ?, ?, ?, ?)',
        [googleId, username, email, displayName, profilePicture, team],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, username, email, team });
        }
      );
    });
  },

  updateScore: (userId, points) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE users SET score = score + ? WHERE id = ?',
        [points, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  },

  getLeaderboard: () => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT username, team, score FROM users WHERE team IN ("red", "blue") ORDER BY score DESC LIMIT 20',
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  },

  updateUsernameAndTeam: (userId, username, team) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE users SET username = ?, team = ? WHERE id = ?',
        [username, team, userId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }
};

// Team operations
const teamOperations = {
  updateScore: (team, points) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE team_scores SET score = score + ?, updated_at = CURRENT_TIMESTAMP WHERE team = ?',
        [points, team],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  },

  getScores: () => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT team, score FROM team_scores ORDER BY score DESC',
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  },

  checkTeamSubmission: (team, challengeId) => {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM team_submissions WHERE team = ? AND challenge_id = ?',
        [team, challengeId],
        (err, row) => {
          if (err) reject(err);
          else resolve(!!row);
        }
      );
    });
  },

  createTeamSubmission: (team, challengeId, userId, username) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO team_submissions (team, challenge_id, submitted_by_user_id, submitted_by_username) VALUES (?, ?, ?, ?)',
        [team, challengeId, userId, username],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  getTeamSubmissions: (team) => {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT c.id, c.name, c.points, ts.submitted_by_username, ts.submitted_at 
         FROM team_submissions ts 
         JOIN challenges c ON ts.challenge_id = c.id 
         WHERE ts.team = ? 
         ORDER BY ts.submitted_at DESC`,
        [team],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
};

// Challenge operations
const challengeOperations = {
  getAll: () => {
    return new Promise((resolve, reject) => {
      db.all('SELECT id, name, description, points, location, hint, difficulty, file_attachments, is_active FROM challenges WHERE is_active = 1', [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  getById: (id) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM challenges WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  findByKey: (keyValue) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM challenges WHERE key_value = ? AND is_active = 1', [keyValue], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  create: (name, description, keyValue, points, location, hint, difficulty = 'medium', fileAttachments = null) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO challenges (name, description, key_value, points, location, hint, difficulty, file_attachments) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [name, description, keyValue, points, location, hint, difficulty, fileAttachments],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  update: (id, name, description, keyValue, points, location, hint, difficulty, fileAttachments, isActive) => {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE challenges SET name = ?, description = ?, key_value = ?, points = ?, location = ?, hint = ?, difficulty = ?, file_attachments = ?, is_active = ? WHERE id = ?',
        [name, description, keyValue, points, location, hint, difficulty, fileAttachments, isActive, id],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  },

  delete: (id) => {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM challenges WHERE id = ?', [id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
};

// Submission operations
const submissionOperations = {
  create: (userId, challengeId) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO submissions (user_id, challenge_id) VALUES (?, ?)',
        [userId, challengeId],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  checkIfExists: (userId, challengeId) => {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM submissions WHERE user_id = ? AND challenge_id = ?',
        [userId, challengeId],
        (err, row) => {
          if (err) reject(err);
          else resolve(!!row);
        }
      );
    });
  },

  getUserSubmissions: (userId) => {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT c.id, c.name, c.points, s.submitted_at 
         FROM submissions s 
         JOIN challenges c ON s.challenge_id = c.id 
         WHERE s.user_id = ? 
         ORDER BY s.submitted_at DESC`,
        [userId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
};

// Activity log operations
const logOperations = {
  create: (userId, username, team, action, details, ipAddress) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO activity_logs (user_id, username, team, action, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, username, team, action, details, ipAddress],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  getRecent: (limit = 50) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  },

  getByTeam: (team, limit = 50) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM activity_logs WHERE team = ? ORDER BY timestamp DESC LIMIT ?',
        [team, limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }
};

// Announcement operations
const announcementOperations = {
  create: (adminId, adminName, title, message, priority = 'normal') => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO announcements (admin_id, admin_name, title, message, priority) VALUES (?, ?, ?, ?, ?)',
        [adminId, adminName, title, message, priority],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  getRecent: (limit = 50) => {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM announcements ORDER BY timestamp DESC LIMIT ?',
        [limit],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  },

  delete: (id) => {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM announcements WHERE id = ?', [id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
};

module.exports = {
  userOperations,
  challengeOperations,
  submissionOperations,
  logOperations,
  announcementOperations,
  teamOperations
};
