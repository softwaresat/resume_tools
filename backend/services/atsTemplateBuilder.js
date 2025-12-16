import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, UnderlineType } from 'docx';
import fs from 'fs';
import path from 'path';
import db from '../config/db.js';

/**
 * ATS-Optimized Resume Template Builder
 * Generates clean, professional resumes from scratch using user data
 */

/**
 * Build a complete ATS-optimized resume document
 */
export const buildATSResume = async (userId, selectedExperiences, jobData) => {
  try {
    // Get user profile
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    
    if (!user) {
      throw new Error('User not found');
    }

    console.log('📄 Building ATS-optimized resume from scratch...');

    // Create document sections
    const sections = [];

    // Header Section (Name & Contact)
    sections.push(
      new Paragraph({
        text: user.full_name || user.name || user.email.split('@')[0],
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 }
      })
    );

    // Contact Information
    const contactInfo = [];
    if (user.email) contactInfo.push(user.email);
    if (user.phone) contactInfo.push(user.phone);
    if (user.location) contactInfo.push(user.location);
    if (user.linkedin_url) contactInfo.push(user.linkedin_url);
    if (user.github_url) contactInfo.push(user.github_url);

    if (contactInfo.length > 0) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: contactInfo.join(' | '),
              size: 20, // 10pt
            })
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 }
        })
      );
    }

    // Objective/Summary (optional, tailored to job)
    if (jobData) {
      sections.push(
        new Paragraph({
          text: 'OBJECTIVE',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 }
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: `Seeking ${jobData.jobTitle} position at ${jobData.company} to leverage my technical expertise and contribute to innovative projects.`,
              size: 22 // 11pt
            })
          ],
          spacing: { after: 200 }
        })
      );
    }

    // Experience Section
    const roles = selectedExperiences.filter(exp => 
      exp.type === 'role' || exp.type === 'internship'
    );
    const projects = selectedExperiences.filter(exp => 
      exp.type === 'project'
    );

    // Professional Experience / Internships
    if (roles.length > 0) {
      sections.push(
        new Paragraph({
          text: 'PROFESSIONAL EXPERIENCE',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 }
        })
      );

      roles.forEach((role, index) => {
        // Job Title & Company
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: role.title,
                bold: true,
                size: 24 // 12pt
              }),
              new TextRun({
                text: role.company ? ` - ${role.company}` : '',
                size: 24
              })
            ],
            spacing: { before: index > 0 ? 150 : 0, after: 50 }
          })
        );

        // Date Range
        const startDate = role.start_date || '';
        const endDate = role.end_date || 'Present';
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${startDate} - ${endDate}`,
                italics: true,
                size: 20
              })
            ],
            spacing: { after: 100 }
          })
        );

        // Bullet Points (optimized)
        const bullets = role.optimizedBullets || role.bullet_points || [];
        bullets.forEach(bullet => {
          sections.push(
            new Paragraph({
              text: bullet,
              bullet: {
                level: 0
              },
              spacing: { after: 50 }
            })
          );
        });
      });
    }

    // Projects Section
    if (projects.length > 0) {
      sections.push(
        new Paragraph({
          text: 'PROJECTS',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 }
        })
      );

      projects.forEach((project, index) => {
        // Project Title
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: project.title,
                bold: true,
                size: 24 // 12pt
              }),
              ...(project.technologies ? [
                new TextRun({
                  text: ` | ${project.technologies}`,
                  italics: true,
                  size: 20
                })
              ] : [])
            ],
            spacing: { before: index > 0 ? 150 : 0, after: 50 }
          })
        );

        // GitHub/Link
        if (project.github_url || project.live_url) {
          const links = [];
          if (project.github_url) links.push(`GitHub: ${project.github_url}`);
          if (project.live_url) links.push(`Demo: ${project.live_url}`);
          
          sections.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: links.join(' | '),
                  size: 18,
                  italics: true
                })
              ],
              spacing: { after: 100 }
            })
          );
        }

        // Date Range
        if (project.start_date || project.end_date) {
          const startDate = project.start_date || '';
          const endDate = project.end_date || 'Present';
          sections.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${startDate} - ${endDate}`,
                  italics: true,
                  size: 20
                })
              ],
              spacing: { after: 100 }
            })
          );
        }

        // Bullet Points (optimized)
        const bullets = project.optimizedBullets || project.bullet_points || [];
        bullets.forEach(bullet => {
          sections.push(
            new Paragraph({
              text: bullet,
              bullet: {
                level: 0
              },
              spacing: { after: 50 }
            })
          );
        });
      });
    }

    // Skills Section (if available from user profile or experiences)
    const allTechnologies = new Set();
    selectedExperiences.forEach(exp => {
      if (exp.technologies) {
        exp.technologies.split(',').forEach(tech => {
          allTechnologies.add(tech.trim());
        });
      }
    });

    if (allTechnologies.size > 0) {
      sections.push(
        new Paragraph({
          text: 'TECHNICAL SKILLS',
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 100 }
        }),
        new Paragraph({
          text: Array.from(allTechnologies).join(' • '),
          spacing: { after: 200 }
        })
      );
    }

    // Create the document
    const doc = new Document({
      sections: [{
        properties: {},
        children: sections
      }]
    });

    return doc;
  } catch (error) {
    console.error('Error building ATS resume:', error);
    throw error;
  }
};

/**
 * Generate and save ATS-optimized resume to file
 */
export const generateATSResumeFile = async (userId, selectedExperiences, jobData, outputPath) => {
  try {
    const doc = await buildATSResume(userId, selectedExperiences, jobData);
    
    // Generate buffer and write to file
    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(outputPath, buffer);
    
    console.log('✅ ATS-optimized resume generated:', outputPath);
    return true;
  } catch (error) {
    console.error('Error generating ATS resume file:', error);
    throw error;
  }
};

export default {
  buildATSResume,
  generateATSResumeFile
};

