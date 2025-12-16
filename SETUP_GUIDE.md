# Quick Setup Guide

## Prerequisites
- Node.js 18+
- Gemini API Key: https://makersuite.google.com/app/apikey

## Installation Steps

1. **Install Dependencies**
```bash
# Backend
npm install

# Frontend
cd client
npm install
cd ..
```

2. **Configure Environment**
```bash
# Root .env
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY

# Client .env
cd client
cp .env.example .env
cd ..
```

3. **Run Application**
```bash
# Option 1: Run both services together
npm run dev:all

# Option 2: Run separately
# Terminal 1:
npm run dev

# Terminal 2:
cd client && npm run dev
```

4. **Access Application**
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

## First Time Usage

1. Register an account
2. Upload a base resume template (.docx)
3. Add your experiences (projects, internships, roles)
4. Generate customized resumes for job applications

## Important Notes

- **GEMINI_API_KEY is required** for AI features to work
- Upload at least one .docx resume and set it as base template
- Add and validate experiences before generating resumes
- Generated resumes are saved in the `uploads/` directory

## Troubleshooting

- If port 5000 is in use, change PORT in .env
- If AI features fail, verify your Gemini API key
- Ensure .docx files are valid Microsoft Word documents
- Check that uploads/ and data/ directories are writable
