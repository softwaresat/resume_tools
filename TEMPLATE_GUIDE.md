# Resume Template Guide

## Why Your Resume Might Not Be Changing

If you're generating resumes and getting back the exact same file, it's because your base template doesn't have the required **placeholders** that the system looks for.

## The Solution: Add Placeholders

### Step 1: Open Your Resume in Microsoft Word

Open your base resume template (the DOCX file you uploaded).

### Step 2: Add Placeholders

Find the section where you list your work experience and projects. Delete or comment out your existing experiences and add:

```
{{EXPERIENCES}}
```

That's it! This placeholder tells the system "insert the AI-optimized experiences here."

### Step 3: Optional Placeholders

You can also add these for dynamic job-specific content:

- `{{JOB_TITLE}}` - Replaced with the job title you're applying for
- `{{COMPANY}}` - Replaced with the company name

### Example "Before" vs "After"

**BEFORE (Manual Resume):**
```
EXPERIENCE

Software Engineering Intern - ABC Corp
June 2024 - August 2024
• Built REST APIs using Node.js and Express
• Worked with MongoDB for data storage
• Fixed bugs and improved performance

Full Stack Developer - XYZ Startup
January 2024 - May 2024
• Created React components
• Implemented authentication
• Deployed to AWS
```

**AFTER (Template with Placeholder):**
```
EXPERIENCE

{{EXPERIENCES}}
```

### What Happens Next?

When you generate a resume:

1. System analyzes the job description
2. Selects your most relevant 2 roles + 3 projects (configurable)
3. Optimizes bullet points with keywords and action verbs
4. Replaces `{{EXPERIENCES}}` with the formatted content
5. Returns a customized DOCX file

### Advanced Formatting

The placeholder respects your Word document's:
- Font style and size
- Margins and spacing
- Headers and footers
- Other sections (Education, Skills, etc.)

### Example Output Format

Each experience is formatted as:
```
[Title] - [Company/Organization]
[Start Date] - [End Date]
• [Optimized bullet with action verb and impact]
• [Keyword-rich bullet highlighting relevant tech]
• [Quantifiable achievement when possible]
```

## Settings You Can Control

In the Generate page, you'll see:

- **Min Roles**: Minimum work experiences/internships (default: 2)
- **Min Projects**: Minimum projects to include (default: 3)
- **Max Total**: Maximum total experiences (default: 5)

Adjust these based on your resume length preferences!

## Troubleshooting

### "No placeholders found" warning in logs

**Problem**: Your template doesn't have `{{EXPERIENCES}}`

**Solution**: Add the placeholder to your DOCX and re-upload it as your base template

### Resume is returned unchanged

**Problem**: Same as above - no placeholders detected

**Solution**: Follow steps above to add placeholders

### Some experiences aren't showing up

**Problem**: Your min/max settings might be too restrictive, or you don't have enough experiences of that type

**Solution**: 
1. Check your experience settings in the Generate page
2. Make sure you've added enough projects and roles in the Experiences section
3. Try importing from GitHub or uploading a resume to parse experiences

## Need Help?

Check the console logs when generating - they'll tell you if:
- ✅ Placeholders were found and replaced
- ⚠️ No placeholders detected (template cloned without modifications)
- 📊 How many roles, projects, and experiences were selected


