import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PizZip from 'pizzip';
import db from '../config/db.js';
import * as docxHandler from '../utils/docxHandler.js';
import * as resumeOptimizer from './resumeOptimizer.js';
import * as atsTemplateBuilder from './atsTemplateBuilder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate a customized resume for a specific job application
 */
export const generateCustomizedResume = async (userId, jobData) => {
  try {
    const { jobTitle, company, jobDescription, selectedExperiences, useATSTemplate = true, fontDensity = 'auto', jobUrl = null } = jobData;

    // Step 1: Get full experience data for selected IDs and optimize bullets
    console.log('📝 Optimizing selected experiences...');
    console.log('🔍 Received selectedExperiences:', JSON.stringify(selectedExperiences, null, 2));
    const db = (await import('../config/db.js')).default;
    
    const selectedIds = selectedExperiences.map(s => s.id);
    console.log('🔍 Selected IDs:', selectedIds);
    const placeholders = selectedIds.map(() => '?').join(',');
    
    const experiences = db.prepare(`
      SELECT * FROM experiences 
      WHERE id IN (${placeholders}) AND user_id = ?
    `).all(...selectedIds, userId);

    // Parse and order according to user selection
    const orderedExperiences = selectedExperiences.map(selection => {
      const exp = experiences.find(e => e.id === selection.id);
      if (!exp) return null;
      return {
        ...exp,
        bullets: JSON.parse(exp.bullets),
        skills: exp.skills ? JSON.parse(exp.skills) : []
      };
    }).filter(exp => exp !== null);

    // Analyze job for keywords only (no ranking/selection)
    console.log('🔍 Analyzing job description for keywords...');
    const aiService = (await import('./aiService.js')).default;
    const jobAnalysis = await aiService.analyzeJobDescription(
      jobTitle,
      company,
      jobDescription
    ).catch(() => ({ keywords: [] }));

    // Optimize bullet points for ALL experiences in ONE API call (batched)
    console.log('✨ Optimizing bullet points for your selected experiences (batched)...');
    const optimizedBulletsArray = await aiService.optimizeBulletPointsBatched(
      orderedExperiences,
      jobAnalysis.keywords || [],
      `${jobTitle} at ${company}`
    );
    
    // Map optimized bullets back to experiences
    const optimizedExperiences = orderedExperiences.map((exp, idx) => ({
      ...exp,
      optimizedBullets: optimizedBulletsArray[idx] || exp.bullets
    }));

    // Step 2: Merge planted keywords into skills for cohesion
    console.log('🔧 Merging planted keywords into skills section...');
    const plantedKeywords = jobAnalysis.keywords || [];
    const enhancedSkills = await mergeKeywordsIntoSkills(userId, plantedKeywords);
    
    // Step 3: Generate using ATS template
    const optimizationData = {
      selectedExperiences: optimizedExperiences,
      optimizationSummary: {
        keySkillsMatched: jobAnalysis.keySkills || [],
        topKeywords: jobAnalysis.keywords || []
      },
      enhancedSkills // Pass enhanced skills
    };

    if (useATSTemplate) {
      console.log('📄 Using clean ATS template');
      return await generateWithATSTemplate(userId, jobTitle, company, jobDescription, optimizationData, fontDensity, jobUrl);
    } else {
      console.log('📝 Using placeholder-based modification (legacy)');
      return await generateWithPlaceholders(userId, jobTitle, company, jobDescription, optimizationData, jobUrl);
    }
  } catch (error) {
    console.error('Error generating customized resume:', error);
    throw error;
  }
};

/**
 * Generate resume using clean ATS template (RECOMMENDED)
 */
async function generateWithATSTemplate(userId, jobTitle, company, jobDescription, optimization, fontDensity = 'auto', jobUrl = null) {
  try {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Generate unique filename
    const timestamp = Date.now();
    const sanitizedCompany = company.replace(/[^a-z0-9]/gi, '_');
    const sanitizedTitle = jobTitle.replace(/[^a-z0-9]/gi, '_');
    const customFilename = `resume_${sanitizedCompany}_${sanitizedTitle}_${timestamp}.docx`;
    const customPath = path.join(uploadsDir, customFilename);

    // Build ATS-optimized resume from scratch
    console.log(`🏗️  Building ATS-optimized resume (density: ${fontDensity})...`);
    await atsTemplateBuilder.generateATSResumeFile(
      userId,
      optimization.selectedExperiences,
      { jobTitle, company, jobDescription, enhancedSkills: optimization.enhancedSkills },
      customPath,
      fontDensity
    );

    // Save to database
    const resumeResult = db.prepare(`
      INSERT INTO resumes (user_id, file_path, original_filename, is_base_template)
      VALUES (?, ?, ?, 0)
    `).run(userId, customFilename, `Resume_${company}_${jobTitle}.docx`);

    const jobAppResult = db.prepare(`
      INSERT INTO job_applications (user_id, job_title, company, job_description, generated_resume_id, job_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, jobTitle, company, jobDescription, resumeResult.lastInsertRowid, jobUrl);

    console.log('✅ ATS resume generated successfully!');

    return {
      success: true,
      resumeId: resumeResult.lastInsertRowid,
      applicationId: jobAppResult.lastInsertRowid,
      filename: customFilename,
      method: 'ats_template',
      placeholdersApplied: true, // Always true for ATS template
      replacementsCount: optimization.selectedExperiences.length,
      optimization: {
        experiencesUsed: optimization.selectedExperiences.length,
        keySkillsMatched: optimization.optimizationSummary.keySkillsMatched,
        topKeywords: optimization.optimizationSummary.topKeywords
      }
    };
  } catch (error) {
    console.error('Error generating with ATS template:', error);
    throw error;
  }
}

/**
 * Generate resume using placeholder modification (LEGACY)
 */
async function generateWithPlaceholders(userId, jobTitle, company, jobDescription, optimization, jobUrl = null) {
  try {
    // Get user's base resume template
    const baseResume = db.prepare(`
      SELECT * FROM resumes 
      WHERE user_id = ? AND is_base_template = 1
    `).get(userId);

    if (!baseResume) {
      throw new Error('No base resume template found. Please upload a base template first.');
    }

    const uploadsDir = path.join(process.cwd(), 'uploads');
    const basePath = path.join(uploadsDir, baseResume.file_path);

    // Step 3: Create a copy of the base resume
    const timestamp = Date.now();
    const sanitizedCompany = company.replace(/[^a-z0-9]/gi, '_');
    const sanitizedTitle = jobTitle.replace(/[^a-z0-9]/gi, '_');
    const customFilename = `resume_${sanitizedCompany}_${sanitizedTitle}_${timestamp}.docx`;
    const customPath = path.join(uploadsDir, customFilename);

    fs.copyFileSync(basePath, customPath);
    console.log('📄 Created resume copy:', customFilename);

    // Step 4: Build replacement text
    const replacements = buildReplacements(optimization, { jobTitle, company, jobDescription });

    // Step 5: Apply modifications to the DOCX
    const modificationResult = await applyResumeModifications(customPath, optimization, replacements);
    
    if (!modificationResult.success) {
      console.warn('⚠️  No placeholders found in resume template. Resume was cloned but not modified.');
      console.warn('💡 To enable automatic modifications, add placeholders like {{EXPERIENCES}} to your template.');
    }

    // Step 6: Save to database
    const resumeResult = db.prepare(`
      INSERT INTO resumes (user_id, file_path, original_filename, is_base_template)
      VALUES (?, ?, ?, 0)
    `).run(userId, customFilename, `Resume_${company}_${jobTitle}.docx`);

    const jobAppResult = db.prepare(`
      INSERT INTO job_applications (user_id, job_title, company, job_description, generated_resume_id, job_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, jobTitle, company, jobDescription, resumeResult.lastInsertRowid, jobUrl);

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
export const getJobApplications = async (userId) => {
  try {
    const applications = db.prepare(`
      SELECT 
        ja.*,
        r.file_path,
        r.original_filename
      FROM job_applications ja
      LEFT JOIN resumes r ON ja.generated_resume_id = r.id
      WHERE ja.user_id = ? AND ja.deleted_at IS NULL
      ORDER BY ja.created_at DESC
    `).all(userId);

    return applications;
  } catch (error) {
    console.error('Error fetching job applications:', error);
    throw error;
  }
};

/**
 * Get a specific job application
 */
export const getJobApplication = async (userId, applicationId) => {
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

    if (!application) {
      throw new Error('Job application not found');
    }

    return application;
  } catch (error) {
    console.error('Error fetching job application:', error);
    throw error;
  }
};

/**
 * Delete a job application and its associated resume
 */
export const deleteApplication = async (applicationId, userId) => {
  try {
    // Soft delete - just mark as deleted instead of removing from database
    const result = db.prepare(`
      UPDATE job_applications 
      SET deleted_at = CURRENT_TIMESTAMP 
      WHERE id = ? AND user_id = ? AND deleted_at IS NULL
    `).run(applicationId, userId);

    if (result.changes === 0) {
      return false;
    }

    console.log('✅ Application marked as deleted');
    return true;
  } catch (error) {
    console.error('Error deleting application:', error);
    throw error;
  }
};

/**
 * Regenerate a resume for an existing application
 */
export const regenerateResume = async (applicationId, userId, selectedExperiences, options = {}) => {
  try {
    // Get the existing application
    const application = await getJobApplication(userId, applicationId);
    
    if (!application) {
      throw new Error('Application not found');
    }

    if (!selectedExperiences || selectedExperiences.length === 0) {
      throw new Error('selectedExperiences is required for regeneration');
    }

    // Generate a new resume with the same job details
    const result = await generateCustomizedResume(userId, {
      jobTitle: application.job_title,
      company: application.company,
      jobDescription: application.job_description,
      jobUrl: application.job_url,
      selectedExperiences,
      ...options,
      useATSTemplate: true
    });

    // Update the old application's resume_id to point to the new resume
    db.prepare(`
      UPDATE job_applications 
      SET generated_resume_id = ? 
      WHERE id = ?
    `).run(result.resumeId, applicationId);

    console.log('✅ Resume regenerated successfully');
    return result;
  } catch (error) {
    console.error('Error regenerating resume:', error);
    throw error;
  }
};

/**
 * Merge planted keywords from job description into user's skills
 * Makes resume cohesive by adding keywords used in bullets to skills section
 */
async function mergeKeywordsIntoSkills(userId, keywords) {
  try {
    // Get user's current skills
    const user = db.prepare('SELECT skills FROM users WHERE id = ?').get(userId);
    let currentSkills = {};
    
    if (user && user.skills) {
      try {
        currentSkills = typeof user.skills === 'string' ? JSON.parse(user.skills) : user.skills;
      } catch (e) {
        currentSkills = {};
      }
    }
    
    // Initialize skill categories - convert strings to arrays if needed
    const parseSkillArray = (skill) => {
      if (Array.isArray(skill)) return skill;
      if (typeof skill === 'string') {
        // Handle comma-separated strings
        return skill.split(',').map(s => s.trim()).filter(s => s.length > 0);
      }
      return [];
    };
    
    currentSkills.languages = parseSkillArray(currentSkills.languages);
    currentSkills.frameworks = parseSkillArray(currentSkills.frameworks);
    currentSkills.developerTools = parseSkillArray(currentSkills.developerTools);
    currentSkills.libraries = parseSkillArray(currentSkills.libraries);
    currentSkills.humanLanguages = parseSkillArray(currentSkills.humanLanguages);
    
    console.log('🔧 Current skills before merging:', {
      languages: currentSkills.languages.length,
      frameworks: currentSkills.frameworks.length,
      developerTools: currentSkills.developerTools.length,
      libraries: currentSkills.libraries.length,
      humanLanguages: currentSkills.humanLanguages?.length || 0
    });
    
    // Categorize keywords into skill types
    const programmingLanguages = ['Python', 'Java', 'JavaScript', 'TypeScript', 'C', 'C++', 'C#', 'Ruby', 'Go', 'Rust', 'Swift', 'Kotlin', 'PHP', 'SQL', 'R', 'MATLAB', 'Scala', 'Perl', 'Shell', 'Bash', 'Dart', 'Objective-C'];
    const frameworks = ['React', 'Angular', 'Vue', 'Node.js', 'Express', 'Django', 'Flask', 'FastAPI', 'Spring', 'Rails', 'Laravel', 'ASP.NET', 'PyTorch', 'TensorFlow', 'Keras', 'Scikit-learn', 'Next.js', 'Gatsby', 'Svelte'];
    const tools = ['Docker', 'Kubernetes', 'Git', 'Jenkins', 'AWS', 'Azure', 'GCP', 'Terraform', 'Ansible', 'Linux', 'Unix', 'VS Code', 'IntelliJ', 'Eclipse', 'Jira', 'Confluence', 'Postman', 'Figma', 'CI/CD', 'Testing', 'QA', 'Selenium', 'Jest', 'Mocha', 'Pytest', 'JUnit'];
    const libraries = ['React Native', 'Redux', 'NumPy', 'Pandas', 'Matplotlib', 'D3.js', 'Three.js', 'jQuery', 'Bootstrap', 'Tailwind', 'Material-UI'];
    
    // Helper function for exact matching (case-insensitive)
    const exactMatch = (keyword, list) => {
      const keywordLower = keyword.toLowerCase().trim();
      return list.some(item => item.toLowerCase().trim() === keywordLower);
    };
    
    // Merge keywords into appropriate categories
    keywords.forEach(keyword => {
      const keywordLower = keyword.toLowerCase();
      
      // Check if already exists (case-insensitive)
      const existsInLanguages = currentSkills.languages.some(s => s.toLowerCase() === keywordLower);
      const existsInFrameworks = currentSkills.frameworks.some(s => s.toLowerCase() === keywordLower);
      const existsInTools = currentSkills.developerTools.some(s => s.toLowerCase() === keywordLower);
      const existsInLibraries = currentSkills.libraries.some(s => s.toLowerCase() === keywordLower);
      
      if (existsInLanguages || existsInFrameworks || existsInTools || existsInLibraries) {
        return; // Already exists, skip
      }
      
      // Categorize using exact matching first
      if (exactMatch(keyword, programmingLanguages)) {
        currentSkills.languages.push(keyword);
        console.log(`  ✅ Added "${keyword}" to Languages`);
      } else if (exactMatch(keyword, frameworks)) {
        currentSkills.frameworks.push(keyword);
        console.log(`  ✅ Added "${keyword}" to Frameworks`);
      } else if (exactMatch(keyword, libraries)) {
        currentSkills.libraries.push(keyword);
        console.log(`  ✅ Added "${keyword}" to Libraries`);
      } else if (exactMatch(keyword, tools)) {
        currentSkills.developerTools.push(keyword);
        console.log(`  ✅ Added "${keyword}" to Developer Tools`);
      } else {
        // Fallback: categorize by keyword patterns for testing/QA terms
        const testingKeywords = ['testing', 'test', 'qa', 'quality assurance', 'selenium', 'jest', 'mocha', 'junit', 'pytest'];
        if (testingKeywords.some(test => keywordLower.includes(test))) {
          currentSkills.developerTools.push(keyword);
          console.log(`  ✅ Added "${keyword}" to Developer Tools (testing-related)`);
        } else {
          // Skip truly unrecognized keywords
          console.log(`  ⏭️  Skipped "${keyword}" (not categorized)`);
        }
      }
    });
    
    // Limit each category to prevent overload (keep most relevant/recent)
    const MAX_PER_CATEGORY = 12;
    
    // Prioritize newly added keywords by putting them first, then limit
    const limitSkills = (skills, maxCount) => {
      if (skills.length <= maxCount) return skills;
      // Keep first maxCount items (newly added keywords are at the end, so reverse logic)
      return skills.slice(0, maxCount);
    };
    
    const finalSkills = {
      languages: limitSkills(currentSkills.languages, MAX_PER_CATEGORY),
      frameworks: limitSkills(currentSkills.frameworks, MAX_PER_CATEGORY),
      developerTools: limitSkills(currentSkills.developerTools, MAX_PER_CATEGORY),
      libraries: limitSkills(currentSkills.libraries, MAX_PER_CATEGORY),
      humanLanguages: currentSkills.humanLanguages
    };
    
    console.log('✅ Final skills after merging and limiting:', {
      languages: finalSkills.languages.length,
      frameworks: finalSkills.frameworks.length,
      developerTools: finalSkills.developerTools.length,
      libraries: finalSkills.libraries.length
    });
    
    return finalSkills;
  } catch (error) {
    console.error('Error merging keywords into skills:', error);
    // Return empty skills on error
    return {
      languages: [],
      frameworks: [],
      developerTools: [],
      libraries: []
    };
  }
}

/**
 * Update application status
 */
export const updateApplicationStatus = async (applicationId, userId, status) => {
  try {
    const validStatuses = ['in_progress', 'rejected', 'offer_received'];
    
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    const result = db.prepare(`
      UPDATE job_applications 
      SET status = ? 
      WHERE id = ? AND user_id = ? AND deleted_at IS NULL
    `).run(status, applicationId, userId);

    if (result.changes === 0) {
      return false;
    }

    console.log(`✅ Application status updated to: ${status}`);
    return true;
  } catch (error) {
    console.error('Error updating application status:', error);
    throw error;
  }
};

export default {
  generateCustomizedResume,
  getJobApplications,
  getJobApplication,
  deleteApplication,
  updateApplicationStatus,
  regenerateResume
};
