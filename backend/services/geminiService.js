import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

// Ensure environment variables are loaded
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.warn('⚠️  GEMINI_API_KEY not set. AI features will not work.');
}

const genAI = new GoogleGenerativeAI(API_KEY || 'dummy-key');

// Model configurations
// Using actually available Gemini models (verified Dec 2025)
const MODELS = {
  PRO: 'gemini-2.5-pro',           // For complex decisions: ranking experiences, editing/optimizing text
  FLASH: 'gemini-2.5-flash',       // For medium tasks: validation, content generation
  LITE: 'gemini-2.5-flash-lite'    // For simple tasks: extraction, basic analysis
};

/**
 * Analyze a job description to extract key requirements and insights
 * Uses Gemini 2.5 Flash Lite - simple extraction task
 */
export const analyzeJobDescription = async (jobTitle, company, jobDescription) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODELS.LITE });

    const prompt = `Analyze this job posting and extract ONLY technical skills and relevant technologies for resume optimization:

Job Title: ${jobTitle}
Company: ${company}
Job Description:
${jobDescription}

Provide a JSON response:
{
  "keySkills": ["specific technical skills required"],
  "requiredQualifications": ["educational/experience requirements"],
  "preferredQualifications": ["nice-to-have qualifications"],
  "keywords": ["ONLY technical keywords - technologies, frameworks, tools, languages"],
  "companyCulture": "brief company culture if mentioned",
  "roleType": "technical/management/hybrid",
  "seniority": "entry/mid/senior",
  "priorities": ["top 3 most important technical areas"]
}

CRITICAL FOR KEYWORDS:
- ONLY include: Programming languages, frameworks, tools, platforms, methodologies
- INCLUDE: Python, React, AWS, Docker, SQL, Machine Learning, Agile, Git, etc.
- EXCLUDE: Generic terms like "Internship", "Summer 2026", "Team Player", job titles, time periods
- EXCLUDE: Soft skills like "communication", "leadership" (unless technical leadership)
- Focus on ATS-scannable technical terms that would appear in a technical resume

Examples:
Good keywords: ["Python", "AWS", "React", "PostgreSQL", "Docker", "CI/CD", "REST APIs"]
Bad keywords: ["Software Engineering Intern", "Summer 2026", "Fast-paced environment"]`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback if JSON parsing fails
    return {
      keySkills: [],
      requiredQualifications: [],
      preferredQualifications: [],
      keywords: [],
      companyCulture: '',
      roleType: 'technical',
      seniority: 'mid',
      priorities: [],
      rawAnalysis: text
    };
  } catch (error) {
    console.error('Error analyzing job description:', error);
    throw new Error('Failed to analyze job description');
  }
};

/**
 * Rank user experiences based on relevance to a job
 * Uses Gemini 3 Pro - complex decision making and strategic selection
 */
export const rankExperiences = async (experiences, jobAnalysis, jobDescription) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODELS.PRO });

    const experiencesText = experiences.map((exp, idx) => `
Experience ${idx + 1}:
Title: ${exp.title}
Type: ${exp.type}
Company: ${exp.company || 'N/A'}
Description: ${exp.description || ''}
Skills: ${exp.skills ? exp.skills.join(', ') : 'N/A'}
Bullets:
${exp.bullets.join('\n')}
---
    `).join('\n');

    const prompt = `You are an expert resume consultant. Rank these experiences for a ${jobAnalysis.jobTitle} position.

Key Skills Required: ${jobAnalysis.keySkills.join(', ')}
Key Technologies: ${jobAnalysis.keywords.slice(0, 15).join(', ')}

${experiencesText}

RANKING CRITERIA (in order of importance):
1. **Technology/Skill Match** (40%): Direct overlap with required skills and technologies
2. **Project Scope & Impact** (30%): Complexity, scale, real-world usage, team size, measurable outcomes  
3. **Recency** (15%): More recent experiences weighted higher
4. **Relevance to Role** (15%): How well it demonstrates capabilities for this specific position

QUALITY INDICATORS (boost score):
- Production/deployed applications with real users
- Team collaboration and Git workflows
- Technical depth (architecture, optimization, scale)
- Quantifiable metrics (users, performance improvements, etc.)
- Modern tech stack and best practices

RED FLAGS (reduce score):
- Overly simple/tutorial-level projects (e.g., basic game clones, parody projects)
- Vague or generic descriptions
- Outdated or irrelevant technologies
- No clear impact or learning outcomes

Score from 0-100:
- 90-100: Perfect match, substantial project, clear impact
- 70-89: Good match, solid project quality
- 50-69: Moderate relevance or simpler projects
- 30-49: Weak relevance or very basic projects
- 0-29: Not relevant or too rudimentary

Return ONLY a JSON array:
[
  {
    "experienceIndex": 0,
    "relevanceScore": 95,
    "reasoning": "brief explanation",
    "suggestedOrder": 1
  }
]

Sort by suggestedOrder (most relevant first).`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from response
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback: return original order
    return experiences.map((_, idx) => ({
      experienceIndex: idx,
      relevanceScore: 50,
      reasoning: 'Unable to analyze',
      suggestedOrder: idx + 1
    }));
  } catch (error) {
    console.error('Error ranking experiences:', error);
    throw new Error('Failed to rank experiences');
  }
};

/**
 * Optimize bullet points by adding relevant keywords naturally
 * Uses Gemini 3 Pro - careful text editing requires sophisticated understanding
 */
export const optimizeBulletPoints = async (bullets, keywords, jobContext) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODELS.PRO });

    const prompt = `Given these resume bullet points:
${bullets.map((b, i) => `${i + 1}. ${b}`).join('\n')}

And these important keywords that should be naturally integrated:
${keywords.join(', ')}

Job context: ${jobContext}

Optimize each bullet point by:
1. Ensuring it starts with a strong action verb (if it doesn't, add one)
2. Subtly incorporating relevant keywords where they fit naturally
3. Adding or emphasizing quantifiable metrics (numbers, percentages, scale) if missing
4. Keeping the core meaning and achievements intact
5. Maintaining professional tone and ATS compatibility

Return a JSON array of optimized bullet points:
["optimized bullet 1", "optimized bullet 2", ...]

REQUIREMENTS:
- Each bullet MUST start with an action verb
- Each bullet SHOULD have numbers/metrics (add reasonable estimates if missing)
- Keywords should be integrated naturally
- Make strategic improvements while preserving authenticity

Example transformation:
Before: "Worked on a web application using React"
After: "Developed responsive web application using React and Redux, serving 500+ daily users with 95% satisfaction rate"`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from response
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const optimized = JSON.parse(jsonMatch[0]);
      return optimized.length === bullets.length ? optimized : bullets;
    }

    // Fallback: return original bullets
    return bullets;
  } catch (error) {
    console.error('Error optimizing bullet points:', error);
    // Return original bullets on error
    return bullets;
  }
};

/**
 * Generate optimized experience descriptions based on job requirements
 * Uses Gemini 2.5 Flash for balanced quality and speed
 */
export const generateExperienceDescription = async (experienceData, jobContext = null) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODELS.FLASH });

    const prompt = `Generate a professional resume experience description based on this information:

Title: ${experienceData.title}
Type: ${experienceData.type}
Company: ${experienceData.company || 'N/A'}
Skills: ${experienceData.skills ? experienceData.skills.join(', ') : 'N/A'}
${jobContext ? `Job Context: ${jobContext}` : ''}

Return JSON:
{
  "description": "1-2 sentence professional description",
  "bullets": ["bullet 1", "bullet 2", "bullet 3", "bullet 4"]
}

CRITICAL REQUIREMENTS FOR BULLET POINTS:
1. MUST start with strong action verbs: Developed, Engineered, Implemented, Built, Designed, Optimized, Led, Created, etc.
2. MUST include quantifiable metrics: numbers, percentages, timeframes, scales
3. Structure: [Action Verb] + [What] + [Technologies] + [Measurable Impact]

GOOD Examples:
- "Developed REST API using Node.js and Express handling 50,000+ requests/day with 99.5% uptime"
- "Implemented automated CI/CD pipeline reducing deployment time from 2 hours to 15 minutes"
- "Built React dashboard displaying real-time analytics for 1,000+ daily users across 5 countries"
- "Optimized database queries with PostgreSQL indexing, improving response time by 75%"

BAD Examples (NEVER do this):
- "Responsible for developing features" (vague, no metrics)
- "Worked with the team" (no action verb, no specifics)
- "Used React and Node.js" (passive, no impact)

Generate 3-4 bullet points with realistic metrics based on the role type and skills.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback
    return {
      description: '',
      bullets: []
    };
  } catch (error) {
    console.error('Error generating experience description:', error);
    throw new Error('Failed to generate experience description');
  }
};

/**
 * Validate and improve existing experience descriptions
 * Uses Gemini 2.5 Flash
 */
export const validateExperience = async (experience) => {
  try {
    const model = genAI.getGenerativeModel({ model: MODELS.FLASH });

    const prompt = `Review and improve this resume experience:

Title: ${experience.title}
Type: ${experience.type}
Description: ${experience.description || 'N/A'}
Bullets:
${experience.bullets.join('\n')}

Provide feedback and suggestions in JSON format:
{
  "isValid": true/false,
  "score": 0-100,
  "suggestions": ["suggestion 1", "suggestion 2", ...],
  "improvedBullets": ["improved bullet 1", ...],
  "strengths": ["strength 1", ...],
  "weaknesses": ["weakness 1", ...]
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Try to parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback
    return {
      isValid: true,
      score: 70,
      suggestions: [],
      improvedBullets: experience.bullets,
      strengths: [],
      weaknesses: []
    };
  } catch (error) {
    console.error('Error validating experience:', error);
    throw new Error('Failed to validate experience');
  }
};

export default {
  analyzeJobDescription,
  rankExperiences,
  optimizeBulletPoints,
  generateExperienceDescription,
  validateExperience,
};

