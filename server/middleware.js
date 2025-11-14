const jwt = require('jsonwebtoken');
const { userOperations } = require('./models');

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userOperations.findById(decoded.userId);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user.team !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const redTeamMiddleware = (req, res, next) => {
  if (req.user.team !== 'red') {
    return res.status(403).json({ error: 'Red team access required' });
  }
  next();
};

const blueTeamMiddleware = (req, res, next) => {
  if (req.user.team !== 'blue') {
    return res.status(403).json({ error: 'Blue team access required' });
  }
  next();
};

module.exports = {
  authMiddleware,
  adminMiddleware,
  redTeamMiddleware,
  blueTeamMiddleware
};
