const jwt = require('jsonwebtoken');
const User = require('../models/User');

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function formatUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

/**
 * Register a new user account and return a signed JWT.
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (!name || !String(name).trim() || !email || !String(email).trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = User.findByEmail(normalizedEmail);
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
    });

    const token = createToken(user);
    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Authenticate an existing user and return a signed JWT.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !String(email).trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const userRow = User.findByEmail(normalizedEmail);
    if (!userRow) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await User.comparePassword(password, userRow.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      createdAt: userRow.created_at,
    };

    const token = createToken(user);
    return res.json({
      message: 'Logged in successfully.',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Return the profile of the currently authenticated user.
 */
function getMe(req, res, next) {
  try {
    const user = User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.json({ user: formatUser(user) });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  getMe,
};
