import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Briefcase, TrendingUp, Plus, User } from 'lucide-react';
import { experiences, generate, auth } from '../utils/api';

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalExperiences: 0,
    totalApplications: 0,
    recentApplications: []
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    location: '',
    github_url: '',
    linkedin_url: '',
    education: {
      degree: '',
      university: '',
      graduation: '',
      gpa: '',
      coursework: ''
    },
    skills: {
      languages: '',
      frameworks: '',
      certifications: '',
      humanLanguages: ''
    }
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [expResponse, appResponse, userResponse] = await Promise.all([
        experiences.getAll(),
        generate.getApplications(),
        auth.getProfile()
      ]);

      setStats({
        totalExperiences: expResponse.data.experiences.length,
        totalApplications: appResponse.data.applications.length,
        recentApplications: appResponse.data.applications.slice(0, 5)
      });
      
      setUser(userResponse.data);
      setProfileForm({
        full_name: userResponse.data.full_name || '',
        phone: userResponse.data.phone || '',
        location: userResponse.data.location || '',
        github_url: userResponse.data.github_url || '',
        linkedin_url: userResponse.data.linkedin_url || '',
        education: userResponse.data.education || {
          degree: '',
          university: '',
          graduation: '',
          gpa: '',
          coursework: ''
        },
        skills: userResponse.data.skills || {
          languages: '',
          frameworks: '',
          certifications: '',
          humanLanguages: ''
        }
      });
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await auth.updateProfile(profileForm);
      await loadData();
      setEditingProfile(false);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome back, {user?.full_name || user?.name || 'User'}!</p>
      </div>

      {/* Profile Card */}
      <div className="card mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary-100 p-3 rounded-full">
              <User className="h-6 w-6 text-primary-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Your Profile</h2>
              <p className="text-sm text-gray-600">Used for generating ATS-optimized resumes</p>
            </div>
          </div>
          <button
            onClick={() => setEditingProfile(!editingProfile)}
            className="text-primary-600 hover:text-primary-700 font-medium text-sm"
          >
            {editingProfile ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {editingProfile ? (
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="input"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="input"
                  placeholder="+1 (555) 123-4567"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  type="text"
                  value={profileForm.location}
                  onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                  className="input"
                  placeholder="San Francisco, CA"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">GitHub URL</label>
                <input
                  type="url"
                  value={profileForm.github_url}
                  onChange={(e) => setProfileForm({ ...profileForm, github_url: e.target.value })}
                  className="input"
                  placeholder="https://github.com/username"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn URL</label>
                <input
                  type="url"
                  value={profileForm.linkedin_url}
                  onChange={(e) => setProfileForm({ ...profileForm, linkedin_url: e.target.value })}
                  className="input"
                  placeholder="https://linkedin.com/in/username"
                />
              </div>
            </div>

            {/* Education Section */}
            <div className="mt-6 pt-6 border-t">
              <h4 className="text-md font-semibold text-gray-900 mb-3">Education</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Degree</label>
                  <input
                    type="text"
                    value={profileForm.education.degree}
                    onChange={(e) => setProfileForm({ ...profileForm, education: { ...profileForm.education, degree: e.target.value } })}
                    className="input"
                    placeholder="Bachelor of Science, Electrical and Computer Engineering"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">University</label>
                  <input
                    type="text"
                    value={profileForm.education.university}
                    onChange={(e) => setProfileForm({ ...profileForm, education: { ...profileForm.education, university: e.target.value } })}
                    className="input"
                    placeholder="The University of Texas at Austin"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Expected Graduation</label>
                  <input
                    type="text"
                    value={profileForm.education.graduation}
                    onChange={(e) => setProfileForm({ ...profileForm, education: { ...profileForm.education, graduation: e.target.value } })}
                    className="input"
                    placeholder="May 2028"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">GPA</label>
                  <input
                    type="text"
                    value={profileForm.education.gpa}
                    onChange={(e) => setProfileForm({ ...profileForm, education: { ...profileForm.education, gpa: e.target.value } })}
                    className="input"
                    placeholder="3.5/4.0"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Relevant Coursework</label>
                  <textarea
                    value={profileForm.education.coursework}
                    onChange={(e) => setProfileForm({ ...profileForm, education: { ...profileForm.education, coursework: e.target.value } })}
                    className="input"
                    rows="2"
                    placeholder="Data Structures & Algorithms (C/C++): Honors, Introduction to Computing, Circuit Theory: Honors"
                  />
                </div>
              </div>
            </div>

            {/* Skills Section */}
            <div className="mt-6 pt-6 border-t">
              <h4 className="text-md font-semibold text-gray-900 mb-3">Skills</h4>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Languages</label>
                  <input
                    type="text"
                    value={profileForm.skills.languages}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: { ...profileForm.skills, languages: e.target.value } })}
                    className="input"
                    placeholder="Python, Java, C/C#/C++, Assembly, SQL, JavaScript/HTML/CSS, TypeScript"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Frameworks & Technologies</label>
                  <input
                    type="text"
                    value={profileForm.skills.frameworks}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: { ...profileForm.skills, frameworks: e.target.value } })}
                    className="input"
                    placeholder="MongoDB, PyTorch, React Native, Node.js, Docker, Selenium, Unity, Git"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Certifications</label>
                  <input
                    type="text"
                    value={profileForm.skills.certifications}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: { ...profileForm.skills, certifications: e.target.value } })}
                    className="input"
                    placeholder="Information Technology Specialist: Java"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Human Languages</label>
                  <input
                    type="text"
                    value={profileForm.skills.humanLanguages}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: { ...profileForm.skills, humanLanguages: e.target.value } })}
                    className="input"
                    placeholder="Fluent in English and Hindi; Conversational in Spanish"
                  />
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-primary mt-6">
              Save Profile
            </button>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="font-medium text-gray-600">Email:</span>
              <span className="ml-2 text-gray-900">{user?.email}</span>
            </div>
            {user?.full_name && (
              <div>
                <span className="font-medium text-gray-600">Name:</span>
                <span className="ml-2 text-gray-900">{user.full_name}</span>
              </div>
            )}
            {user?.phone && (
              <div>
                <span className="font-medium text-gray-600">Phone:</span>
                <span className="ml-2 text-gray-900">{user.phone}</span>
              </div>
            )}
            {user?.location && (
              <div>
                <span className="font-medium text-gray-600">Location:</span>
                <span className="ml-2 text-gray-900">{user.location}</span>
              </div>
            )}
            {user?.github_url && (
              <div>
                <span className="font-medium text-gray-600">GitHub:</span>
                <a href={user.github_url} target="_blank" rel="noopener noreferrer" className="ml-2 text-primary-600 hover:underline">
                  {user.github_url}
                </a>
              </div>
            )}
            {user?.linkedin_url && (
              <div>
                <span className="font-medium text-gray-600">LinkedIn:</span>
                <a href={user.linkedin_url} target="_blank" rel="noopener noreferrer" className="ml-2 text-primary-600 hover:underline">
                  {user.linkedin_url}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Experiences</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalExperiences}</p>
            </div>
            <div className="bg-primary-100 p-3 rounded-lg">
              <Briefcase className="h-8 w-8 text-primary-600" />
            </div>
          </div>
          <Link to="/experiences" className="text-primary-600 hover:text-primary-700 text-sm font-medium mt-4 inline-block">
            Manage experiences →
          </Link>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Applications</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalApplications}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-lg">
              <FileText className="h-8 w-8 text-green-600" />
            </div>
          </div>
          <Link to="/generate" className="text-primary-600 hover:text-primary-700 text-sm font-medium mt-4 inline-block">
            View all →
          </Link>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Quick Action</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">Generate Resume</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-lg">
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
          </div>
          <Link to="/generate" className="btn btn-primary mt-4 w-full flex items-center justify-center space-x-2">
            <Plus className="h-4 w-4" />
            <span>New Application</span>
          </Link>
        </div>
      </div>

      <div className="card">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Applications</h2>
        {stats.recentApplications.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <FileText className="h-12 w-12 mx-auto mb-3 text-gray-400" />
            <p>No applications yet</p>
            <Link to="/generate" className="text-primary-600 hover:text-primary-700 font-medium mt-2 inline-block">
              Generate your first resume
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {stats.recentApplications.map((app) => (
              <div key={app.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                <div>
                  <h3 className="font-semibold text-gray-900">{app.job_title}</h3>
                  <p className="text-sm text-gray-600">{app.company}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">
                    {new Date(app.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

