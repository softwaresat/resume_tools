import * as docxHandler from '../utils/docxHandler.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

// Ensure environment variables are loaded
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.error('⚠️  GEMINI_API_KEY not found in resumeParser.js');
} else {
  console.log('✅ GEMINI_API_KEY loaded in resumeParser.js (length:', API_KEY.length, ')');
}

const genAI = new GoogleGenerativeAI(API_KEY || 'dummy-key');

/**
 * Parse a resume and extract structured experiences
 * Uses Gemini Flash for efficient parsing
 */
export const parseResumeExperiences = async (resumePath) => {
  try {
    // Step 1: Extract text from DOCX
    console.log('📄 Extracting text from resume...');
    const resumeText = docxHandler.readDocx(resumePath);

    if (!resumeText || resumeText.trim().length < 100) {
      throw new Error('Resume appears to be empty or too short');
    }

    // Step 2: Use AI to extract structured experiences
    console.log('🤖 Parsing experiences with AI...');
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    const prompt = `Parse this resume and extract all work experiences, projects, and internships.

Resume Text:
${resumeText}

Return a JSON array of experiences with this structure:
[
  {
    "type": "project|internship|role",
    "title": "Position or Project Title",
    "company": "Company or Organization name (or null if project)",
    "description": "Brief 1-2 sentence description",
    "bullets": ["Achievement 1", "Achievement 2", ...],
    "skills": ["Skill1", "Skill2", ...],
    "start_date": "Month Year or null",
    "end_date": "Month Year or Present or null"
  }
]

Guidelines:
- Extract ALL experiences you find (work, internships, projects, volunteering)
- Each bullet should be a complete achievement statement
- Extract technical skills, tools, and technologies used
- If you can't determine a field, use null
- Ensure proper JSON formatting
- Focus on extracting what's actually in the resume, don't make assumptions

Return ONLY the JSON array, no other text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Extract JSON from response
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('Could not extract experiences from resume');
    }

    const experiences = JSON.parse(jsonMatch[0]);

    // Validate and clean experiences
    const validExperiences = experiences
      .filter(exp => exp.title && exp.type && exp.bullets && exp.bullets.length > 0)
      .map(exp => ({
        type: ['project', 'internship', 'role'].includes(exp.type) ? exp.type : 'project',
        title: exp.title,
        company: exp.company || null,
        description: exp.description || null,
        bullets: exp.bullets.filter(b => b && b.trim().length > 0),
        skills: exp.skills || [],
        start_date: exp.start_date || null,
        end_date: exp.end_date || null,
        is_validated: false // Needs user validation
      }));

    console.log(`✅ Extracted ${validExperiences.length} experiences`);
    return validExperiences;

  } catch (error) {
    console.error('Error parsing resume:', error);
    throw new Error('Failed to parse resume: ' + error.message);
  }
};

/**
 * Check if an experience already exists for a user (to avoid duplicates)
 */
export const checkDuplicate = (experience, existingExperiences) => {
  return existingExperiences.some(existing => 
    existing.title.toLowerCase() === experience.title.toLowerCase() &&
    ((!existing.company && !experience.company) || 
     (existing.company?.toLowerCase() === experience.company?.toLowerCase()))
  );
};

export default {
  parseResumeExperiences,
  checkDuplicate
};

