# Red vs Blue CTF Platform

Team-based capture-the-flag platform with real-time scoring and Google OAuth authentication.

## Stack

**Backend:** Node.js, Express, SQLite, Socket.io, Passport (Google OAuth)  
**Frontend:** React, Socket.io Client, React Router  
**Auth:** JWT + Google OAuth 2.0

## Prerequisites

- Node.js v14+
- npm
- Google OAuth credentials (optional, for OAuth login)

## Quick Setup

### 1. Install Dependencies

```bash
# Root dependencies
npm install

# Client dependencies
cd client
npm install
cd ..
```

### 2. Environment Configuration

Create `server/.env`:
```env
PORT=5000
JWT_SECRET=your-secret-key-change-in-production
SESSION_SECRET=your-session-secret-change-in-production
CLIENT_URL=http://localhost:3000

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
```

### 3. Run Application

```bash
# Both frontend + backend
npm run dev

# OR separately
npm run server  # Terminal 1
npm run client  # Terminal 2
```

**Access:** http://localhost:3000

## Database Schema

Auto-initialized on first run with these tables:

- `users` - User accounts (username, password, google_id, team, email)
- `challenges` - CTF challenges (name, key_value, points, difficulty)
- `submissions` - User flag captures
- `team_submissions` - Team flag captures (prevents duplicate captures)
- `team_scores` - Red/Blue team totals
- `activity_logs` - Action audit trail
- `announcements` - Admin broadcasts

## Authentication

### Standard Registration
- Register at `/register` → choose Red/Blue team
- Login at `/login`

### Google OAuth
- Click "Sign in with Google"
- Complete profile (username + team selection)
- Uses `google_id` for authentication (no password required)

### Admin Access
Default admin user is configured via Google OAuth email in `server/database.js`.  
Comment out default credentials for production.

## Team System

**Red Team:** Offensive players who capture flags  
**Blue Team:** Currently spectators (can view activity)  
**Admin Team:** Platform administrators

### Team Scoring
- Each team functions as a single unit
- Team members collectively contribute to team score
- Each challenge can only be captured once per team
- Leaderboard displays team totals, not individual scores

## API Reference

### Public Endpoints
```
POST   /api/auth/register                    # Create account
POST   /api/auth/login                       # Standard login
GET    /api/auth/google                      # OAuth initiation
GET    /api/auth/google/callback             # OAuth callback
POST   /api/auth/complete-google-signup      # Profile completion
GET    /api/scoreboard                       # Team scores
```

### Protected Endpoints (requires JWT)
```
GET    /api/challenges                       # List active challenges
POST   /api/challenges/submit                # Submit flag (Red team only)
GET    /api/logs                             # Activity feed
GET    /api/announcements                    # Admin announcements
GET    /api/user/profile                     # User data
GET    /api/user/submissions                 # User's captures
```

### Admin Endpoints
```
GET    /api/admin/challenges                 # All challenges + keys
POST   /api/admin/challenges                 # Create challenge
PUT    /api/admin/challenges/:id             # Update challenge
DELETE /api/admin/challenges/:id             # Delete challenge
POST   /api/admin/announcements              # Post announcement
DELETE /api/admin/announcements/:id          # Delete announcement
```

## Creating Challenges

### Via Admin Panel
1. Login as admin
2. Navigate to Admin Panel
3. Click "Create Challenge"
4. Required fields:
   - **Name:** Challenge title
   - **Key:** Flag format `FLAG{...}`
   - **Points:** Score value
   - **Difficulty:** easy/medium/hard/expert
   - **Location:** Where to find it
   - **Hint:** Player guidance
   - **Active:** Enable/disable

### Via Code
Add hidden endpoints in `server/index.js`:

```javascript
app.get('/secret-endpoint', (req, res) => {
  res.json({ flag: 'FLAG{your_flag_here}' });
});
```

Then create matching challenge via admin panel.

## Real-time Features (Socket.io)

**Events:**
- `new-activity` - Broadcast user actions
- `scoreboard-update` - Team score changes
- `new-announcement` - Admin broadcasts
- `announcement-deleted` - Announcement removal

**Connection:**
```javascript
socket.on('scoreboard-update', (teamScores) => {
  // Update UI with new team scores
});
```

## Project Structure

```
├── server/
│   ├── index.js          # Express server + routes
│   ├── database.js       # SQLite initialization
│   ├── models.js         # DB operations
│   └── middleware.js     # Auth middleware
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Login.js
│   │   │   ├── Register.js
│   │   │   ├── Dashboard.js
│   │   │   ├── AdminPanel.js
│   │   │   ├── AuthCallback.js      # OAuth handler
│   │   │   ├── TeamSetup.js         # Profile completion
│   │   │   ├── LetterGlitch.js      # Background animation
│   │   │   ├── FaultyTerminal.js    # Terminal effect
│   │   │   └── DecryptedText.js     # Text animation
│   │   ├── App.js
│   │   └── App.css
│   └── package.json
├── game.db               # SQLite database (auto-created)
├── .env                  # Environment config
└── package.json
```

## Troubleshooting

### Port in Use
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:5000 | xargs kill -9
```

### Reset Database
```bash
rm game.db
npm run server  # Reinitializes DB
```

### Google OAuth Issues
- Verify credentials in Google Cloud Console
- Ensure callback URL matches exactly
- Check `GOOGLE_CALLBACK_URL` in `.env`
- Whitelist `http://localhost:5000` in OAuth settings

### Cannot Connect Frontend to Backend
- Verify backend running on port 5000
- Check `REACT_APP_API_URL` in client environment
- Ensure CORS is enabled for `CLIENT_URL`

## Security Notes

**⚠️ Development/Educational Use**

- Change `JWT_SECRET` and `SESSION_SECRET` in production
- Use HTTPS in production
- Store `.env` securely (never commit)
- Implement rate limiting (included)
- Validate all user inputs
- Consider PostgreSQL/MySQL for production

## Extension Ideas

- Multiple game sessions/rooms
- Time-limited challenges
- Hint system with point penalties
- Achievement badges
- Team chat channels
- Challenge difficulty progression
- File upload challenges
- Binary exploitation challenges

---

**License:** MIT
