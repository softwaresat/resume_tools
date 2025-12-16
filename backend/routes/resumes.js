import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import db from '../config/db.js';
import { authMiddleware } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `resume-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.docx', '.doc'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .docx and .doc files are allowed'));
    }
  }
});

// All routes require authentication
router.use(authMiddleware);

// Get all resumes for the logged-in user
router.get('/', (req, res) => {
  try {
    const resumes = db.prepare(`
      SELECT * FROM resumes 
      WHERE user_id = ? 
      ORDER BY created_at DESC
    `).all(req.user.id);

    res.json({ resumes });
  } catch (error) {
    console.error('Get resumes error:', error);
    res.status(500).json({ error: 'Error fetching resumes' });
  }
});

// Get a single resume by ID
router.get('/:id', (req, res) => {
  try {
    const resume = db.prepare(`
      SELECT * FROM resumes 
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    res.json({ resume });
  } catch (error) {
    console.error('Get resume error:', error);
    res.status(500).json({ error: 'Error fetching resume' });
  }
});

// Upload a new resume
router.post('/upload', upload.single('resume'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { is_base_template } = req.body;

    // If this is being set as base template, unset any existing base templates
    if (is_base_template === 'true' || is_base_template === true) {
      db.prepare(`
        UPDATE resumes 
        SET is_base_template = 0 
        WHERE user_id = ?
      `).run(req.user.id);
    }

    // Insert resume record
    const result = db.prepare(`
      INSERT INTO resumes (user_id, file_path, original_filename, is_base_template)
      VALUES (?, ?, ?, ?)
    `).run(
      req.user.id,
      req.file.filename,
      req.file.originalname,
      is_base_template === 'true' || is_base_template === true ? 1 : 0
    );

    const newResume = db.prepare('SELECT * FROM resumes WHERE id = ?')
      .get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Resume uploaded successfully',
      resume: newResume
    });
  } catch (error) {
    console.error('Upload resume error:', error);
    // Clean up uploaded file if database insert fails
    if (req.file) {
      const filePath = path.join(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'), req.file.filename);
      fs.unlink(filePath, () => {});
    }
    res.status(500).json({ error: 'Error uploading resume' });
  }
});

// Download a resume
router.get('/:id/download', (req, res) => {
  try {
    const resume = db.prepare(`
      SELECT * FROM resumes 
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    const filePath = path.join(
      process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'),
      resume.file_path
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Resume file not found on server' });
    }

    res.download(filePath, resume.original_filename);
  } catch (error) {
    console.error('Download resume error:', error);
    res.status(500).json({ error: 'Error downloading resume' });
  }
});

// Delete a resume
router.delete('/:id', (req, res) => {
  try {
    const resume = db.prepare(`
      SELECT * FROM resumes 
      WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    // Delete file from filesystem
    const filePath = path.join(
      process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'),
      resume.file_path
    );

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete database record
    db.prepare('DELETE FROM resumes WHERE id = ?').run(req.params.id);

    res.json({ message: 'Resume deleted successfully' });
  } catch (error) {
    console.error('Delete resume error:', error);
    res.status(500).json({ error: 'Error deleting resume' });
  }
});

// Set a resume as base template
router.put('/:id/set-template', (req, res) => {
  try {
    // Check if resume exists and belongs to user
    const resume = db.prepare(`
      SELECT id FROM resumes WHERE id = ? AND user_id = ?
    `).get(req.params.id, req.user.id);

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    // Unset all base templates for this user
    db.prepare(`
      UPDATE resumes 
      SET is_base_template = 0 
      WHERE user_id = ?
    `).run(req.user.id);

    // Set this resume as base template
    db.prepare(`
      UPDATE resumes 
      SET is_base_template = 1 
      WHERE id = ?
    `).run(req.params.id);

    res.json({ message: 'Base template updated successfully' });
  } catch (error) {
    console.error('Set template error:', error);
    res.status(500).json({ error: 'Error updating base template' });
  }
});

// Get base template resume
router.get('/template/base', (req, res) => {
  try {
    const template = db.prepare(`
      SELECT * FROM resumes 
      WHERE user_id = ? AND is_base_template = 1
    `).get(req.user.id);

    if (!template) {
      return res.status(404).json({ error: 'No base template found' });
    }

    res.json({ resume: template });
  } catch (error) {
    console.error('Get base template error:', error);
    res.status(500).json({ error: 'Error fetching base template' });
  }
});

export default router;

