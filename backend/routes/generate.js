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
    const { jobTitle, company, jobDescription, selectedExperiences } = req.body;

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
      { jobTitle, company, jobDescription, selectedExperiences }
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

    // Get optimization preview with optional settings
    const optimization = await resumeOptimizer.optimizeResumeForJob(
      req.user.id,
      jobTitle,
      company,
      jobDescription,
      options
    );

    // Calculate match score
    const matchScore = resumeOptimizer.calculateJobMatchScore(
      optimization.selectedExperiences,
      optimization.jobAnalysis
    );

    res.json({
      jobAnalysis: optimization.jobAnalysis,
      selectedExperiences: optimization.selectedExperiences.map(exp => ({
        id: exp.id,
        title: exp.title,
        company: exp.company,
        type: exp.type,
        relevanceScore: exp.relevanceScore,
        reasoning: exp.reasoning,
        originalBullets: exp.originalBullets,
        optimizedBullets: exp.optimizedBullets,
        suggestedOrder: exp.suggestedOrder
      })),
      summary: optimization.optimizationSummary,
      matchScore
    });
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
    const applications = await resumeGenerator.getJobApplications(req.user.id);
    res.json({ applications });
  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({ error: 'Error fetching applications' });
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
 * Regenerate a resume for an existing application
 * POST /api/generate/applications/:id/regenerate
 */
router.post('/applications/:id/regenerate', async (req, res) => {
  try {
    const { options } = req.body;
    
    const result = await resumeGenerator.regenerateResume(
      req.params.id,
      req.user.id,
      options
    );

    res.json({
      message: 'Resume regenerated successfully',
      ...result
    });
  } catch (error) {
    console.error('Regenerate resume error:', error);
    res.status(500).json({ error: 'Error regenerating resume' });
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

