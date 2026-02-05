import express from 'express';
import db from '../config/db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all experiences for the logged-in user
router.get('/', (req, res) => {
  try {
    const experiences = db.prepare(`
      SELECT * FROM experiences 
      WHERE user_id = ? 
      ORDER BY 
        CASE WHEN end_date IS NULL OR end_date = 'Present' THEN 1 ELSE 0 END DESC,
        start_date DESC
    `).all(req.user.id);

    // Parse JSON fields
    const parsedExperiences = experiences.map(exp => ({
      ...exp,
      bullets: JSON.parse(exp.bullets),
      skills: exp.skills ? JSON.parse(exp.skills) : []
    }));

    res.json({ experiences: parsedExperiences });
  } catch (error) {
    console.error('Get experiences error:', error);
    res.status(500).json({ error: 'Error fetching experiences' });
  }
});

// Get a single experience by ID
router.get('/:id', (req, res) => {
  try {
    const experience = db.prepare(`
      SELECT * FROM experiences 
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!experience) {
      return res.status(404).json({ error: 'Experience not found' });
    }

    // Parse JSON fields
    experience.bullets = JSON.parse(experience.bullets);
    experience.skills = experience.skills ? JSON.parse(experience.skills) : [];

    res.json({ experience });
  } catch (error) {
    console.error('Get experience error:', error);
    res.status(500).json({ error: 'Error fetching experience' });
  }
});

// Create a new experience
router.post('/', (req, res) => {
  try {
    const {
      type,
      title,
      company,
      description,
      bullets,
      skills,
      start_date,
      end_date,
      is_validated
    } = req.body;

    // Validate required fields
    if (!type || !title || !bullets) {
      return res.status(400).json({ 
        error: 'Type, title, and bullets are required' 
      });
    }

    // Validate type
    if (!['project', 'internship', 'role'].includes(type)) {
      return res.status(400).json({ 
        error: 'Type must be one of: project, internship, role' 
      });
    }

    // Insert experience
    const result = db.prepare(`
      INSERT INTO experiences (
        user_id, type, title, company, description, bullets, skills,
        start_date, end_date, is_validated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id,
      type,
      title,
      company || null,
      description || null,
      JSON.stringify(bullets),
      skills ? JSON.stringify(skills) : null,
      start_date || null,
      end_date || null,
      is_validated ? 1 : 0
    );

    const newExperience = db.prepare('SELECT * FROM experiences WHERE id = ?')
      .get(result.lastInsertRowid);

    // Parse JSON fields
    newExperience.bullets = JSON.parse(newExperience.bullets);
    newExperience.skills = newExperience.skills ? JSON.parse(newExperience.skills) : [];

    res.status(201).json({
      message: 'Experience created successfully',
      experience: newExperience
    });
  } catch (error) {
    console.error('Create experience error:', error);
    res.status(500).json({ error: 'Error creating experience' });
  }
});

// Update an experience
router.put('/:id', (req, res) => {
  try {
    const {
      type,
      title,
      company,
      description,
      bullets,
      skills,
      start_date,
      end_date,
      is_validated
    } = req.body;

    // Check if experience exists and belongs to user
    const existing = db.prepare(`
      SELECT id FROM experiences WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!existing) {
      return res.status(404).json({ error: 'Experience not found' });
    }

    // Validate type if provided
    if (type && !['project', 'internship', 'role'].includes(type)) {
      return res.status(400).json({ 
        error: 'Type must be one of: project, internship, role' 
      });
    }

    // Build update query dynamically
    const updates = [];
    const values = [];

    if (type !== undefined) { updates.push('type = ?'); values.push(type); }
    if (title !== undefined) { updates.push('title = ?'); values.push(title); }
    if (company !== undefined) { updates.push('company = ?'); values.push(company); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (bullets !== undefined) { updates.push('bullets = ?'); values.push(JSON.stringify(bullets)); }
    if (skills !== undefined) { updates.push('skills = ?'); values.push(JSON.stringify(skills)); }
    if (start_date !== undefined) { updates.push('start_date = ?'); values.push(start_date); }
    if (end_date !== undefined) { updates.push('end_date = ?'); values.push(end_date); }
    if (is_validated !== undefined) { updates.push('is_validated = ?'); values.push(is_validated ? 1 : 0); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(req.params.id, req.user.id);

    db.prepare(`
      UPDATE experiences 
      SET ${updates.join(', ')}
      WHERE id = ? AND user_id = ?
    `).run(...values);

    const updated = db.prepare('SELECT * FROM experiences WHERE id = ?')
      .get(req.params.id);

    // Parse JSON fields
    updated.bullets = JSON.parse(updated.bullets);
    updated.skills = updated.skills ? JSON.parse(updated.skills) : [];

    res.json({
      message: 'Experience updated successfully',
      experience: updated
    });
  } catch (error) {
    console.error('Update experience error:', error);
    res.status(500).json({ error: 'Error updating experience' });
  }
});

// Delete an experience
router.delete('/:id', (req, res) => {
  try {
    const result = db.prepare(`
      DELETE FROM experiences 
      WHERE id = ? AND user_id = ?
    `).run(req.params.id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Experience not found' });
    }

    res.json({ message: 'Experience deleted successfully' });
  } catch (error) {
    console.error('Delete experience error:', error);
    res.status(500).json({ error: 'Error deleting experience' });
  }
});

// Get experiences by type
router.get('/type/:type', (req, res) => {
  try {
    const { type } = req.params;

    if (!['project', 'internship', 'role'].includes(type)) {
      return res.status(400).json({ 
        error: 'Type must be one of: project, internship, role' 
      });
    }

    const experiences = db.prepare(`
      SELECT * FROM experiences 
      WHERE user_id = ? AND type = ?
      ORDER BY start_date DESC
    `).all(req.user.id, type);

    // Parse JSON fields
    const parsedExperiences = experiences.map(exp => ({
      ...exp,
      bullets: JSON.parse(exp.bullets),
      skills: exp.skills ? JSON.parse(exp.skills) : []
    }));

    res.json({ experiences: parsedExperiences });
  } catch (error) {
    console.error('Get experiences by type error:', error);
    res.status(500).json({ error: 'Error fetching experiences' });
  }
});

export default router;



