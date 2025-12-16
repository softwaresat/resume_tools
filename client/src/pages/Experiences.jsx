import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Briefcase, Code, Award, CheckCircle, XCircle, Github } from 'lucide-react';
import { experiences, generate } from '../utils/api';
import ExperienceModal from '../components/Experience/ExperienceModal';
import GitHubImportModal from '../components/GitHub/GitHubImportModal';

export default function Experiences() {
  const [experienceList, setExperienceList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingExp, setEditingExp] = useState(null);
  const [filter, setFilter] = useState('all');
  const [showGitHubModal, setShowGitHubModal] = useState(false);

  useEffect(() => {
    loadExperiences();
  }, []);

  const loadExperiences = async () => {
    try {
      const response = await experiences.getAll();
      setExperienceList(response.data.experiences);
    } catch (error) {
      console.error('Error loading experiences:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this experience?')) return;

    try {
      await experiences.delete(id);
      setExperienceList(prev => prev.filter(exp => exp.id !== id));
    } catch (error) {
      console.error('Error deleting experience:', error);
      alert('Failed to delete experience');
    }
  };

  const handleEdit = (exp) => {
    setEditingExp(exp);
    setShowModal(true);
  };

  const handleModalClose = (saved) => {
    setShowModal(false);
    setEditingExp(null);
    if (saved) {
      loadExperiences();
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'project': return <Code className="h-5 w-5" />;
      case 'internship': return <Briefcase className="h-5 w-5" />;
      case 'role': return <Award className="h-5 w-5" />;
      default: return <Briefcase className="h-5 w-5" />;
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'project': return 'bg-purple-100 text-purple-800';
      case 'internship': return 'bg-blue-100 text-blue-800';
      case 'role': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredExperiences = filter === 'all' 
    ? experienceList
    : experienceList.filter(exp => exp.type === filter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Experiences</h1>
          <p className="text-gray-600 mt-1">Manage your projects, internships, and roles</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowGitHubModal(true)}
            className="btn btn-outline flex items-center space-x-2"
          >
            <Github className="h-4 w-4" />
            <span>Import from GitHub</span>
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Add Experience</span>
          </button>
        </div>
      </div>

      <div className="flex space-x-2 mb-6">
        {['all', 'project', 'internship', 'role'].map(type => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === type
                ? 'bg-primary-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </button>
        ))}
      </div>

      {filteredExperiences.length === 0 ? (
        <div className="card text-center py-12">
          <Briefcase className="h-16 w-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No experiences yet</h3>
          <p className="text-gray-600 mb-4">
            Start by adding your projects, internships, or work experiences
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
          >
            Add Your First Experience
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredExperiences.map((exp) => (
            <div key={exp.id} className="card hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <span className={`${getTypeColor(exp.type)} badge flex items-center space-x-1`}>
                      {getTypeIcon(exp.type)}
                      <span>{exp.type}</span>
                    </span>
                    {exp.is_validated ? (
                      <span className="badge badge-success flex items-center space-x-1">
                        <CheckCircle className="h-3 w-3" />
                        <span>Validated</span>
                      </span>
                    ) : (
                      <span className="badge badge-warning flex items-center space-x-1">
                        <XCircle className="h-3 w-3" />
                        <span>Not Validated</span>
                      </span>
                    )}
                  </div>
                  
                  <h3 className="text-xl font-bold text-gray-900">{exp.title}</h3>
                  {exp.company && (
                    <p className="text-gray-600 font-medium">{exp.company}</p>
                  )}
                  <p className="text-sm text-gray-500 mt-1">
                    {exp.start_date || 'N/A'} - {exp.end_date || 'Present'}
                  </p>

                  {exp.description && (
                    <p className="text-gray-700 mt-3">{exp.description}</p>
                  )}

                  <div className="mt-3">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Key Achievements:</h4>
                    <ul className="space-y-1">
                      {exp.bullets.slice(0, 3).map((bullet, idx) => (
                        <li key={idx} className="text-sm text-gray-600 flex items-start">
                          <span className="mr-2">•</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                      {exp.bullets.length > 3 && (
                        <li className="text-sm text-gray-500 italic">
                          +{exp.bullets.length - 3} more...
                        </li>
                      )}
                    </ul>
                  </div>

                  {exp.skills && exp.skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {exp.skills.map((skill, idx) => (
                        <span key={idx} className="badge bg-gray-100 text-gray-700">
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex space-x-2 ml-4">
                  <button
                    onClick={() => handleEdit(exp)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(exp.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <ExperienceModal
          experience={editingExp}
          onClose={handleModalClose}
        />
      )}

      {showGitHubModal && (
        <GitHubImportModal
          onClose={() => setShowGitHubModal(false)}
          onImportComplete={() => {
            setShowGitHubModal(false);
            loadExperiences();
          }}
        />
      )}
    </div>
  );
}
