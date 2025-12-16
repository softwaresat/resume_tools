import { Document, Packer, Paragraph, TextRun, AlignmentType, convertInchesToTwip } from 'docx';
import fs from 'fs';
import path from 'path';
import db from '../config/db.js';

/**
 * Jake's Resume Style - ATS-Optimized DOCX Template Builder
 * Clean, professional, one-page focused design
 */

/**
 * Build a Jake's Resume style document
 */
export const buildATSResume = async (userId, selectedExperiences, jobData) => {
  try {
    // Get user profile
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    
    if (!user) {
      throw new Error('User not found');
    }

    console.log('📄 Building Jake-style ATS resume...');

    const sections = [];

    // ===== HEADER SECTION =====
    // Name (Large, Bold, Left-aligned)
    sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: user.full_name || user.name || user.email.split('@')[0],
            bold: true,
            size: 28, // 14pt
            font: 'Calibri'
          })
        ],
        spacing: { after: 50 }
      })
    );

    // Contact Info (Single line, compact)
    const contactParts = [];
    if (user.phone) contactParts.push(user.phone);
    if (user.email) contactParts.push(user.email);
    if (user.location) contactParts.push(user.location);
    if (user.linkedin_url) contactParts.push(user.linkedin_url.replace('https://linkedin.com/in/', 'linkedin.com/in/'));
    if (user.github_url) contactParts.push(user.github_url.replace('https://github.com/', 'github.com/'));

    if (contactParts.length > 0) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: contactParts.join(' | '),
              size: 18, // 9pt
              font: 'Calibri'
            })
          ],
          spacing: { after: 150 }
        })
      );
    }

    // ===== EDUCATION SECTION (if available) =====
    // Note: We don't have education in the schema yet, so skip for now
    
    // ===== EXPERIENCE SECTION =====
    const roles = selectedExperiences.filter(exp => 
      exp.type === 'role' || exp.type === 'internship'
    );
    
    if (roles.length > 0) {
      // Section Header
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'EXPERIENCE',
              bold: true,
              size: 22, // 11pt
              font: 'Calibri'
            })
          ],
          spacing: { before: 100, after: 100 },
          border: {
            bottom: {
              color: '000000',
              space: 1,
              value: 'single',
              size: 6
            }
          }
        })
      );

      roles.forEach((role, index) => {
        // Company/Role line (Company - Role | Dates)
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${role.company || 'Company'} - `,
                bold: true,
                size: 20, // 10pt
                font: 'Calibri'
              }),
              new TextRun({
                text: role.title,
                bold: true,
                italics: true,
                size: 20,
                font: 'Calibri'
              }),
              new TextRun({
                text: ` | ${role.start_date || 'Start'} - ${role.end_date || 'Present'}`,
                size: 20,
                font: 'Calibri'
              })
            ],
            spacing: { before: index > 0 ? 120 : 0, after: 60 }
          })
        );

        // Bullet Points (tight spacing)
        const bullets = role.optimizedBullets || role.bullet_points || [];
        bullets.forEach(bullet => {
          sections.push(
            new Paragraph({
              text: bullet,
              bullet: {
                level: 0
              },
              spacing: { after: 40 },
              indent: { left: convertInchesToTwip(0.25) }
            })
          );
        });
      });
    }

    // ===== PROJECTS SECTION =====
    const projects = selectedExperiences.filter(exp => 
      exp.type === 'project'
    );
    
    if (projects.length > 0) {
      // Section Header
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'PROJECTS',
              bold: true,
              size: 22, // 11pt
              font: 'Calibri'
            })
          ],
          spacing: { before: 150, after: 100 },
          border: {
            bottom: {
              color: '000000',
              space: 1,
              value: 'single',
              size: 6
            }
          }
        })
      );

      projects.forEach((project, index) => {
        // Project Title - Tech Stack | Links
        const titleParts = [
          new TextRun({
            text: project.title,
            bold: true,
            size: 20,
            font: 'Calibri'
          })
        ];

        if (project.technologies) {
          titleParts.push(
            new TextRun({
              text: ` | ${project.technologies}`,
              italics: true,
              size: 18,
              font: 'Calibri'
            })
          );
        }

        if (project.github_url || project.live_url) {
          const links = [];
          if (project.github_url) links.push(project.github_url.replace('https://github.com/', 'github.com/'));
          if (project.live_url) links.push('Live Demo');
          titleParts.push(
            new TextRun({
              text: ` | ${links.join(' | ')}`,
              size: 18,
              font: 'Calibri'
            })
          );
        }

        sections.push(
          new Paragraph({
            children: titleParts,
            spacing: { before: index > 0 ? 120 : 0, after: 60 }
          })
        );

        // Bullet Points
        const bullets = project.optimizedBullets || project.bullet_points || [];
        bullets.forEach(bullet => {
          sections.push(
            new Paragraph({
              text: bullet,
              bullet: {
                level: 0
              },
              spacing: { after: 40 },
              indent: { left: convertInchesToTwip(0.25) }
            })
          );
        });
      });
    }

    // ===== TECHNICAL SKILLS SECTION =====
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
          children: [
            new TextRun({
              text: 'TECHNICAL SKILLS',
              bold: true,
              size: 22,
              font: 'Calibri'
            })
          ],
          spacing: { before: 150, after: 100 },
          border: {
            bottom: {
              color: '000000',
              space: 1,
              value: 'single',
              size: 6
            }
          }
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: 'Languages & Technologies: ',
              bold: true,
              size: 20,
              font: 'Calibri'
            }),
            new TextRun({
              text: Array.from(allTechnologies).join(', '),
              size: 20,
              font: 'Calibri'
            })
          ],
          spacing: { after: 100 }
        })
      );
    }

    // Create the document with tight margins
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(0.5),
              right: convertInchesToTwip(0.5),
              bottom: convertInchesToTwip(0.5),
              left: convertInchesToTwip(0.5)
            }
          }
        },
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
    
    console.log('✅ Jake-style ATS resume generated:', outputPath);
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
