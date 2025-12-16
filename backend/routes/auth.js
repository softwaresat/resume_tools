import express from 'express';
import bcrypt from 'bcrypt';
import db from '../config/db.js';
import { generateToken, authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, github_url, linkedin_url } = req.body;

    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    // Check if user already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with this email' });
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 10);

    // Insert user
    const result = db.prepare(`
      INSERT INTO users (email, password_hash, name, github_url, linkedin_url)
      VALUES (?, ?, ?, ?, ?)
    `).run(email, password_hash, name, github_url || null, linkedin_url || null);

    const user = {
      id: result.lastInsertRowid,
      email,
      name
    };

    // Generate token
    const token = generateToken(user);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        github_url: github_url || null,
        linkedin_url: linkedin_url || null
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Generate token
    const token = generateToken(user);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        github_url: user.github_url,
        linkedin_url: user.linkedin_url
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get current user profile
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = db.prepare('SELECT id, email, name, full_name, phone, location, github_url, linkedin_url, education, skills FROM users WHERE id = ?').get(req.user.id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Parse JSON fields
    if (user.education) user.education = JSON.parse(user.education);
    if (user.skills) user.skills = JSON.parse(user.skills);

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user data' });
  }
});

// Update user profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, full_name, phone, location, github_url, linkedin_url, education, skills } = req.body;

    db.prepare(`
      UPDATE users 
      SET name = COALESCE(?, name),
          full_name = COALESCE(?, full_name),
          phone = COALESCE(?, phone),
          location = COALESCE(?, location),
          github_url = COALESCE(?, github_url),
          linkedin_url = COALESCE(?, linkedin_url),
          education = COALESCE(?, education),
          skills = COALESCE(?, skills)
      WHERE id = ?
    `).run(name, full_name, phone, location, github_url, linkedin_url, 
           education ? JSON.stringify(education) : null,
           skills ? JSON.stringify(skills) : null,
           req.user.id);

    const user = db.prepare('SELECT id, email, name, full_name, phone, location, github_url, linkedin_url, education, skills FROM users WHERE id = ?').get(req.user.id);
    
    // Parse JSON fields
    if (user.education) user.education = JSON.parse(user.education);
    if (user.skills) user.skills = JSON.parse(user.skills);

    res.json({
      message: 'Profile updated successfully',
      user
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error updating profile' });
  }
});

export default router;

