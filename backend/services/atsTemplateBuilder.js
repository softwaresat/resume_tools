import { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, convertInchesToTwip, TabStopType, TabStopPosition } from 'docx';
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
    // Name (Large, Bold, Centered)
    sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: user.full_name || user.name || user.email.split('@')[0],
            bold: true,
            size: 28, // 14pt
            font: 'Latin Modern Roman'
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 }
      })
    );

    // Contact Info (Centered, with bullet separators)
    const contactParts = [];
    if (user.phone) contactParts.push(user.phone);
    if (user.email) contactParts.push(user.email);
    if (user.location) contactParts.push(user.location);
    if (user.linkedin_url) contactParts.push(user.linkedin_url.replace('https://linkedin.com/in/', 'linkedin.com/in/').replace('https://www.linkedin.com/in/', 'linkedin.com/in/'));
    if (user.github_url) contactParts.push(user.github_url.replace('https://github.com/', 'github.com/').replace('https://www.github.com/', 'github.com/'));

    if (contactParts.length > 0) {
      const contactChildren = [];
      contactParts.forEach((part, idx) => {
        if (idx > 0) {
          contactChildren.push(new TextRun({ text: ' • ', size: 20 }));
        }
        contactChildren.push(new TextRun({
          text: part,
          size: 20, // 10pt
          font: 'Latin Modern Roman'
        }));
      });

      sections.push(
        new Paragraph({
          children: contactChildren,
          alignment: AlignmentType.CENTER,
          spacing: { after: 140 }
        })
      );
    }

    // ===== SKILLS SECTION (before experience, like Jake's template) =====
    const skills = user.skills ? (typeof user.skills === 'string' ? JSON.parse(user.skills) : user.skills) : null;
    
    if (skills && (skills.languages || skills.frameworks || skills.certifications || skills.humanLanguages)) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'SKILLS',
              bold: true,
              size: 22,
              font: 'Latin Modern Roman',
              underline: {}
            })
          ],
          spacing: { before: 100, after: 60 }
        })
      );

      // Create a compact format (all on fewer lines)
      if (skills.languages) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Languages: ',
                bold: true,
                size: 18,
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: skills.languages,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 20 }
          })
        );
      }

      if (skills.frameworks) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Frameworks & Technologies: ',
                bold: true,
                size: 18,
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: skills.frameworks,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 20 }
          })
        );
      }

      if (skills.certifications) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Certifications: ',
                bold: true,
                size: 18,
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: skills.certifications,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 20 }
          })
        );
      }

      if (skills.humanLanguages) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Human Languages: ',
                bold: true,
                size: 18,
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: skills.humanLanguages,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 60 }
          })
        );
      }
    }

    // ===== EDUCATION SECTION =====
    if (user.education) {
      const edu = typeof user.education === 'string' ? JSON.parse(user.education) : user.education;
      
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'EDUCATION',
              bold: true,
              size: 22,
              font: 'Latin Modern Roman',
              underline: {}
            })
          ],
          spacing: { before: 100, after: 80 }
        })
      );

      // Degree and University
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: edu.degree || 'Bachelor of Science',
              bold: true,
              size: 20,
              font: 'Latin Modern Roman'
            })
          ],
          spacing: { after: 30 }
        })
      );

      // University name (italics)
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: edu.university || 'University',
              italics: true,
              size: 18,
              font: 'Latin Modern Roman'
            })
          ],
          spacing: { after: 30 }
        })
      );

      // Graduation and GPA on one line
      const eduDetails = [];
      if (edu.graduation) eduDetails.push(`Expected Graduation: ${edu.graduation}`);
      if (edu.gpa) eduDetails.push(`GPA: ${edu.gpa}`);
      
      if (eduDetails.length > 0) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: eduDetails.join(' | '),
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 40 }
          })
        );
      }

      // Relevant Coursework (if provided)
      if (edu.coursework) {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: 'Relevant Coursework: ',
                bold: true,
                size: 18,
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: edu.coursework,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 60 }
          })
        );
      }
    }
    
    // ===== EXPERIENCE SECTION =====
    const roles = selectedExperiences.filter(exp => 
      exp.type === 'role' || exp.type === 'internship'
    );
    
    if (roles.length > 0) {
      // Section Header with underline
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'EXPERIENCE',
              bold: true,
              size: 22, // 11pt
              font: 'Latin Modern Roman',
              underline: {}
            })
          ],
          spacing: { before: 100, after: 80 }
        })
      );

      roles.forEach((role, index) => {
        // Company and Role (Bold)
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: role.company || 'Company',
                bold: true,
                size: 20, // 10pt
                font: 'Latin Modern Roman'
              }),
              new TextRun({
                text: ' — ',
                size: 20
              }),
              new TextRun({
                text: role.title,
                bold: true,
                italics: true,
                size: 20,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { before: index > 0 ? 100 : 0, after: 30 }
          })
        );

        // Location and Dates (Right-aligned)
        const locationDate = [];
        if (role.location) locationDate.push(role.location);
        const dateStr = `${role.start_date || 'Start'} – ${role.end_date || 'Present'}`;
        locationDate.push(dateStr);

        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: locationDate.join(' | '),
                italics: true,
                size: 18,
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { after: 40 }
          })
        );

        // Bullet Points (max 3 for space efficiency)
        const bullets = (role.optimizedBullets || role.bullet_points || []).slice(0, 3);
        bullets.forEach((bullet, bIdx) => {
          sections.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: bullet,
                  size: 18, // 9pt
                  font: 'Latin Modern Roman'
                })
              ],
              bullet: {
                level: 0
              },
              spacing: { after: bIdx === bullets.length - 1 ? 60 : 20 },
              indent: { left: convertInchesToTwip(0.2) }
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
      // Section Header with underline
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'PROJECTS',
              bold: true,
              size: 22, // 11pt
              font: 'Latin Modern Roman',
              underline: {}
            })
          ],
          spacing: { before: 100, after: 80 }
        })
      );

      projects.forEach((project, index) => {
        // Project Title (Bold)
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: project.title,
                bold: true,
                size: 20, // 10pt
                font: 'Latin Modern Roman'
              })
            ],
            spacing: { before: index > 0 ? 100 : 0, after: 30 }
          })
        );

        // Tech Stack and Links
        const metaParts = [];
        if (project.technologies) {
          metaParts.push(
            new TextRun({
              text: project.technologies,
              italics: true,
              size: 18,
              font: 'Latin Modern Roman'
            })
          );
        }

        if (project.github_url || project.live_url) {
          if (metaParts.length > 0) metaParts.push(new TextRun({ text: ' | ', size: 18 }));
          const links = [];
          if (project.github_url) links.push(project.github_url.replace('https://github.com/', 'github.com/').replace('https://www.github.com/', 'github.com/'));
          if (project.live_url) links.push(project.live_url);
          
          metaParts.push(
            new TextRun({
              text: links.join(' | '),
              size: 18,
              font: 'Latin Modern Roman'
            })
          );
        }

        if (metaParts.length > 0) {
          sections.push(
            new Paragraph({
              children: metaParts,
              spacing: { after: 40 }
            })
          );
        }

        // Bullet Points (max 3 for space efficiency)
        const bullets = (project.optimizedBullets || project.bullet_points || []).slice(0, 3);
        bullets.forEach((bullet, bIdx) => {
          sections.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: bullet,
                  size: 18, // 9pt
                  font: 'Latin Modern Roman'
                })
              ],
              bullet: {
                level: 0
              },
              spacing: { after: bIdx === bullets.length - 1 ? 60 : 20 },
              indent: { left: convertInchesToTwip(0.2) }
            })
          );
        });
      });
    }


    // Create the document with tight margins
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(0.4),
              right: convertInchesToTwip(0.5),
              bottom: convertInchesToTwip(0.4),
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
