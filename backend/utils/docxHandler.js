import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import fs from 'fs';
import path from 'path';

/**
 * Read a DOCX file and extract text content
 */
export const readDocx = (filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'binary');
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    // Get the full text
    const text = doc.getFullText();
    return text;
  } catch (error) {
    console.error('Error reading DOCX:', error);
    throw new Error('Failed to read DOCX file');
  }
};

/**
 * Create a new DOCX file from a template with replacements
 */
export const generateDocxFromTemplate = (templatePath, data, outputPath) => {
  try {
    const content = fs.readFileSync(templatePath, 'binary');
    const zip = new PizZip(content);
    
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    // Set the template variables
    doc.setData(data);

    // Render the document
    doc.render();

    // Get the generated document as a buffer
    const buf = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    // Write to file
    fs.writeFileSync(outputPath, buf);
    
    return outputPath;
  } catch (error) {
    console.error('Error generating DOCX:', error);
    throw new Error('Failed to generate DOCX file');
  }
};

/**
 * Parse DOCX content to extract structured sections
 * This is a basic implementation - can be enhanced based on resume structure
 */
export const parseResumeStructure = (filePath) => {
  try {
    const text = readDocx(filePath);
    
    // Basic parsing logic - split by common section headers
    const sections = {
      rawText: text,
      hasExperience: text.toLowerCase().includes('experience'),
      hasEducation: text.toLowerCase().includes('education'),
      hasProjects: text.toLowerCase().includes('project'),
      hasSkills: text.toLowerCase().includes('skill'),
    };

    return sections;
  } catch (error) {
    console.error('Error parsing resume structure:', error);
    throw new Error('Failed to parse resume structure');
  }
};

/**
 * Modify DOCX file by replacing specific text patterns
 * This is a simple implementation - more sophisticated manipulation
 * would require working with the XML structure directly
 */
export const modifyDocx = (inputPath, replacements, outputPath) => {
  try {
    const content = fs.readFileSync(inputPath, 'binary');
    const zip = new PizZip(content);

    // Get document.xml content
    let docXml = zip.file('word/document.xml').asText();

    // Apply replacements
    Object.entries(replacements).forEach(([search, replace]) => {
      const regex = new RegExp(search, 'g');
      docXml = docXml.replace(regex, replace);
    });

    // Update the zip with modified content
    zip.file('word/document.xml', docXml);

    // Generate and save
    const buf = zip.generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    fs.writeFileSync(outputPath, buf);
    
    return outputPath;
  } catch (error) {
    console.error('Error modifying DOCX:', error);
    throw new Error('Failed to modify DOCX file');
  }
};

/**
 * Clone a DOCX file
 */
export const cloneDocx = (sourcePath, destPath) => {
  try {
    fs.copyFileSync(sourcePath, destPath);
    return destPath;
  } catch (error) {
    console.error('Error cloning DOCX:', error);
    throw new Error('Failed to clone DOCX file');
  }
};

export default {
  readDocx,
  generateDocxFromTemplate,
  parseResumeStructure,
  modifyDocx,
  cloneDocx,
};



