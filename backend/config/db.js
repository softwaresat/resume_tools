import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Ensure data directory exists
const dataDir = join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DATABASE_PATH || join(dataDir, 'resume_tools.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema
const initDatabase = () => {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      full_name TEXT,
      phone TEXT,
      location TEXT,
      github_url TEXT,
      linkedin_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Experiences table
  db.exec(`
    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('project', 'internship', 'role')),
      title TEXT NOT NULL,
      company TEXT,
      description TEXT,
      bullets TEXT NOT NULL,
      skills TEXT,
      start_date TEXT,
      end_date TEXT,
      is_validated BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Resumes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      is_base_template BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Job applications table
  db.exec(`
    CREATE TABLE IF NOT EXISTS job_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      job_title TEXT NOT NULL,
      company TEXT NOT NULL,
      job_description TEXT NOT NULL,
      generated_resume_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (generated_resume_id) REFERENCES resumes(id) ON DELETE SET NULL
    )
  `);

  // Migrations for job_applications table
  const addColumnIfNotExists = (table, column, definition) => {
    try {
      const tableInfo = db.prepare(`PRAGMA table_info(${table})`).all();
      const columnExists = tableInfo.some(col => col.name === column);
      
      if (!columnExists) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
        console.log(`✅ Added column ${column} to ${table}`);
      }
    } catch (error) {
      console.error(`Error adding column ${column}:`, error);
    }
  };

  // Add new columns for application tracking
  addColumnIfNotExists('job_applications', 'status', "TEXT DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'rejected', 'offer_received'))");
  addColumnIfNotExists('job_applications', 'job_url', 'TEXT');
  addColumnIfNotExists('job_applications', 'deleted_at', 'DATETIME');

  console.log('✅ Database schema initialized');
};

initDatabase();

export default db;

