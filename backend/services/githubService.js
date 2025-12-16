import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'dummy-key');

/**
 * Extract GitHub username from GitHub URL
 */
export const extractGitHubUsername = (githubUrl) => {
  if (!githubUrl) return null;
  
  // Handle various GitHub URL formats
  const patterns = [
    /github\.com\/([^\/\?#]+)/i,  // https://github.com/username
    /^@?([a-zA-Z0-9-]+)$/          // Just username or @username
  ];
  
  for (const pattern of patterns) {
    const match = githubUrl.match(pattern);
    if (match) return match[1];
  }
  
  return null;
};

/**
 * Fetch GitHub repositories for a user
 */
export const fetchGitHubRepos = async (username) => {
  try {
    const response = await fetch(
      `https://api.github.com/users/${username}/repos?sort=updated&per_page=100`,
      {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Resume-Tools-App'
        }
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('GitHub user not found');
      }
      throw new Error(`GitHub API error: ${response.status}`);
    }

    const repos = await response.json();
    
    // Format the data - include forks but mark them
    return repos.map(repo => ({
        id: repo.id,
        name: repo.name,
        fullName: repo.full_name,
        description: repo.description,
        htmlUrl: repo.html_url,
        language: repo.language,
        stargazersCount: repo.stargazers_count,
        forksCount: repo.forks_count,
        topics: repo.topics || [],
        createdAt: repo.created_at,
        updatedAt: repo.updated_at,
        pushedAt: repo.pushed_at,
        homepage: repo.homepage,
        size: repo.size,
        defaultBranch: repo.default_branch,
        isFork: repo.fork,
        forkParent: repo.parent ? repo.parent.full_name : null
      }));
  } catch (error) {
    console.error('Error fetching GitHub repos:', error);
    throw error;
  }
};

/**
 * Fetch README content for a repository
 */
export const fetchRepoReadme = async (username, repoName) => {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${username}/${repoName}/readme`,
      {
        headers: {
          'Accept': 'application/vnd.github.v3.raw',
          'User-Agent': 'Resume-Tools-App'
        }
      }
    );

    if (!response.ok) {
      return null; // No README found
    }

    const readme = await response.text();
    return readme;
  } catch (error) {
    console.error('Error fetching README:', error);
    return null;
  }
};

/**
 * Analyze a GitHub repository and generate experience data using AI
 */
export const analyzeGitHubRepo = async (repo, readme = null) => {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const repoInfo = `
Repository: ${repo.name}
Description: ${repo.description || 'No description'}
Language: ${repo.language || 'Not specified'}
Topics/Tags: ${repo.topics.join(', ') || 'None'}
Stars: ${repo.stargazersCount}
${readme ? `\nREADME Content:\n${readme.substring(0, 3000)}` : ''}
`;

    const prompt = `Analyze this GitHub project and generate professional resume content:

${repoInfo}

Generate a JSON response with:
{
  "title": "Professional project title (concise, impressive)",
  "description": "1-2 sentence professional description suitable for a resume",
  "bullets": [
    "Achievement-focused bullet point 1 (use action verbs, mention technologies)",
    "Achievement-focused bullet point 2 (quantify if possible)",
    "Achievement-focused bullet point 3 (highlight impact)"
  ],
  "skills": ["Technology1", "Technology2", "Technology3", ...],
  "suggestedDates": {
    "start": "Month Year or null if unknown",
    "end": "Month Year or Present or null if unknown"
  }
}

Guidelines:
- Make it ATS-friendly and professional
- Focus on technical achievements and impact
- Extract all technologies/tools used
- Suggest dates based on creation/update dates if possible
- Ensure bullet points are quantifiable where possible`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const analysis = JSON.parse(jsonMatch[0]);
      
      return {
        title: analysis.title || repo.name,
        description: analysis.description || repo.description || null,
        bullets: analysis.bullets || [],
        skills: analysis.skills || [repo.language].filter(Boolean),
        suggestedStartDate: analysis.suggestedDates?.start || null,
        suggestedEndDate: analysis.suggestedDates?.end || null,
        repoUrl: repo.htmlUrl
      };
    }

    // Fallback if parsing fails
    return {
      title: repo.name,
      description: repo.description,
      bullets: [],
      skills: [repo.language].filter(Boolean),
      suggestedStartDate: null,
      suggestedEndDate: null,
      repoUrl: repo.htmlUrl
    };
  } catch (error) {
    console.error('Error analyzing repo:', error);
    throw new Error('Failed to analyze repository');
  }
};

export default {
  extractGitHubUsername,
  fetchGitHubRepos,
  fetchRepoReadme,
  analyzeGitHubRepo
};

