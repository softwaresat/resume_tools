import express from 'express';
import db from '../config/db.js';
import { authMiddleware } from '../middleware/auth.js';
import * as githubService from '../services/githubService.js';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * Get user's GitHub repositories
 * GET /api/github/repos
 */
router.get('/repos', async (req, res) => {
  try {
    // Get user's GitHub URL from database
    const user = db.prepare('SELECT github_url FROM users WHERE id = ?').get(req.user.id);
    
    if (!user || !user.github_url) {
      return res.status(400).json({ 
        error: 'No GitHub URL found. Please update your profile with your GitHub URL.' 
      });
    }

    // Extract username from URL
    const username = githubService.extractGitHubUsername(user.github_url);
    
    if (!username) {
      return res.status(400).json({ 
        error: 'Invalid GitHub URL format. Please check your profile.' 
      });
    }

    // Fetch repositories
    const repos = await githubService.fetchGitHubRepos(username);

    res.json({
      username,
      repos,
      count: repos.length
    });
  } catch (error) {
    console.error('Get GitHub repos error:', error);
    res.status(500).json({ 
      error: error.message || 'Error fetching GitHub repositories' 
    });
  }
});

/**
 * Analyze a specific GitHub repository
 * POST /api/github/analyze
 */
router.post('/analyze', async (req, res) => {
  try {
    const { repo } = req.body;

    if (!repo || !repo.name) {
      return res.status(400).json({ error: 'Repository data is required' });
    }

    // Get user's GitHub username
    const user = db.prepare('SELECT github_url FROM users WHERE id = ?').get(req.user.id);
    const username = githubService.extractGitHubUsername(user.github_url);

    // Fetch README if available
    let readme = null;
    try {
      readme = await githubService.fetchRepoReadme(username, repo.name);
    } catch (err) {
      console.log('No README found for', repo.name);
    }

    // Analyze repository with AI
    const analysis = await githubService.analyzeGitHubRepo(repo, readme);

    res.json({
      message: 'Repository analyzed successfully',
      analysis,
      hasReadme: !!readme
    });
  } catch (error) {
    console.error('Analyze repo error:', error);
    res.status(500).json({ 
      error: error.message || 'Error analyzing repository' 
    });
  }
});

/**
 * Bulk analyze multiple repositories
 * POST /api/github/analyze-batch
 */
router.post('/analyze-batch', async (req, res) => {
  try {
    const { repos } = req.body;

    if (!repos || !Array.isArray(repos) || repos.length === 0) {
      return res.status(400).json({ error: 'Repositories array is required' });
    }

    // Get user's GitHub username
    const user = db.prepare('SELECT github_url FROM users WHERE id = ?').get(req.user.id);
    const username = githubService.extractGitHubUsername(user.github_url);

    // Analyze all repos
    const analyses = await Promise.all(
      repos.map(async (repo) => {
        try {
          // Fetch README
          const readme = await githubService.fetchRepoReadme(username, repo.name);
          
          // Analyze with AI
          const analysis = await githubService.analyzeGitHubRepo(repo, readme);
          
          return {
            repoId: repo.id,
            repoName: repo.name,
            success: true,
            ...analysis
          };
        } catch (error) {
          return {
            repoId: repo.id,
            repoName: repo.name,
            success: false,
            error: error.message
          };
        }
      })
    );

    res.json({
      message: `Analyzed ${analyses.length} repositories`,
      analyses,
      successCount: analyses.filter(a => a.success).length,
      failureCount: analyses.filter(a => !a.success).length
    });
  } catch (error) {
    console.error('Batch analyze error:', error);
    res.status(500).json({ 
      error: error.message || 'Error analyzing repositories' 
    });
  }
});

export default router;



