import { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, convertInchesToTwip, TabStopType, HeadingLevel } from 'docx';
import fs from 'fs';
import path from 'path';
import db from '../config/db.js';

// Right tab stop position for dates (page width minus margins)
// 8.5" page - 0.5" left - 0.5" right = 7.5" in twips
const RIGHT_TAB_POSITION = convertInchesToTwip(7.5);

/**
 * Jake's Resume Style - EXACT LaTeX Replication
 * Matches Jake Gutierrez's LaTeX template spacing, fonts, and formatting
 * https://github.com/jakegut/resume
 */

// Base font sizes (in half-points for docx)
const BASE_FONT_SIZES = {
  HUGE: 34,      // Name (17pt)
  LARGE: 24,     // Section titles (12pt)
  NORMAL: 22,    // 11pt body text
  SMALL: 20      // 10pt for dates, subtitles
};

// Base spacing (in twentieths of a point - "twips")
const BASE_SPACING = {
  SECTION_BEFORE: 80,   // -4pt in LaTeX ≈ 80 twips before
  SECTION_AFTER: 100,   // -5pt after rule
  SUBHEADING_BEFORE: 40, // -2pt
  SUBHEADING_AFTER: 140, // -7pt
  ITEM_AFTER: 40,       // -2pt
  LIST_END: 100,        // -5pt
  HEADER_AFTER: 20      // 1pt after name
};

// Current font sizes and spacing (will be set dynamically)
let FONT_SIZES = { ...BASE_FONT_SIZES };
let SPACING = { ...BASE_SPACING };

/**
 * Format phone number cleanly
 * Examples: 
 *   "1234567890" -> "123-456-7890"
 *   "(123) 456-7890" -> "123-456-7890"
 *   "+1 123 456 7890" -> "123-456-7890"
 */
function formatPhoneNumber(phone) {
  if (!phone) return '';
  
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  
  // If 11 digits and starts with 1, remove country code
  const cleaned = digits.length === 11 && digits[0] === '1' 
    ? digits.substring(1) 
    : digits;
  
  // Format as XXX-XXX-XXXX
  if (cleaned.length === 10) {
    return `${cleaned.substring(0, 3)}-${cleaned.substring(3, 6)}-${cleaned.substring(6)}`;
  }
  
  // Return as-is if not 10 digits (international or other format)
  return phone;
}

/**
 * Scale font sizes and spacing based on density setting
 * @param {string} density - 'compact' (-1pt), 'normal' (0), 'spacious' (+1pt), or 'auto'
 * @param {number} experienceCount - Number of experiences (for auto-scaling)
 */
function setScaledSizes(density = 'normal', experienceCount = 5) {
  let scaleFactor = 0; // in half-points
  
  if (density === 'auto') {
    // Auto-scale based on content amount
    if (experienceCount >= 7) {
      scaleFactor = -4; // Very compact (-2pt)
    } else if (experienceCount >= 6) {
      scaleFactor = -2; // Compact (-1pt)
    } else {
      scaleFactor = 0; // Normal
    }
  } else if (density === 'compact') {
    scaleFactor = -2; // -1pt
  } else if (density === 'very-compact') {
    scaleFactor = -4; // -2pt
  } else if (density === 'spacious') {
    scaleFactor = 2; // +1pt
  }
  
  FONT_SIZES = {
    HUGE: Math.max(28, BASE_FONT_SIZES.HUGE + scaleFactor * 2), // Scale name more
    LARGE: Math.max(20, BASE_FONT_SIZES.LARGE + scaleFactor),
    NORMAL: Math.max(18, BASE_FONT_SIZES.NORMAL + scaleFactor),
    SMALL: Math.max(16, BASE_FONT_SIZES.SMALL + scaleFactor)
  };
  
  const spacingScale = 1 + (scaleFactor / 20); // Proportional spacing reduction
  SPACING = {
    SECTION_BEFORE: Math.max(40, Math.round(BASE_SPACING.SECTION_BEFORE * spacingScale)),
    SECTION_AFTER: Math.max(60, Math.round(BASE_SPACING.SECTION_AFTER * spacingScale)),
    SUBHEADING_BEFORE: Math.max(20, Math.round(BASE_SPACING.SUBHEADING_BEFORE * spacingScale)),
    SUBHEADING_AFTER: Math.max(80, Math.round(BASE_SPACING.SUBHEADING_AFTER * spacingScale)),
    ITEM_AFTER: Math.max(20, Math.round(BASE_SPACING.ITEM_AFTER * spacingScale)),
    LIST_END: Math.max(60, Math.round(BASE_SPACING.LIST_END * spacingScale)),
    HEADER_AFTER: Math.max(10, Math.round(BASE_SPACING.HEADER_AFTER * spacingScale))
  };
  
  return { FONT_SIZES, SPACING };
}

/**
 * Build a Jake's Resume style document
 * @param {number} userId - User ID
 * @param {Array} selectedExperiences - Selected experiences
 * @param {Object} jobData - Job data
 * @param {string} density - Font density: 'auto', 'compact', 'normal', 'spacious'
 */
export const buildATSResume = async (userId, selectedExperiences, jobData, density = 'auto') => {
  try {
    // Get user profile
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    
    if (!user) {
      throw new Error('User not found');
    }

    // Set scaled font sizes and spacing based on content amount
    const experienceCount = selectedExperiences.length;
    setScaledSizes(density, experienceCount);
    
    console.log(`📄 Building Jake-style ATS resume (density: ${density}, ${experienceCount} items)...`);
    console.log(`📏 Font sizes: Name=${FONT_SIZES.HUGE/2}pt, Body=${FONT_SIZES.NORMAL/2}pt, Small=${FONT_SIZES.SMALL/2}pt`);

    const sections = [];

    // ===== HEADER (CENTERED) =====
    // Name - Huge, Bold, Small Caps effect
    sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: (user.full_name || user.name || user.email.split('@')[0]).toUpperCase(),
            bold: true,
            size: FONT_SIZES.HUGE,
            font: 'Calibri' // Closest to LaTeX Computer Modern
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: SPACING.HEADER_AFTER }
      })
    );

    // Contact Info - Single line with pipes
    const contactParts = [];
    if (user.phone) contactParts.push(formatPhoneNumber(user.phone));
    if (user.email) contactParts.push(user.email);
    if (user.linkedin_url) {
      const linkedinDisplay = user.linkedin_url
        .replace('https://linkedin.com/in/', '')
        .replace('https://www.linkedin.com/in/', '')
        .replace('linkedin.com/in/', '');
      contactParts.push(`linkedin.com/in/${linkedinDisplay}`);
    }
    if (user.github_url) {
      const githubDisplay = user.github_url
        .replace('https://github.com/', '')
        .replace('https://www.github.com/', '')
        .replace('github.com/', '');
      contactParts.push(`github.com/${githubDisplay}`);
    }

    if (contactParts.length > 0) {
      const contactChildren = [];
      contactParts.forEach((part, idx) => {
        if (idx > 0) {
          contactChildren.push(new TextRun({ text: ' | ', size: FONT_SIZES.SMALL }));
        }
        contactChildren.push(new TextRun({
          text: part,
          size: FONT_SIZES.SMALL,
          font: 'Calibri'
        }));
      });

      sections.push(
        new Paragraph({
          children: contactChildren,
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 } // Space before first section
        })
      );
    }

    // ===== EDUCATION SECTION =====
    if (user.education) {
      sections.push(createSectionTitle('Education'));
      
      console.log('🎓 Education data (raw):', user.education);
      
      try {
        const educationData = typeof user.education === 'string' 
          ? JSON.parse(user.education) 
          : user.education;
        
        console.log('🎓 Education data (parsed):', educationData);
        
        if (Array.isArray(educationData)) {
          educationData.forEach((edu, index) => {
            console.log(`  📚 Processing education ${index + 1}:`, edu);
            sections.push(...createEducationEntry(edu, index === educationData.length - 1));
          });
        } else {
          // Single education entry as object
          console.log('  📚 Processing single education entry:', educationData);
          sections.push(...createEducationEntry(educationData, true));
        }
      } catch (e) {
        console.error('❌ Error parsing education:', e);
        // Fallback: treat as plain text
        sections.push(
          new Paragraph({
            children: [new TextRun({ text: user.education, size: FONT_SIZES.NORMAL })],
            spacing: { after: SPACING.LIST_END }
          })
        );
      }
    }

    // ===== EXPERIENCE SECTION =====
    const experiences = selectedExperiences.filter(exp => 
      exp.type === 'work' || exp.type === 'internship' || exp.type === 'research'
    );
    
    console.log(`📊 Processing ${experiences.length} experiences:`, experiences.map(e => ({ title: e.title, type: e.type })));
    
    if (experiences.length > 0) {
      sections.push(createSectionTitle('Experience'));
      
      experiences.forEach((exp, index) => {
        console.log(`  ✏️  Adding experience ${index + 1}: ${exp.title}`);
        sections.push(...createExperienceEntry(exp, index === experiences.length - 1));
      });
    }

    // ===== PROJECTS SECTION =====
    const projects = selectedExperiences.filter(exp => exp.type === 'project');
    
    console.log(`📊 Processing ${projects.length} projects:`, projects.map(p => ({ title: p.title, type: p.type })));
    
    if (projects.length > 0) {
      sections.push(createSectionTitle('Projects'));
      
      projects.forEach((proj, index) => {
        console.log(`  ✏️  Adding project ${index + 1}: ${proj.title}`);
        sections.push(...createProjectEntry(proj, index === projects.length - 1));
      });
    }

    // ===== TECHNICAL SKILLS SECTION =====
    // Use enhanced skills (with planted keywords) if available, otherwise use user's original skills
    const skillsToUse = jobData.enhancedSkills || user.skills;
    
    console.log('🔍 Skills debug:', {
      hasEnhancedSkills: !!jobData.enhancedSkills,
      hasUserSkills: !!user.skills,
      skillsToUse: skillsToUse
    });
    
    if (skillsToUse) {
      sections.push(createSectionTitle('Technical Skills'));
      
      try {
        const skillsData = typeof skillsToUse === 'string' 
          ? JSON.parse(skillsToUse) 
          : skillsToUse;
        
        console.log('📊 Parsed skills data:', skillsData);
        sections.push(...createSkillsSection(skillsData));
      } catch (e) {
        console.error('❌ Error parsing skills:', e);
        sections.push(
          new Paragraph({
            children: [new TextRun({ text: skillsToUse.toString(), size: FONT_SIZES.SMALL })],
            spacing: { after: SPACING.LIST_END }
          })
        );
      }
    } else {
      console.log('⚠️  No skills data available (neither enhanced nor user skills)');
    }

    // ===== CREATE DOCUMENT =====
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

    console.log('✅ Jake-style resume built successfully');
    return doc;

  } catch (error) {
    console.error('Error building ATS resume:', error);
    throw error;
  }
};

/**
 * Create a section title with underline (like LaTeX \titlerule)
 */
function createSectionTitle(title) {
  return new Paragraph({
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: FONT_SIZES.LARGE,
        font: 'Calibri',
        smallCaps: true
      })
    ],
    spacing: { 
      before: SPACING.SECTION_BEFORE, 
      after: SPACING.SECTION_AFTER 
    },
    border: {
      bottom: {
        color: '000000',
        space: 1,
        style: BorderStyle.SINGLE,
        size: 6
      }
    }
  });
}

/**
 * Create an education entry (two-line format + optional coursework)
 * Line 1: **Degree** | Expected Graduation: Date
 * Line 2: *School* | GPA: X.X/4.0
 * Line 3 (optional): Relevant Coursework: ...
 */
function createEducationEntry(edu, isLast) {
  const entries = [];
  
  // Line 1: Degree (bold) and Graduation Date
  const line1Children = [
    new TextRun({
      text: edu.degree || edu.major || 'Bachelor of Science',
      bold: true,
      size: FONT_SIZES.NORMAL,
      font: 'Calibri'
    })
  ];
  
  if (edu.dates || edu.endDate || edu.startDate || edu.graduationDate || edu.graduation) {
    const dateLabel = edu.graduationDate || edu.graduation || edu.endDate ? 'Expected Graduation: ' : '';
    const dates = edu.graduationDate || edu.graduation || edu.dates || edu.endDate || `${edu.startDate || ''} - ${edu.endDate || ''}`.trim();
    line1Children.push(
      new TextRun({
        text: '\t',
        size: FONT_SIZES.NORMAL
      }),
      new TextRun({
        text: dateLabel + dates,
        size: FONT_SIZES.NORMAL,
        font: 'Calibri'
      })
    );
  }
  
  entries.push(
    new Paragraph({
      children: line1Children,
      spacing: { before: SPACING.SUBHEADING_BEFORE, after: 0 },
      tabStops: [
        {
          type: TabStopType.RIGHT,
          position: RIGHT_TAB_POSITION
        }
      ]
    })
  );
  
  // Line 2: School (italic) and GPA
  const schoolName = edu.school || edu.institution || edu.university || edu.name || '';
  
  console.log(`  🏫 School name for "${edu.degree}": "${schoolName}" (from fields: ${JSON.stringify({school: edu.school, institution: edu.institution, university: edu.university, name: edu.name})})`);
  
  const line2Children = [
    new TextRun({
      text: schoolName,
      italics: true,
      size: FONT_SIZES.SMALL,
      font: 'Calibri'
    })
  ];
  
  if (edu.gpa) {
    // Check if GPA already includes "/4.0" to avoid duplication
    const gpaText = edu.gpa.toString().includes('/') 
      ? `GPA: ${edu.gpa}` 
      : `GPA: ${edu.gpa}/4.0`;
    
    line2Children.push(
      new TextRun({
        text: '\t',
        size: FONT_SIZES.SMALL
      }),
      new TextRun({
        text: gpaText,
        size: FONT_SIZES.SMALL,
        font: 'Calibri',
        bold: true
      })
    );
  }
  
  entries.push(
    new Paragraph({
      children: line2Children,
      spacing: { after: edu.coursework ? 80 : (isLast ? SPACING.LIST_END : SPACING.SUBHEADING_AFTER) },
      tabStops: [
        {
          type: TabStopType.RIGHT,
          position: RIGHT_TAB_POSITION
        }
      ]
    })
  );
  
  // Line 3 (optional): Relevant Coursework (NO bullet, plain paragraph)
  if (edu.coursework) {
    const courseworkText = Array.isArray(edu.coursework) 
      ? edu.coursework.join(', ') 
      : edu.coursework;
    
    entries.push(
      new Paragraph({
        children: [
          new TextRun({
            text: '        • Relevant Coursework: ',
            bold: true,
            size: FONT_SIZES.SMALL,
            font: 'Calibri'
          }),
          new TextRun({
            text: courseworkText,
            size: FONT_SIZES.SMALL,
            font: 'Calibri'
          })
        ],
        spacing: { after: isLast ? SPACING.LIST_END : SPACING.SUBHEADING_AFTER }
      })
    );
  }
  
  return entries;
}

/**
 * Create an experience entry (two-line format + bullets)
 * Line 1: **Title** | Dates
 * Line 2: *Company* | *Location*
 * Bullets: Description
 */
function createExperienceEntry(exp, isLast) {
  const entries = [];
  
  // Line 1: Title (bold) and Dates
  const line1Children = [
    new TextRun({
      text: exp.title || exp.role || '',
      bold: true,
      size: FONT_SIZES.NORMAL,
      font: 'Calibri'
    })
  ];
  
  if (exp.end_date || exp.start_date) {
    const dates = `${exp.start_date || ''} -- ${exp.end_date || 'Present'}`.trim();
    line1Children.push(
      new TextRun({
        text: '\t',
        size: FONT_SIZES.NORMAL
      }),
      new TextRun({
        text: dates,
        size: FONT_SIZES.NORMAL,
        font: 'Calibri'
      })
    );
  }
  
  entries.push(
    new Paragraph({
      children: line1Children,
      spacing: { before: SPACING.SUBHEADING_BEFORE, after: 0 },
      tabStops: [
        {
          type: TabStopType.RIGHT,
          position: RIGHT_TAB_POSITION
        }
      ]
    })
  );
  
  // Line 2: Company (italic) and Location (italic)
  const line2Children = [
    new TextRun({
      text: exp.company || exp.organization || '',
      italics: true,
      size: FONT_SIZES.SMALL,
      font: 'Calibri'
    })
  ];
  
  if (exp.location) {
    line2Children.push(
      new TextRun({
        text: '\t',
        size: FONT_SIZES.SMALL
      }),
      new TextRun({
        text: exp.location,
        italics: true,
        size: FONT_SIZES.SMALL,
        font: 'Calibri'
      })
    );
  }
  
  entries.push(
    new Paragraph({
      children: line2Children,
      spacing: { after: 80 },
      tabStops: [
        {
          type: TabStopType.RIGHT,
          position: RIGHT_TAB_POSITION
        }
      ]
    })
  );
  
  // Bullets - LIMIT TO 3 MAX
  const allBullets = exp.optimizedBullets || exp.bullets || [];
  const bullets = allBullets.slice(0, 3); // Max 3 bullets
  
  bullets.forEach((bullet, idx) => {
    entries.push(
      new Paragraph({
        children: [
          new TextRun({
            text: bullet.replace(/^[•\-*]\s*/, ''), // Remove existing bullets
            size: FONT_SIZES.SMALL,
            font: 'Calibri'
          })
        ],
        bullet: {
          level: 0
        },
        spacing: { 
          after: idx === bullets.length - 1 && isLast ? SPACING.LIST_END : SPACING.ITEM_AFTER,
          line: 276 // 1.15 line spacing
        },
        indent: {
          left: convertInchesToTwip(0.15),
          hanging: convertInchesToTwip(0.15)
        }
      })
    );
  });
  
  return entries;
}

/**
 * Create a project entry (single-line heading + bullets)
 * Line 1: **Project Name** | *Tech Stack* | Dates
 * Bullets: Description
 */
function createProjectEntry(proj, isLast) {
  const entries = [];
  
  // Single line: Project name (bold), tech stack (italic), dates
  const projectLine = [];
  
  projectLine.push(
    new TextRun({
      text: proj.title || proj.name || '',
      bold: true,
      size: FONT_SIZES.SMALL,
      font: 'Calibri'
    })
  );
  
  if (proj.skills && Array.isArray(proj.skills) && proj.skills.length > 0) {
    // Limit to top 5 skills to avoid clutter
    const topSkills = proj.skills.slice(0, 5);
    projectLine.push(
      new TextRun({
        text: ' | ',
        size: FONT_SIZES.SMALL
      }),
      new TextRun({
        text: topSkills.join(', '),
        italics: true,
        size: FONT_SIZES.SMALL,
        font: 'Calibri'
      })
    );
  }
  
  if (proj.end_date || proj.start_date) {
    const dates = `${proj.start_date || ''} -- ${proj.end_date || 'Present'}`.trim();
    projectLine.push(
      new TextRun({
        text: '\t',
        size: FONT_SIZES.SMALL
      }),
      new TextRun({
        text: dates,
        size: FONT_SIZES.SMALL,
        font: 'Calibri'
      })
    );
  }
  
  entries.push(
    new Paragraph({
      children: projectLine,
      spacing: { before: SPACING.SUBHEADING_BEFORE, after: 80 },
      tabStops: [
        {
          type: TabStopType.RIGHT,
          position: RIGHT_TAB_POSITION
        }
      ]
    })
  );
  
  // Bullets - LIMIT TO 3 MAX
  const allBullets = proj.optimizedBullets || proj.bullets || [];
  const bullets = allBullets.slice(0, 3); // Max 3 bullets
  
  bullets.forEach((bullet, idx) => {
    entries.push(
      new Paragraph({
        children: [
          new TextRun({
            text: bullet.replace(/^[•\-*]\s*/, ''),
            size: FONT_SIZES.SMALL,
            font: 'Calibri'
          })
        ],
        bullet: {
          level: 0
        },
        spacing: { 
          after: idx === bullets.length - 1 && isLast ? SPACING.LIST_END : SPACING.ITEM_AFTER,
          line: 276
        },
        indent: {
          left: convertInchesToTwip(0.15),
          hanging: convertInchesToTwip(0.15)
        }
      })
    );
  });
  
  return entries;
}

/**
 * Create skills section (Jake's format)
 * **Category**: item1, item2, item3
 */
function createSkillsSection(skillsData) {
  const entries = [];
  
  const skillCategories = [
    { key: 'languages', label: 'Languages' },
    { key: 'frameworks', label: 'Frameworks' },
    { key: 'developerTools', label: 'Developer Tools' },
    { key: 'libraries', label: 'Libraries' },
    { key: 'humanLanguages', label: 'Human Languages' }
  ];
  
  skillCategories.forEach((category, idx) => {
    if (skillsData[category.key] && skillsData[category.key].length > 0) {
      const skillsList = Array.isArray(skillsData[category.key]) 
        ? skillsData[category.key].join(', ')
        : skillsData[category.key];
      
      entries.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `${category.label}: `,
              bold: true,
              size: FONT_SIZES.SMALL,
              font: 'Calibri'
            }),
            new TextRun({
              text: skillsList,
              size: FONT_SIZES.SMALL,
              font: 'Calibri'
            })
          ],
          spacing: { 
            after: idx === skillCategories.length - 1 ? SPACING.LIST_END : SPACING.ITEM_AFTER 
          },
          indent: {
            left: convertInchesToTwip(0.15)
          }
        })
      );
    }
  });
  
  return entries;
}

/**
 * Main export function - generates the file
 * @param {string} density - Font density: 'auto' (default), 'compact', 'normal', 'spacious'
 */
export const generateATSResumeFile = async (userId, selectedExperiences, jobData, outputPath, density = 'auto') => {
  try {
    const doc = await buildATSResume(userId, selectedExperiences, jobData, density);
    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(outputPath, buffer);
    console.log(`✅ Resume saved to ${outputPath}`);
    return outputPath;
  } catch (error) {
    console.error('Error generating ATS resume file:', error);
    throw error;
  }
};
