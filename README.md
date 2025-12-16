# Resume Tools - AI-Powered ATS Resume Customization

An intelligent web application that uses Google's Gemini AI to customize your resume for specific job applications, helping you pass Applicant Tracking Systems (ATS) and land more interviews.

## 🎯 Features

- **🤖 AI-Powered Optimization**: Uses Gemini 3 Pro, 2.5 Flash, and 2.5 Lite for intelligent resume customization
- **📊 Smart Experience Selection**: Automatically selects and ranks your most relevant experiences for each job
- **🔑 Keyword Optimization**: Subtly incorporates job-specific keywords while maintaining authenticity
- **📝 Experience Library**: Manage all your projects, internships, and roles in one place
- **✨ AI Content Generation**: Auto-generate professional experience descriptions with AI assistance
- **📄 DOCX Manipulation**: Automatically modifies your resume DOCX files
- **🔐 Secure Authentication**: JWT-based user authentication system
- **📱 Responsive Design**: Beautiful, modern UI that works on all devices
- **📈 Application Tracking**: Keep track of all your job applications and generated resumes

## 🏗️ Architecture

```
┌─────────────────────┐
│   React Frontend    │
│   (Vite + Tailwind) │
└──────────┬──────────┘
           │
    ┌──────▼──────┐
    │   Express   │
    │   Backend   │
    └──────┬──────┘
           │
    ┌──────┴──────┐
    │             │
┌───▼───┐   ┌────▼─────┐
│SQLite │   │ Gemini AI│
│  DB   │   │ Services │
└───────┘   └──────────┘
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd resume_tools
```

2. **Install backend dependencies**
```bash
npm install
```

3. **Install frontend dependencies**
```bash
cd client
npm install
cd ..
```

4. **Set up environment variables**

Create a `.env` file in the root directory:
```bash
cp .env.example .env
```

Edit `.env` and add your configuration:
```env
# Backend Configuration
PORT=5000
NODE_ENV=development

# JWT Secret (change this to a random string)
JWT_SECRET=your_secure_random_string_here

# Database
DATABASE_PATH=./data/resume_tools.db

# File Upload
UPLOAD_DIR=./uploads

# Gemini AI API Key (REQUIRED)
GEMINI_API_KEY=your_gemini_api_key_here

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173
```

Create `.env` file in the client directory:
```bash
cd client
cp .env.example .env
```

Edit `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### Running the Application

**Option 1: Run both services concurrently**
```bash
npm run dev:all
```

**Option 2: Run services separately**

Terminal 1 (Backend):
```bash
npm run dev
```

Terminal 2 (Frontend):
```bash
cd client
npm run dev
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

## 📖 Usage Guide

### 1. Create an Account

1. Navigate to http://localhost:5173
2. Click "Register here" and create your account
3. Add your GitHub and LinkedIn URLs (optional but recommended)

### 2. Upload Base Resume Template

1. Go to the **Resumes** page
2. Click **Upload Resume**
3. Select your base resume (.docx format)
4. Click the star icon to set it as your base template

### 3. Add Your Experiences

1. Go to the **Experiences** page
2. Click **Add Experience**
3. Fill in the details:
   - Type (Project/Internship/Role)
   - Title, Company, Dates
   - Description and bullet points
   - Skills/Technologies
4. Optional: Use the **AI Generate** button to auto-generate content
5. Mark as **Validated** once you've reviewed it
6. Save the experience

Repeat this for all your projects, internships, and work experiences.

### 4. Generate Customized Resume

1. Go to the **Generate** page
2. Fill in the job details:
   - Job Title
   - Company
   - Full Job Description (paste from the job posting)
3. Click **Preview** to see:
   - Match score
   - Selected experiences
   - Keywords that will be added
   - Relevance scores
4. Click **Generate Resume** to create your customized resume
5. Download your tailored resume
6. Apply to the job!

### 5. Track Applications

- View all your past applications on the **Generate** page
- Download previously generated resumes
- See which resume was sent to which company

## 🧠 How It Works

### AI Model Usage

The application uses three different Gemini models optimally:

1. **Gemini 3 Pro** (Heavy Lifting)
   - Deep job description analysis
   - Extracting requirements, skills, and keywords
   - Understanding company culture and role focus

2. **Gemini 2.5 Flash** (Medium Tasks)
   - Ranking experiences by relevance
   - Experience validation and suggestions
   - Auto-generating experience descriptions

3. **Gemini 2.5 Lite** (Light Tasks)
   - Keyword optimization in bullet points
   - Minor text modifications
   - Quick formatting tasks

### Resume Customization Process

1. **Job Analysis**: AI analyzes the job description to extract key requirements
2. **Experience Ranking**: Your experiences are scored and ranked by relevance
3. **Selection**: Top 6-8 most relevant experiences are selected
4. **Keyword Optimization**: Bullet points are subtly enhanced with relevant keywords
5. **Document Generation**: Your base resume is cloned and modified
6. **Storage**: The customized resume and application details are saved

## 🗂️ Project Structure

```
resume_tools/
├── backend/
│   ├── server.js                 # Express server entry point
│   ├── config/
│   │   └── db.js                 # SQLite database setup
│   ├── middleware/
│   │   └── auth.js               # JWT authentication middleware
│   ├── routes/
│   │   ├── auth.js               # Authentication endpoints
│   │   ├── experiences.js        # Experience CRUD endpoints
│   │   ├── resumes.js            # Resume management endpoints
│   │   └── generate.js           # Resume generation endpoints
│   ├── services/
│   │   ├── geminiService.js      # Gemini AI integration
│   │   ├── resumeOptimizer.js    # Resume optimization logic
│   │   └── resumeGenerator.js    # DOCX generation logic
│   └── utils/
│       └── docxHandler.js        # DOCX file manipulation
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Auth/             # Login, Register components
│   │   │   ├── Layout/           # Header, Layout components
│   │   │   └── Experience/       # Experience modal component
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx     # Dashboard page
│   │   │   ├── Experiences.jsx   # Experience management page
│   │   │   ├── Resumes.jsx       # Resume management page
│   │   │   └── Generate.jsx      # Resume generation page
│   │   ├── utils/
│   │   │   ├── api.js            # API client with axios
│   │   │   └── auth.js           # Auth helper functions
│   │   ├── App.jsx               # Main app component with routing
│   │   └── index.css             # Tailwind CSS styles
│   ├── package.json
│   └── vite.config.js
├── uploads/                      # Generated resume files (gitignored)
├── data/                         # SQLite database (gitignored)
├── package.json
├── .env.example
└── README.md
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile

### Experiences
- `GET /api/experiences` - Get all experiences
- `GET /api/experiences/:id` - Get experience by ID
- `POST /api/experiences` - Create experience
- `PUT /api/experiences/:id` - Update experience
- `DELETE /api/experiences/:id` - Delete experience
- `GET /api/experiences/type/:type` - Get experiences by type

### Resumes
- `GET /api/resumes` - Get all resumes
- `POST /api/resumes/upload` - Upload resume
- `GET /api/resumes/:id/download` - Download resume
- `DELETE /api/resumes/:id` - Delete resume
- `PUT /api/resumes/:id/set-template` - Set as base template
- `GET /api/resumes/template/base` - Get base template

### Generation
- `POST /api/generate/preview` - Preview optimization
- `POST /api/generate/resume` - Generate customized resume
- `GET /api/generate/applications` - Get all applications
- `GET /api/generate/applications/:id` - Get application by ID
- `DELETE /api/generate/applications/:id` - Delete application
- `GET /api/generate/experience/:id/suggestions` - Get AI suggestions
- `POST /api/generate/experience/auto` - Auto-generate experience

## 🗄️ Database Schema

### Users
- `id`, `email`, `password_hash`, `name`, `github_url`, `linkedin_url`, `created_at`

### Experiences
- `id`, `user_id`, `type`, `title`, `company`, `description`, `bullets` (JSON), `skills` (JSON), `start_date`, `end_date`, `is_validated`, `created_at`

### Resumes
- `id`, `user_id`, `file_path`, `original_filename`, `is_base_template`, `created_at`

### Job Applications
- `id`, `user_id`, `job_title`, `company`, `job_description`, `generated_resume_id`, `created_at`

## 🎨 Technology Stack

**Frontend:**
- React 18 with Vite
- React Router for navigation
- Tailwind CSS for styling
- Axios for API calls
- React Hook Form for form handling
- Lucide React for icons

**Backend:**
- Node.js with Express
- SQLite3 with better-sqlite3
- JWT for authentication
- Multer for file uploads
- Docxtemplater + PizZip for DOCX manipulation
- Google Generative AI SDK for Gemini

## 🔒 Security Notes

- Passwords are hashed using bcrypt
- JWT tokens expire after 7 days
- File uploads are validated and restricted to .docx/.doc
- SQL injection protection via parameterized queries
- CORS configured for frontend origin

## 🐛 Troubleshooting

### Backend won't start
- Ensure all dependencies are installed: `npm install`
- Check that port 5000 is not in use
- Verify `.env` file exists with required variables

### Frontend won't start
- Navigate to client directory: `cd client`
- Install dependencies: `npm install`
- Check that port 5173 is not in use

### AI features not working
- Verify `GEMINI_API_KEY` is set in `.env`
- Check your Gemini API quota/limits
- Ensure you have internet connection

### Resume generation fails
- Ensure you have uploaded a base resume template
- Check that you have validated experiences
- Verify the base resume is a valid .docx file

### File uploads failing
- Check that `uploads/` directory exists and is writable
- Ensure file size is under 10MB
- Only .docx and .doc files are supported

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues, questions, or suggestions, please open an issue on GitHub.

---

**Built with ❤️ using React, Node.js, and Google Gemini AI**


