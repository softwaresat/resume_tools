import OpenAI from 'openai';
import dotenv from 'dotenv';

// Ensure environment variables are loaded
dotenv.config();

const API_KEY = process.env.OPENAI_API_KEY;

if (!API_KEY) {
  console.warn('⚠️  OPENAI_API_KEY not set. AI features will not work.');
}

const openai = new OpenAI({
  apiKey: API_KEY || 'dummy-key'
});

// Model configurations - GPT-5 Series
const MODELS = {
  NANO: 'gpt-5-nano',      // $0.05/$0.40 - Fast, cheap, ideal for most tasks
  MINI: 'gpt-5-mini',      // $0.30/$2.00 - For more complex reasoning
  STANDARD: 'gpt-5'        // $1.25/$10.00 - Flagship for future advanced features
};

/**
 * Helper function to call OpenAI with error handling
 */
async function callOpenAI(messages, options = {}) {
  try {
    const params = {
      model: options.model || MODELS.NANO,
      messages,
      response_format: { type: "json_object" },
      max_completion_tokens: options.maxTokens || 4096,  // GPT-5 uses max_completion_tokens
    };
    
    // GPT-5 Nano only supports temperature=1 (default), so don't set it
    // For other models that might support it, we can add it conditionally
    if (options.temperature && options.model && options.model !== MODELS.NANO) {
      params.temperature = options.temperature;
    }

    const completion = await openai.chat.completions.create(params);

    return completion.choices[0].message.content;
  } catch (error) {
    console.error('OpenAI API error:', error);
    throw new Error(`AI service failed: ${error.message}`);
  }
}

/**
 * Analyze a job description to extract key requirements and insights
 * Uses GPT-5 Nano - fast and cost-effective extraction
 */
export const analyzeJobDescription = async (jobTitle, company, jobDescription) => {
  try {
    const systemPrompt = `You are an expert ATS and resume optimization specialist. Extract technical skills and keywords that matter for resume optimization. Focus on concrete, scannable technical terms.`;

    const userPrompt = `Analyze this job posting and extract ONLY technical skills and relevant technologies for resume optimization:

Job Title: ${jobTitle}
Company: ${company}
Job Description:
${jobDescription}

Provide a JSON response:
{
  "keySkills": ["specific technical skills required"],
  "requiredQualifications": ["educational/experience requirements"],
  "preferredQualifications": ["nice-to-have qualifications"],
  "keywords": ["ONLY technical keywords - technologies, frameworks, tools, languages"],
  "companyCulture": "brief company culture if mentioned",
  "roleType": "technical/management/hybrid",
  "seniority": "entry/mid/senior",
  "priorities": ["top 3 most important technical areas"]
}

CRITICAL FOR KEYWORDS:
- ONLY include: Programming languages, frameworks, tools, platforms, methodologies
- INCLUDE: Python, React, AWS, Docker, SQL, Machine Learning, Agile, Git, etc.
- EXCLUDE: Generic terms like "Internship", "Summer 2026", "Team Player", job titles, time periods
- EXCLUDE: Soft skills like "communication", "leadership" (unless technical leadership)
- Focus on ATS-scannable technical terms that would appear in a technical resume

Examples:
Good keywords: ["Python", "AWS", "React", "PostgreSQL", "Docker", "CI/CD", "REST APIs"]
Bad keywords: ["Software Engineering Intern", "Summer 2026", "Fast-paced environment"]`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    return JSON.parse(response);
  } catch (error) {
    console.error('Error analyzing job description:', error);
    // Fallback
    return {
      keySkills: [],
      requiredQualifications: [],
      preferredQualifications: [],
      keywords: [],
      companyCulture: '',
      roleType: 'technical',
      seniority: 'mid',
      priorities: []
    };
  }
};

/**
 * Rank user experiences based on relevance to a job
 * Uses GPT-5 Nano - fast ranking with good quality
 */
export const rankExperiences = async (experiences, jobAnalysis, jobDescription) => {
  try {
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

    const systemPrompt = `You are an expert resume consultant. Rank experiences by relevance, quality, and impact. Use the provided scoring criteria strictly.`;

    const userPrompt = `Rank these experiences for a ${jobAnalysis.jobTitle} position.

Key Skills Required: ${jobAnalysis.keySkills.join(', ')}
Key Technologies: ${jobAnalysis.keywords.slice(0, 15).join(', ')}

${experiencesText}

RANKING CRITERIA (in order of importance):
1. **Technology/Skill Match** (40%): Direct overlap with required skills and technologies
2. **Project Scope & Impact** (30%): Complexity, scale, real-world usage, team size, measurable outcomes  
3. **Recency** (15%): More recent experiences weighted higher
4. **Relevance to Role** (15%): How well it demonstrates capabilities for this specific position

QUALITY INDICATORS (boost score):
- Production/deployed applications with real users
- Team collaboration and Git workflows
- Technical depth (architecture, optimization, scale)
- Quantifiable metrics (users, performance improvements, etc.)
- Modern tech stack and best practices

RED FLAGS (reduce score):
- Overly simple/tutorial-level projects (e.g., basic game clones, parody projects)
- Vague or generic descriptions
- Outdated or irrelevant technologies
- No clear impact or learning outcomes

Score from 0-100:
- 90-100: Perfect match, substantial project, clear impact
- 70-89: Good match, solid project quality
- 50-69: Moderate relevance or simpler projects
- 30-49: Weak relevance or very basic projects
- 0-29: Not relevant or too rudimentary

Return ONLY a JSON object with an array:
{
  "rankings": [
    {
      "experienceIndex": 0,
      "relevanceScore": 95,
      "reasoning": "brief explanation",
      "suggestedOrder": 1
    }
  ]
}

Sort by suggestedOrder (most relevant first).`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    const parsed = JSON.parse(response);
    return parsed.rankings || parsed;
  } catch (error) {
    console.error('Error ranking experiences:', error);
    // Fallback: return original order
    return experiences.map((_, idx) => ({
      experienceIndex: idx,
      relevanceScore: 50,
      reasoning: 'Unable to analyze',
      suggestedOrder: idx + 1
    }));
  }
};

/**
 * Optimize bullet points by adding relevant keywords naturally
 * Uses GPT-5 Nano - cost-effective for text optimization
 */
export const optimizeBulletPoints = async (bullets, keywords, jobContext) => {
  try {
    const systemPrompt = `You are a resume optimization expert. Enhance bullet points by naturally integrating relevant keywords while keeping them concise and authentic. Never add fake details or corporate buzzwords to academic/research roles.`;

    const userPrompt = `Given these resume bullet points:
${bullets.map((b, i) => `${i + 1}. ${b}`).join('\n')}

Relevant keywords to integrate ONLY where natural: ${keywords.join(', ')}
Job context: ${jobContext}

**CRITICAL RULES:**
1. **Keep it SHORT**: Maximum 2 lines per bullet (aim for 1-1.5 lines)
2. **Preserve authenticity**: If a bullet is already good, make MINIMAL changes
3. **Be context-aware**: Don't add corporate buzzwords (JIRA, Agile, Scrum) to research/academic roles
4. **Only add keywords that fit naturally**: Don't force-fit technologies that don't belong
5. **Focus on impact, not process**: Avoid phrases like "tracked via JIRA" or "in an Agile workflow"

Optimize by:
- Start with strong action verb if missing
- Add 1-2 relevant keywords ONLY where they enhance clarity
- Keep or slightly improve metrics (don't inflate unrealistically)
- Cut unnecessary words and filler

Return ONLY a JSON object: {"bullets": ["bullet 1", "bullet 2", ...]}

Example (GOOD):
Before: "Built a web app with React"
After: "Developed React dashboard with real-time analytics, serving 1,000+ daily users"

Example (BAD - too long, fake details):
After: "Architected and developed a scalable full-stack web application using React, Redux, and TypeScript within an Agile framework tracked via JIRA, implementing CI/CD pipelines with Docker and deploying to AWS, resulting in a 40% increase in user engagement"

Keep it CONCISE and REAL.`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    const parsed = JSON.parse(response);
    const optimized = parsed.bullets || parsed;
    return optimized.length === bullets.length ? optimized : bullets;
  } catch (error) {
    console.error('Error optimizing bullet points:', error);
    // Return original bullets on error
    return bullets;
  }
};

/**
 * BATCHED: Optimize bullet points for multiple experiences in one API call
 * Reduces API calls from N to 1, cutting costs by ~50%
 */
export const optimizeBulletPointsBatched = async (experiences, keywords, jobContext) => {
  try {
    const systemPrompt = `You are a resume optimization expert. Enhance bullet points by naturally integrating relevant keywords while keeping them concise and authentic. Never add fake details or corporate buzzwords to academic/research roles.`;

    // Build the prompt with all experiences
    const experiencesText = experiences.map((exp, idx) => `
Experience ${idx + 1}: ${exp.title}
${exp.bullets.map((b, i) => `${i + 1}. ${b}`).join('\n')}
`).join('\n---\n');

    const userPrompt = `Optimize bullet points for ALL experiences below:

${experiencesText}

Relevant keywords to integrate ONLY where natural: ${keywords.join(', ')}
Job context: ${jobContext}

**CRITICAL RULES:**
1. **Keep it SHORT**: Maximum 2 lines per bullet (aim for 1-1.5 lines)
2. **Preserve authenticity**: If a bullet is already good, make MINIMAL changes
3. **Be context-aware**: Don't add corporate buzzwords (JIRA, Agile, Scrum) to research/academic roles
4. **Only add keywords that fit naturally**: Don't force-fit technologies that don't belong
5. **Focus on impact, not process**: Avoid phrases like "tracked via JIRA" or "in an Agile workflow"

Optimize by:
- Start with strong action verb if missing
- Add 1-2 relevant keywords ONLY where they enhance clarity
- Keep or slightly improve metrics (don't inflate unrealistically)
- Cut unnecessary words and filler

Return ONLY a JSON object with this structure:
{
  "experiences": [
    {"bullets": ["bullet 1", "bullet 2", ...]},
    {"bullets": ["bullet 1", "bullet 2", ...]},
    ...
  ]
}

The array must have exactly ${experiences.length} experience objects in the same order.

Keep it CONCISE and REAL.`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    const parsed = JSON.parse(response);
    
    // Validate response structure
    if (!parsed.experiences || !Array.isArray(parsed.experiences)) {
      console.warn('⚠️ Batched optimization returned invalid structure, using originals');
      return experiences.map(exp => exp.bullets);
    }
    
    if (parsed.experiences.length !== experiences.length) {
      console.warn(`⚠️ Expected ${experiences.length} experiences, got ${parsed.experiences.length}, using originals`);
      return experiences.map(exp => exp.bullets);
    }
    
    // Extract optimized bullets for each experience
    return parsed.experiences.map((exp, idx) => {
      const bullets = exp.bullets || [];
      const originalCount = experiences[idx].bullets.length;
      
      // Validate bullet count matches
      if (bullets.length !== originalCount) {
        console.warn(`⚠️ Experience ${idx + 1}: Expected ${originalCount} bullets, got ${bullets.length}, using originals`);
        return experiences[idx].bullets;
      }
      
      return bullets;
    });
  } catch (error) {
    console.error('Error in batched bullet optimization:', error);
    // Return original bullets on error
    return experiences.map(exp => exp.bullets);
  }
};

/**
 * Generate optimized experience descriptions based on job requirements
 * Uses GPT-5 Nano for balanced quality and speed
 */
export const generateExperienceDescription = async (experienceData, jobContext = null) => {
  try {
    const systemPrompt = `You are a resume writing expert. Generate professional, concise bullet points that are authentic and context-appropriate. Never add fake details or corporate buzzwords to academic/research roles.`;

    const userPrompt = `Generate professional resume bullets for this experience:

Title: ${experienceData.title}
Type: ${experienceData.type}
Company: ${experienceData.company || 'N/A'}
Skills: ${experienceData.skills ? experienceData.skills.join(', ') : 'N/A'}
${jobContext ? `Job Context: ${jobContext}` : ''}

Return JSON:
{
  "description": "1 sentence description",
  "bullets": ["bullet 1", "bullet 2", "bullet 3"]
}

**CRITICAL RULES:**
1. **CONCISE**: Each bullet maximum 1.5 lines (aim for 1 line)
2. **CONTEXT-APPROPRIATE**: 
   - Research/Academic: Focus on technical contributions, algorithms, data, publications
   - Corporate/Internship: Focus on systems, user impact, business metrics
   - Project: Focus on features, tech stack, measurable results
3. **NO GENERIC BUZZWORDS**: Don't mention JIRA, Agile, Scrum, Git unless directly relevant
4. **AUTHENTIC METRICS**: Use realistic numbers, don't inflate

Structure: [Action Verb] + [Core Work] + [Tech] + [Impact]

GOOD (Concise & Real):
- "Engineered ML transformer model using PyTorch to segment visual cortex, reducing error by 15% across 500+ MRI scans"
- "Built React dashboard with real-time analytics, increasing user engagement by 25%"
- "Optimized PostgreSQL queries with indexing, improving response time by 70%"

BAD (Too long, fake details):
- "Directed over 20+ ML experiments and ablation studies tracked via JIRA in an Agile workflow, leveraging Git and TensorFlow to analyze core model components"
- "Collaborated with cross-functional teams using Agile methodologies to deliver features"

Generate 3 bullets. Keep them SHORT and AUTHENTIC for the role type.`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    return JSON.parse(response);
  } catch (error) {
    console.error('Error generating experience description:', error);
    // Fallback
    return {
      description: '',
      bullets: []
    };
  }
};

/**
 * Validate and improve existing experience descriptions
 * Uses GPT-5 Nano
 */
export const validateExperience = async (experience) => {
  try {
    const systemPrompt = `You are a resume review expert. Provide constructive feedback on resume experiences, focusing on clarity, impact, and authenticity.`;

    const userPrompt = `Review and improve this resume experience:

Title: ${experience.title}
Type: ${experience.type}
Description: ${experience.description || 'N/A'}
Bullets:
${experience.bullets.join('\n')}

Provide feedback and suggestions in JSON format:
{
  "isValid": true,
  "score": 85,
  "suggestions": ["suggestion 1", "suggestion 2"],
  "improvedBullets": ["improved bullet 1"],
  "strengths": ["strength 1"],
  "weaknesses": ["weakness 1"]
}`;

    const response = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ], { model: MODELS.NANO });

    return JSON.parse(response);
  } catch (error) {
    console.error('Error validating experience:', error);
    // Fallback
    return {
      isValid: true,
      score: 70,
      suggestions: [],
      improvedBullets: experience.bullets,
      strengths: [],
      weaknesses: []
    };
  }
};

export default {
  analyzeJobDescription,
  rankExperiences,
  optimizeBulletPoints,
  optimizeBulletPointsBatched,
  generateExperienceDescription,
  validateExperience,
};

