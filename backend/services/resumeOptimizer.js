import db from '../config/db.js';
import * as geminiService from './geminiService.js';

/**
 * Main function to optimize a resume for a specific job
 * Orchestrates the AI services to analyze, rank, and optimize
 */
export const optimizeResumeForJob = async (userId, jobTitle, company, jobDescription, options = {}) => {
  // Default options
  const {
    minRoles = 2,
    minProjects = 3,
    maxTotal = 5
  } = options;
  try {
    // Step 1: Analyze the job description (Gemini 3 Pro)
    console.log('📊 Analyzing job description...');
    const jobAnalysis = await geminiService.analyzeJobDescription(
      jobTitle,
      company,
      jobDescription
    );

    // Step 2: Get user's experiences
    const experiences = db.prepare(`
      SELECT * FROM experiences 
      WHERE user_id = ? AND is_validated = 1
      ORDER BY start_date DESC
    `).all(userId);

    if (experiences.length === 0) {
      throw new Error('No validated experiences found. Please add and validate experiences first.');
    }

    // Parse JSON fields
    const parsedExperiences = experiences.map(exp => ({
      ...exp,
      bullets: JSON.parse(exp.bullets),
      skills: exp.skills ? JSON.parse(exp.skills) : []
    }));

    // Step 3: Rank experiences by relevance (Gemini 2.5 Flash)
    console.log('🎯 Ranking experiences by relevance...');
    const rankedExperiences = await geminiService.rankExperiences(
      parsedExperiences,
      jobAnalysis,
      jobDescription
    );

    // Step 4: Smart selection - configurable mix (default: 2 roles + 3 projects)
    console.log(`📊 Selection criteria: min ${minRoles} roles, min ${minProjects} projects, max ${maxTotal} total`);
    
    const rankedByScore = rankedExperiences.sort((a, b) => b.relevanceScore - a.relevanceScore);
    
    // Separate by type with safety checks
    const roles = rankedByScore.filter(r => {
      const exp = parsedExperiences[r.experienceIndex];
      return exp && (exp.type === 'role' || exp.type === 'internship');
    });
    const projects = rankedByScore.filter(r => {
      const exp = parsedExperiences[r.experienceIndex];
      return exp && exp.type === 'project';
    });

    // Select experiences based on configured minimums
    const selectedRoles = roles.slice(0, Math.max(minRoles, Math.floor(maxTotal * 0.4)));
    const selectedProjects = projects.slice(0, Math.max(minProjects, Math.floor(maxTotal * 0.6)));
    
    // If we have fewer than maxTotal, fill up from remaining experiences
    const selectedIds = new Set([
      ...selectedRoles.map(r => r.experienceIndex),
      ...selectedProjects.map(r => r.experienceIndex)
    ]);
    
    const remaining = rankedByScore.filter(r => !selectedIds.has(r.experienceIndex));
    const neededCount = Math.max(0, maxTotal - (selectedRoles.length + selectedProjects.length));
    const additional = remaining.slice(0, neededCount);
    
    console.log(`✅ Selected: ${selectedRoles.length} roles, ${selectedProjects.length} projects, ${additional.length} additional`);

    const selectedRankings = [
      ...selectedRoles,
      ...selectedProjects,
      ...additional
    ].sort((a, b) => b.relevanceScore - a.relevanceScore); // Re-sort by relevance

    const topExperiences = selectedRankings
      .map(ranking => {
        const exp = parsedExperiences[ranking.experienceIndex];
        if (!exp) return null;
        return {
          ...exp,
          relevanceScore: ranking.relevanceScore,
          reasoning: ranking.reasoning,
          suggestedOrder: ranking.suggestedOrder
        };
      })
      .filter(exp => exp !== null);

    // Step 5: Optimize bullet points for each selected experience (Gemini 2.5 Lite)
    console.log('✨ Optimizing bullet points...');
    const optimizedExperiences = await Promise.all(
      topExperiences.map(async (exp) => {
        const optimizedBullets = await geminiService.optimizeBulletPoints(
          exp.bullets,
          jobAnalysis.keywords,
          `${jobTitle} at ${company}`
        );

        return {
          ...exp,
          originalBullets: exp.bullets,
          optimizedBullets
        };
      })
    );

    // Step 6: Sort by suggested order
    const finalExperiences = optimizedExperiences
      .sort((a, b) => a.suggestedOrder - b.suggestedOrder);

    // Step 7: Compile optimization result
    const result = {
      jobAnalysis,
      selectedExperiences: finalExperiences,
      totalExperiencesAvailable: experiences.length,
      totalExperiencesSelected: finalExperiences.length,
      optimizationSummary: {
        keySkillsMatched: jobAnalysis.keySkills.slice(0, 5),
        topKeywords: jobAnalysis.keywords.slice(0, 10),
        recommendedOrder: finalExperiences.map(e => e.title),
        selectionBreakdown: {
          roles: finalExperiences.filter(e => e.type === 'role' || e.type === 'internship').length,
          projects: finalExperiences.filter(e => e.type === 'project').length
        }
      }
    };

    return result;
  } catch (error) {
    console.error('Error optimizing resume:', error);
    throw error;
  }
};

/**
 * Generate suggestions for improving an experience entry
 */
export const getSuggestionsForExperience = async (experienceId, userId) => {
  try {
    // Get the experience
    const experience = db.prepare(`
      SELECT * FROM experiences 
      WHERE id = ? AND user_id = ?
    `).get(experienceId, userId);

    if (!experience) {
      throw new Error('Experience not found');
    }

    // Parse JSON fields
    experience.bullets = JSON.parse(experience.bullets);
    experience.skills = experience.skills ? JSON.parse(experience.skills) : [];

    // Get AI validation and suggestions
    const validation = await geminiService.validateExperience(experience);

    return {
      experience,
      validation
    };
  } catch (error) {
    console.error('Error getting suggestions:', error);
    throw error;
  }
};

/**
 * Auto-generate experience content using AI
 */
export const autoGenerateExperience = async (experienceData, jobContext = null) => {
  try {
    const generated = await geminiService.generateExperienceDescription(
      experienceData,
      jobContext
    );

    return generated;
  } catch (error) {
    console.error('Error auto-generating experience:', error);
    throw error;
  }
};

/**
 * Calculate match score between user profile and job
 */
export const calculateJobMatchScore = (experiences, jobAnalysis) => {
  try {
    const userSkills = new Set();
    experiences.forEach(exp => {
      if (exp.skills) {
        exp.skills.forEach(skill => userSkills.add(skill.toLowerCase()));
      }
    });

    const jobSkills = new Set(
      [...jobAnalysis.keySkills, ...jobAnalysis.keywords]
        .map(s => s.toLowerCase())
    );

    // Calculate overlap
    const matchingSkills = [...userSkills].filter(skill => 
      [...jobSkills].some(jobSkill => 
        skill.includes(jobSkill) || jobSkill.includes(skill)
      )
    );

    const matchScore = Math.round((matchingSkills.length / jobSkills.size) * 100);

    return {
      score: Math.min(matchScore, 100),
      matchingSkills: matchingSkills.slice(0, 10),
      totalUserSkills: userSkills.size,
      totalJobSkills: jobSkills.size,
      missingSkills: [...jobSkills].filter(skill =>
        ![...userSkills].some(userSkill =>
          userSkill.includes(skill) || skill.includes(userSkill)
        )
      ).slice(0, 5)
    };
  } catch (error) {
    console.error('Error calculating match score:', error);
    return {
      score: 0,
      matchingSkills: [],
      totalUserSkills: 0,
      totalJobSkills: 0,
      missingSkills: []
    };
  }
};

/**
 * Get all ranked experiences WITHOUT auto-selection
 * Returns full ranked list for user to manually select
 */
export const getRankedExperiences = async (userId, jobTitle, company, jobDescription) => {
  try {
    // Step 1: Analyze job description
    console.log('🔍 Analyzing job description...');
    const jobAnalysis = await geminiService.analyzeJobDescription(jobDescription, jobTitle);

    // Step 2: Get user's experiences
    const experiences = db.prepare(`
      SELECT * FROM experiences WHERE user_id = ? ORDER BY created_at DESC
    `).all(userId);

    if (experiences.length === 0) {
      throw new Error('No experiences found. Please add experiences first.');
    }

    // Parse JSON fields
    const parsedExperiences = experiences.map(exp => ({
      ...exp,
      bullets: JSON.parse(exp.bullets),
      skills: exp.skills ? JSON.parse(exp.skills) : []
    }));

    // Step 3: Rank experiences by relevance
    console.log('🎯 Ranking all experiences by relevance...');
    const rankedExperiences = await geminiService.rankExperiences(
      parsedExperiences,
      jobAnalysis,
      jobDescription
    );

    // Step 4: Map rankings to full experience data
    const allRankedExperiences = rankedExperiences.map(ranking => {
      const exp = parsedExperiences[ranking.experienceIndex];
      return {
        ...exp,
        relevanceScore: ranking.relevanceScore,
        reasoning: ranking.reasoning,
        suggestedOrder: ranking.suggestedOrder
      };
    }).sort((a, b) => b.relevanceScore - a.relevanceScore);

    console.log(`✅ Ranked ${allRankedExperiences.length} experiences`);

    return {
      jobAnalysis,
      allRankedExperiences,
      totalExperiences: experiences.length
    };
  } catch (error) {
    console.error('Error ranking experiences:', error);
    throw error;
  }
};

export default {
  optimizeResumeForJob,
  getRankedExperiences,
  getSuggestionsForExperience,
  autoGenerateExperience,
  calculateJobMatchScore,
};

