import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import * as resumeGenerator from '../services/resumeGenerator.js';
import * as resumeOptimizer from '../services/resumeOptimizer.js';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * Generate a customized resume for a job application
 * POST /api/generate/resume
 */
router.post('/resume', async (req, res) => {
  try {
    const { jobTitle, company, jobDescription, selectedExperiences, jobUrl } = req.body;

    // Validate input
    if (!jobTitle || !company || !jobDescription) {
      return res.status(400).json({
        error: 'Job title, company, and job description are required'
      });
    }

    if (!selectedExperiences || selectedExperiences.length === 0) {
      return res.status(400).json({
        error: 'Please select at least one experience'
      });
    }

    // Generate customized resume with user-selected experiences
    const result = await resumeGenerator.generateCustomizedResume(
      req.user.id,
      { jobTitle, company, jobDescription, selectedExperiences, jobUrl }
    );

    res.json({
      message: 'Resume generated successfully',
      ...result
    });
  } catch (error) {
    console.error('Generate resume error:', error);
    res.status(500).json({
      error: error.message || 'Error generating resume'
    });
  }
});

/**
 * Preview optimization for a job without generating resume
 * POST /api/generate/preview
 */
router.post('/preview', async (req, res) => {
  try {
    const { jobTitle, company, jobDescription, options } = req.body;

    // Validate input
    if (!jobTitle || !company || !jobDescription) {
      return res.status(400).json({
        error: 'Job title, company, and job description are required'
      });
    }

    // Get ALL ranked experiences (no auto-selection)
    const result = await resumeOptimizer.getRankedExperiences(
      req.user.id,
      jobTitle,
      company,
      jobDescription
    );

    res.json(result);
  } catch (error) {
    console.error('Preview optimization error:', error);
    res.status(500).json({
      error: error.message || 'Error previewing optimization'
    });
  }
});

/**
 * Get all job applications
 * GET /api/generate/applications
 */
router.get('/applications', async (req, res) => {
  try {
    console.log('📋 Fetching applications for user:', req.user.id);
    const applications = await resumeGenerator.getJobApplications(req.user.id);
    console.log('📋 Found applications:', applications.length);
    res.json({ applications });
  } catch (error) {
    console.error('❌ Get applications error:', error);
    res.status(500).json({ error: 'Error fetching applications', details: error.message });
  }
});

/**
 * Get a specific job application
 * GET /api/generate/applications/:id
 */
router.get('/applications/:id', async (req, res) => {
  try {
    const application = await resumeGenerator.getApplication(
      req.params.id,
      req.user.id
    );

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({ application });
  } catch (error) {
    console.error('Get application error:', error);
    res.status(500).json({ error: 'Error fetching application' });
  }
});

/**
 * Delete a job application
 * DELETE /api/generate/applications/:id
 */
router.delete('/applications/:id', async (req, res) => {
  try {
    const deleted = await resumeGenerator.deleteApplication(
      req.params.id,
      req.user.id
    );

    if (!deleted) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({ message: 'Application deleted successfully' });
  } catch (error) {
    console.error('Delete application error:', error);
    res.status(500).json({ error: 'Error deleting application' });
  }
});

/**
 * Update application status
 * PATCH /api/generate/applications/:id/status
 */
router.patch('/applications/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }
    
    const updated = await resumeGenerator.updateApplicationStatus(
      req.params.id,
      req.user.id,
      status
    );

    if (!updated) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({ message: 'Application status updated successfully', status });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: error.message || 'Error updating status' });
  }
});

/**
 * Regenerate a resume for an existing application
 * POST /api/generate/applications/:id/regenerate
 */
router.post('/applications/:id/regenerate', async (req, res) => {
  try {
    const { selectedExperiences, options } = req.body;
    
    if (!selectedExperiences || selectedExperiences.length === 0) {
      return res.status(400).json({ 
        error: 'selectedExperiences is required for regeneration' 
      });
    }
    
    const result = await resumeGenerator.regenerateResume(
      req.params.id,
      req.user.id,
      selectedExperiences,
      options
    );

    res.json({
      message: 'Resume regenerated successfully',
      ...result
    });
  } catch (error) {
    console.error('Regenerate resume error:', error);
    res.status(500).json({ error: error.message || 'Error regenerating resume' });
  }
});

/**
 * Get AI suggestions for an experience
 * GET /api/generate/experience/:id/suggestions
 */
router.get('/experience/:id/suggestions', async (req, res) => {
  try {
    const suggestions = await resumeOptimizer.getSuggestionsForExperience(
      req.params.id,
      req.user.id
    );

    res.json(suggestions);
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({
      error: error.message || 'Error getting suggestions'
    });
  }
});

/**
 * Auto-generate experience content
 * POST /api/generate/experience/auto
 */
router.post('/experience/auto', async (req, res) => {
  try {
    const { title, type, company, skills, jobContext } = req.body;

    if (!title || !type) {
      return res.status(400).json({
        error: 'Title and type are required'
      });
    }

    const generated = await resumeOptimizer.autoGenerateExperience(
      { title, type, company, skills },
      jobContext
    );

    res.json({
      message: 'Experience generated successfully',
      ...generated
    });
  } catch (error) {
    console.error('Auto-generate experience error:', error);
    res.status(500).json({
      error: error.message || 'Error generating experience'
    });
  }
});

export default router;

