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

Relevant keywords to integrate ONLY where natural: ${keywords.join(', ')}
Job context: ${jobContext}

**CRITICAL RULES:**
1. **Keep it SHORT**: Maximum 2 lines per bullet (aim for 1-1.5 lines)
2. **Preserve authenticity**: If a bullet is already good, make MINIMAL changes
3. **Be context-aware**: Don't add corporate buzzwords (JIRA, Agile, Scrum) to research/academic roles
4. **Only add keywords that fit naturally**: Don't force-fit technologies that don't belong
5. **Focus on impact, not process**: Avoid phrases like "tracked via JIRA" or "in an Agile workflow"

Optimize by:
- Start with strong action verb if missing
- Add 1-2 relevant keywords ONLY where they enhance clarity
- Keep or slightly improve metrics (don't inflate unrealistically)
- Cut unnecessary words and filler

Return ONLY a JSON array: ["bullet 1", "bullet 2", ...]

Example (GOOD):
Before: "Built a web app with React"
After: "Developed React dashboard with real-time analytics, serving 1,000+ daily users"

Example (BAD - too long, fake details):
After: "Architected and developed a scalable full-stack web application using React, Redux, and TypeScript within an Agile framework tracked via JIRA, implementing CI/CD pipelines with Docker and deploying to AWS, resulting in a 40% increase in user engagement"

Keep it CONCISE and REAL.`;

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

    const prompt = `Generate professional resume bullets for this experience:

Title: ${experienceData.title}
Type: ${experienceData.type}
Company: ${experienceData.company || 'N/A'}
Skills: ${experienceData.skills ? experienceData.skills.join(', ') : 'N/A'}
${jobContext ? `Job Context: ${jobContext}` : ''}

Return JSON:
{
  "description": "1 sentence description",
  "bullets": ["bullet 1", "bullet 2", "bullet 3"]
}

**CRITICAL RULES:**
1. **CONCISE**: Each bullet maximum 1.5 lines (aim for 1 line)
2. **CONTEXT-APPROPRIATE**: 
   - Research/Academic: Focus on technical contributions, algorithms, data, publications
   - Corporate/Internship: Focus on systems, user impact, business metrics
   - Project: Focus on features, tech stack, measurable results
3. **NO GENERIC BUZZWORDS**: Don't mention JIRA, Agile, Scrum, Git unless directly relevant
4. **AUTHENTIC METRICS**: Use realistic numbers, don't inflate

Structure: [Action Verb] + [Core Work] + [Tech] + [Impact]

GOOD (Concise & Real):
- "Engineered ML transformer model using PyTorch to segment visual cortex, reducing error by 15% across 500+ MRI scans"
- "Built React dashboard with real-time analytics, increasing user engagement by 25%"
- "Optimized PostgreSQL queries with indexing, improving response time by 70%"

BAD (Too long, fake details):
- "Directed over 20+ ML experiments and ablation studies tracked via JIRA in an Agile workflow, leveraging Git and TensorFlow to analyze core model components"
- "Collaborated with cross-functional teams using Agile methodologies to deliver features"

Generate 3 bullets. Keep them SHORT and AUTHENTIC for the role type.`;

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

