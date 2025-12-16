import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PizZip from 'pizzip';
import db from '../config/db.js';
import * as docxHandler from '../utils/docxHandler.js';
import * as resumeOptimizer from './resumeOptimizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate a customized resume for a specific job application
 */
export const generateCustomizedResume = async (userId, jobData) => {
  try {
    const { jobTitle, company, jobDescription, options } = jobData;

    // Step 1: Get optimization recommendations
    console.log('🎯 Optimizing resume for job...');
    const optimization = await resumeOptimizer.optimizeResumeForJob(
      userId,
      jobTitle,
      company,
      jobDescription,
      options
    );

    // Step 2: Get user's base resume template
    const baseResume = db.prepare(`
      SELECT * FROM resumes 
      WHERE user_id = ? AND is_base_template = 1
    `).get(userId);

    if (!baseResume) {
      throw new Error('No base resume template found. Please upload a base template first.');
    }

    const uploadsDir = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');
    const baseResumePath = path.join(uploadsDir, baseResume.file_path);

    if (!fs.existsSync(baseResumePath)) {
      throw new Error('Base resume file not found on server');
    }

    // Step 3: Create customized filename
    const timestamp = Date.now();
    const sanitizedCompany = company.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const sanitizedTitle = jobTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const customFilename = `resume_${sanitizedCompany}_${sanitizedTitle}_${timestamp}.docx`;
    const customPath = path.join(uploadsDir, customFilename);

    // Step 4: Clone the base resume
    docxHandler.cloneDocx(baseResumePath, customPath);

    // Step 5: Build replacement map for DOCX
    const replacements = buildReplacements(optimization, jobData);

    // Step 6: Apply modifications to the DOCX
    const modificationResult = await applyResumeModifications(customPath, optimization, replacements);
    
    if (!modificationResult.success) {
      console.warn('⚠️  No placeholders found in resume template. Resume was cloned but not modified.');
      console.warn('💡 To enable automatic modifications, add placeholders like {{EXPERIENCES}} to your template.');
    }

    // Step 7: Save to database
    const resumeResult = db.prepare(`
      INSERT INTO resumes (user_id, file_path, original_filename, is_base_template)
      VALUES (?, ?, ?, 0)
    `).run(userId, customFilename, `Resume_${company}_${jobTitle}.docx`);

    const jobAppResult = db.prepare(`
      INSERT INTO job_applications (user_id, job_title, company, job_description, generated_resume_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, jobTitle, company, jobDescription, resumeResult.lastInsertRowid);

    return {
      success: true,
      resumeId: resumeResult.lastInsertRowid,
      applicationId: jobAppResult.lastInsertRowid,
      filename: customFilename,
      method: 'placeholder',
      placeholdersApplied: modificationResult.success,
      replacementsCount: modificationResult.count || 0,
      optimization: {
        experiencesUsed: optimization.selectedExperiences.length,
        keySkillsMatched: optimization.optimizationSummary.keySkillsMatched,
        topKeywords: optimization.optimizationSummary.topKeywords
      }
    };
  } catch (error) {
    console.error('Error generating with placeholders:', error);
    throw error;
  }
}

/**
 * Build text replacements for DOCX modification
 */
function buildReplacements(optimization, jobData) {
  const replacements = {};

  // Add job-specific keywords to replace generic terms
  const keywords = optimization.jobAnalysis.keywords.slice(0, 10);
  
  // Build experience sections
  const experiencesText = optimization.selectedExperiences
    .map(exp => {
      const bullets = exp.optimizedBullets.map(b => `• ${b}`).join('\n');
      return `${exp.title}${exp.company ? ` - ${exp.company}` : ''}
${exp.start_date || ''} - ${exp.end_date || 'Present'}
${bullets}`;
    })
    .join('\n\n');

  replacements['{{EXPERIENCES}}'] = experiencesText;
  replacements['{{JOB_TITLE}}'] = jobData.jobTitle;
  replacements['{{COMPANY}}'] = jobData.company;

  return replacements;
}

/**
 * Apply modifications to the DOCX file
 * This function manipulates the XML content to update experiences
 */
async function applyResumeModifications(docxPath, optimization, replacements) {
  try {
    // Read the DOCX
    const content = fs.readFileSync(docxPath, 'binary');
    const zip = new PizZip(content);

    // Get document.xml
    let documentXml = zip.file('word/document.xml').asText();
    const originalXml = documentXml;

    // Apply simple text replacements
    let replacementsCount = 0;
    Object.entries(replacements).forEach(([search, replace]) => {
      const before = documentXml;
      documentXml = documentXml.split(search).join(replace);
      if (before !== documentXml) {
        replacementsCount++;
        console.log(`✅ Replaced placeholder: ${search}`);
      }
    });

    // Check if any modifications were made
    if (documentXml === originalXml || replacementsCount === 0) {
      console.warn('⚠️  No placeholders found in resume. Template was cloned without modifications.');
      console.warn('💡 Add {{EXPERIENCES}} to your resume template where you want experiences inserted.');
      return { success: false, count: 0 };
    }

    // Update the zip with modified content
    zip.file('word/document.xml', documentXml);

    // Generate and save
    const buf = zip.generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    fs.writeFileSync(docxPath, buf);

    console.log(`✅ Applied ${replacementsCount} modifications to resume`);
    return { success: true, count: replacementsCount };
  } catch (error) {
    console.error('Error applying resume modifications:', error);
    return { success: false, count: 0 };
  }
}

/**
 * Get all job applications for a user
 */
export const getUserApplications = (userId) => {
  try {
    const applications = db.prepare(`
      SELECT 
        ja.*,
        r.file_path,
        r.original_filename
      FROM job_applications ja
      LEFT JOIN resumes r ON ja.generated_resume_id = r.id
      WHERE ja.user_id = ?
      ORDER BY ja.created_at DESC
    `).all(userId);

    return applications;
  } catch (error) {
    console.error('Error getting applications:', error);
    throw error;
  }
};

/**
 * Get a specific job application
 */
export const getApplication = (applicationId, userId) => {
  try {
    const application = db.prepare(`
      SELECT 
        ja.*,
        r.file_path,
        r.original_filename
      FROM job_applications ja
      LEFT JOIN resumes r ON ja.generated_resume_id = r.id
      WHERE ja.id = ? AND ja.user_id = ?
    `).get(applicationId, userId);

    return application;
  } catch (error) {
    console.error('Error getting application:', error);
    throw error;
  }
};

/**
 * Delete a job application
 */
export const deleteApplication = (applicationId, userId) => {
  try {
    const result = db.prepare(`
      DELETE FROM job_applications
      WHERE id = ? AND user_id = ?
    `).run(applicationId, userId);

    return result.changes > 0;
  } catch (error) {
    console.error('Error deleting application:', error);
    throw error;
  }
};

export default {
  generateCustomizedResume,
  getUserApplications,
  getApplication,
  deleteApplication,
};

