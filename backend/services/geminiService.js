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

    const prompt = `Analyze this job posting and provide structured insights for resume customization:

Job Title: ${jobTitle}
Company: ${company}
Job Description:
${jobDescription}

Provide a JSON response with the following structure:
{
  "keySkills": ["skill1", "skill2", ...],
  "requiredQualifications": ["qualification1", "qualification2", ...],
  "preferredQualifications": ["preferred1", "preferred2", ...],
  "keywords": ["keyword1", "keyword2", ...],
  "companyCulture": "brief description of company culture if mentioned",
  "roleType": "technical/management/hybrid",
  "seniority": "entry/mid/senior",
  "priorities": ["priority1", "priority2", "priority3"]
}

Focus on extracting information that would help optimize a resume for ATS systems and human reviewers.`;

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

    const prompt = `Given this job analysis:
${JSON.stringify(jobAnalysis, null, 2)}

And these user experiences:
${experiencesText}

Rank the experiences by relevance to the job (1 being most relevant). Consider:
1. Skills match
2. Experience type relevance
3. Achievement impact
4. Keyword alignment

Return a JSON array with this structure:
[
  {
    "experienceIndex": 0,
    "relevanceScore": 95,
    "reasoning": "brief explanation",
    "suggestedOrder": 1
  },
  ...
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
1. Subtly incorporating relevant keywords where they fit naturally
2. Keeping the core meaning and achievements intact
3. Maintaining professional tone
4. Ensuring ATS compatibility
5. NOT making drastic changes - only minor keyword additions/adjustments

Return a JSON array of optimized bullet points:
["optimized bullet 1", "optimized bullet 2", ...]

IMPORTANT: Make minimal changes - the goal is subtle keyword optimization, not rewriting.`;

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

Generate:
1. A brief description (1-2 sentences)
2. 3-5 achievement-focused bullet points using action verbs

Return JSON:
{
  "description": "brief description",
  "bullets": ["bullet 1", "bullet 2", ...]
}

Make it ATS-friendly and achievement-focused.`;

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

