require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const db = require('./database');
const {
  userOperations,
  challengeOperations,
  submissionOperations,
  logOperations,
  announcementOperations,
  teamOperations
} = require('./models');
const {
  authMiddleware,
  adminMiddleware,
  redTeamMiddleware,
  blueTeamMiddleware
} = require('./middleware');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-session-secret-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Passport configuration
app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await userOperations.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback'
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      // Check if user exists
      let user = await userOperations.findByGoogleId(profile.id);
      
      if (!user) {
        // Create new user with Google account
        const username = profile.emails[0].value.split('@')[0] + '_' + Math.random().toString(36).substr(2, 4);
        user = await userOperations.createWithGoogle(
          profile.id,
          username,
          profile.emails[0].value,
          profile.displayName,
          profile.photos[0]?.value
        );
      }
      
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  }
));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});
app.use('/api/', limiter);

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('join-room', (data) => {
    socket.join(data.team);
    console.log(`User ${data.username} joined ${data.team} team room`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Helper function to emit activity
const emitActivity = async (userId, username, team, action, details, ipAddress) => {
  try {
    await logOperations.create(userId, username, team, action, details, ipAddress);
    const activity = {
      username,
      team,
      action,
      details,
      timestamp: new Date()
    };
    
    // Don't broadcast admin activities to regular users
    if (team !== 'admin') {
      // Send to all clients
      io.emit('new-activity', activity);
      
      // Send to blue team with extra details
      if (team === 'red') {
        io.to('blue').emit('red-team-activity', activity);
      }
    } else {
      // Only send admin activities to admin room
      io.to('admin').emit('new-activity', activity);
    }
  } catch (error) {
    console.error('Error emitting activity:', error);
  }
};

// Google OAuth Routes
app.get('/api/auth/google',
  passport.authenticate('google', { 
    scope: ['profile', 'email']
  })
);

app.get('/api/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  async (req, res) => {
    try {
      const user = await userOperations.findById(req.user.id);
      
      // Check if user needs to complete profile setup (username starts with email + random)
      const needsSetup = !user.username || user.username.includes('_') && user.username.split('_').length > 1;
      
      if (needsSetup) {
        // Redirect to team setup page with temporary user ID
        res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/auth/callback?setupRequired=true&tempUserId=${user.id}&email=${encodeURIComponent(user.email)}`);
        return;
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: req.user.id, username: req.user.username, team: req.user.team },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      await emitActivity(
        req.user.id,
        req.user.username,
        req.user.team,
        'USER_LOGIN',
        'User logged in via Google',
        req.ip
      );

      // Redirect to frontend with token
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/auth/callback?token=${token}&user=${encodeURIComponent(JSON.stringify({
        id: req.user.id,
        username: req.user.username,
        team: req.user.team,
        email: req.user.email
      }))}`);
    } catch (error) {
      console.error('Google callback error:', error);
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/login?error=auth_failed`);
    }
  }
);

// Complete Google signup with username and team
app.post('/api/auth/complete-google-signup', async (req, res) => {
  try {
    const { tempUserId, username, team } = req.body;

    if (!tempUserId || !username || !team) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (!['red', 'blue'].includes(team)) {
      return res.status(400).json({ error: 'Invalid team selection' });
    }

    if (username.length < 3 || username.length > 20) {
      return res.status(400).json({ error: 'Username must be 3-20 characters' });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
    }

    // Check if username is taken
    const existingUser = await userOperations.findByUsername(username);
    if (existingUser && existingUser.id !== parseInt(tempUserId)) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Update user's username and team
    await new Promise((resolve, reject) => {
      db.run(
        'UPDATE users SET username = ?, team = ? WHERE id = ?',
        [username, team, tempUserId],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    const user = await userOperations.findById(tempUserId);

    const token = jwt.sign(
      { userId: user.id, username: user.username, team: user.team },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await emitActivity(user.id, username, team, 'USER_REGISTERED', 'New Google user completed profile setup', req.ip);

    res.json({
      token,
      user: { id: user.id, username: user.username, team: user.team, email: user.email }
    });
  } catch (error) {
    console.error('Google signup completion error:', error);
    res.status(500).json({ error: 'Failed to complete signup' });
  }
});

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, team } = req.body;

    if (!username || !password || !team) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (!['red', 'blue'].includes(team)) {
      return res.status(400).json({ error: 'Invalid team selection' });
    }

    const existingUser = await userOperations.findByUsername(username);
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await userOperations.create(username, hashedPassword, team);

    const token = jwt.sign(
      { userId: user.id, username: user.username, team: user.team },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await emitActivity(user.id, username, team, 'USER_REGISTERED', 'New user joined the game', req.ip);

    res.json({
      token,
      user: { id: user.id, username: user.username, team: user.team }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await userOperations.findByUsername(username);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, username: user.username, team: user.team },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await emitActivity(user.id, username, user.team, 'USER_LOGIN', 'User logged in', req.ip);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        team: user.team,
        score: user.score
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Protected Routes
app.get('/api/user/profile', authMiddleware, async (req, res) => {
  try {
    const user = await userOperations.findById(req.user.id);
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

app.get('/api/user/submissions', authMiddleware, async (req, res) => {
  try {
    const submissions = await submissionOperations.getUserSubmissions(req.user.id);
    res.json(submissions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch submissions' });
  }
});

// Challenge Routes
app.get('/api/challenges', authMiddleware, async (req, res) => {
  try {
    const challenges = await challengeOperations.getAll();
    // Don't send the actual key values to the client
    const safeChallenges = challenges.map(c => ({
      id: c.id,
      name: c.name,
      points: c.points,
      hint: c.hint
    }));
    res.json(safeChallenges);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch challenges' });
  }
});

app.post('/api/challenges/submit', authMiddleware, async (req, res) => {
  try {
    const { key } = req.body;

    if (req.user.team !== 'red') {
      return res.status(403).json({ error: 'Only red team can submit keys' });
    }

    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'KEY_ATTEMPT',
      `Attempted key: ${key.substring(0, 10)}...`,
      req.ip
    );

    const challenge = await challengeOperations.findByKey(key);
    if (!challenge) {
      return res.status(400).json({ error: 'Invalid key' });
    }

    // Check if this team has already captured this challenge
    const teamAlreadySubmitted = await teamOperations.checkTeamSubmission(req.user.team, challenge.id);
    if (teamAlreadySubmitted) {
      return res.status(400).json({ error: 'Your team has already captured this challenge' });
    }

    // Record team submission and update team score
    await teamOperations.createTeamSubmission(req.user.team, challenge.id, req.user.id, req.user.username);
    await teamOperations.updateScore(req.user.team, challenge.points);

    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'KEY_FOUND',
      `${req.user.username} captured ${challenge.name} for ${req.user.team.toUpperCase()} TEAM (+${challenge.points} points)`,
      req.ip
    );

    // Emit team scoreboard update
    const teamScores = await teamOperations.getScores();
    io.emit('scoreboard-update', teamScores);

    res.json({
      success: true,
      challenge: challenge.name,
      points: challenge.points
    });
  } catch (error) {
    console.error('Submit error:', error);
    res.status(500).json({ error: 'Submission failed' });
  }
});

// Scoreboard - Team-based
app.get('/api/scoreboard', async (req, res) => {
  try {
    const teamScores = await teamOperations.getScores();
    res.json(teamScores);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch scoreboard' });
  }
});

// Activity Logs
app.get('/api/logs', authMiddleware, async (req, res) => {
  try {
    const logs = await logOperations.getRecent(100);
    // Filter out admin activities for non-admin users
    const filteredLogs = req.user.team === 'admin' 
      ? logs 
      : logs.filter(log => log.team !== 'admin');
    res.json(filteredLogs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

// Announcements
app.get('/api/announcements', authMiddleware, async (req, res) => {
  try {
    const announcements = await announcementOperations.getRecent(50);
    res.json(announcements);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

app.post('/api/admin/announcements', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { title, message, priority } = req.body;
    const announcement = await announcementOperations.create(
      req.user.id,
      req.user.username,
      title,
      message,
      priority
    );
    
    // Broadcast announcement to all connected clients
    io.emit('new-announcement', {
      id: announcement.id,
      admin_name: req.user.username,
      title,
      message,
      priority,
      timestamp: new Date()
    });

    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'ANNOUNCEMENT_POSTED',
      `Posted announcement: ${title}`,
      req.ip
    );
    
    res.json({ success: true, announcement });
  } catch (error) {
    console.error('Announcement error:', error);
    res.status(500).json({ error: 'Failed to post announcement' });
  }
});

app.delete('/api/admin/announcements/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await announcementOperations.delete(req.params.id);
    
    // Notify clients to remove announcement
    io.emit('announcement-deleted', { id: req.params.id });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

// Admin Routes
app.get('/api/admin/challenges', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const challenges = await challengeOperations.getAll();
    res.json(challenges);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch challenges' });
  }
});

app.post('/api/admin/challenges', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, keyValue, points, location, hint, difficulty, fileAttachments } = req.body;
    const challenge = await challengeOperations.create(name, description, keyValue, points, location, hint, difficulty, fileAttachments);
    
    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'CHALLENGE_CREATED',
      `Created challenge: ${name}`,
      req.ip
    );
    
    res.json(challenge);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create challenge' });
  }
});

app.put('/api/admin/challenges/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, keyValue, points, location, hint, difficulty, fileAttachments, isActive } = req.body;
    await challengeOperations.update(req.params.id, name, description, keyValue, points, location, hint, difficulty, fileAttachments, isActive);
    
    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'CHALLENGE_UPDATED',
      `Updated challenge: ${name}`,
      req.ip
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update challenge' });
  }
});

app.delete('/api/admin/challenges/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    await challengeOperations.delete(req.params.id);
    
    await emitActivity(
      req.user.id,
      req.user.username,
      req.user.team,
      'CHALLENGE_DELETED',
      `Deleted challenge ID: ${req.params.id}`,
      req.ip
    );
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete challenge' });
  }
});

// Hidden challenge routes (for Red Team to discover)
app.get('/api/hidden/welcome', (req, res) => {
  res.json({ 
    message: 'Congratulations! You found a hidden endpoint!',
    key: 'FLAG{w3lc0m3_t0_th3_g4m3}'
  });
});

app.get('/secret-path-12345', (req, res) => {
  res.json({
    message: 'Secret route discovered!',
    key: 'FLAG{r0ut3_d1sc0v3ry}'
  });
});

app.get('/api/info', (req, res) => {
  res.set('X-Secret-Flag', 'FLAG{http_h34d3r_hunt}');
  res.json({ message: 'Check the headers for something interesting...' });
});

// HTML page with hidden flag in source
app.get('/treasure', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Treasure Hunt</title>
      <script>
        console.log('Looking for something? Here\\'s a hint: FLAG{j4v4scr1pt_m4st3r}');
      </script>
    </head>
    <body>
      <h1>Welcome to the Treasure Hunt!</h1>
      <p>There might be something hidden here...</p>
      <!-- Secret: FLAG{v13w_s0urc3_p0w3r} -->
    </body>
    </html>
  `);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server ready for real-time updates`);
});
