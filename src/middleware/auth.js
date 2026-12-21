const jwt = require('jsonwebtoken');

/**
 * Express middleware that authenticates requests via a Bearer JWT.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Authentication token missing.' });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: 'Server JWT configuration error.' });
    }
    const decoded = jwt.verify(token, secret);
    req.user = {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
    };
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session. Please log in again.' });
  }
}

module.exports = authMiddleware;
