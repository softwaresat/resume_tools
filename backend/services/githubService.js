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
    "Achievement bullet point 1",
    "Achievement bullet point 2", 
    "Achievement bullet point 3"
  ],
  "skills": ["Technology1", "Technology2", "Technology3", ...],
  "suggestedDates": {
    "start": "Month Year or null if unknown",
    "end": "Month Year or Present or null if unknown"
  }
}

CRITICAL GUIDELINES FOR BULLET POINTS:
1. MUST start with a strong action verb (Built, Developed, Implemented, Engineered, Designed, Created, Optimized, etc.)
2. MUST include quantifiable metrics/impact (numbers, percentages, timeframes)
3. Follow this structure: [Action Verb] + [What you did] + [Technologies used] + [Measurable impact/result]

Examples of GOOD bullet points:
- "Developed a full-stack web application using React and Node.js, handling 10,000+ daily active users with 99.9% uptime"
- "Implemented automated testing pipeline with Jest and GitHub Actions, reducing bug reports by 60% and deployment time by 40%"
- "Engineered RESTful API with Python/Flask serving 1M+ requests per day, achieving sub-200ms response times"
- "Built machine learning model with TensorFlow achieving 95% accuracy on dataset of 50,000+ samples"

Examples of BAD bullet points (avoid these):
- "A web application for managing tasks" (no action verb, no metrics)
- "Uses React and Node.js" (passive, no action, no impact)
- "Project to help people learn programming" (vague, no specifics)

OTHER GUIDELINES:
- Make it ATS-friendly and professional
- Extract all technologies/tools used
- Infer reasonable metrics from repo size, stars, language, or features
- If exact metrics unknown, use reasonable estimates (e.g., "supporting 100+ users", "processing 1000+ records")
- Suggest dates based on creation/update dates if possible`;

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

