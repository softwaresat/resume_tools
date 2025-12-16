import { useState, useEffect } from 'react';
import { Download, ExternalLink, Trash2 } from 'lucide-react';
import { generate, resumes } from '../utils/api';

const STATUS_OPTIONS = [
  { value: 'in_progress', label: 'In Progress', color: 'bg-blue-100 text-blue-800' },
  { value: 'rejected', label: 'Rejected', color: 'bg-red-100 text-red-800' },
  { value: 'offer_received', label: 'Offer Received', color: 'bg-green-100 text-green-800' }
];

const Applications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      console.log('Fetching applications...');
      const response = await generate.getApplications();
      console.log('Applications response:', response);
      console.log('Applications data:', response.data);
      setApplications(response.data.applications || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching applications:', err);
      console.error('Error details:', err.response?.data);
      setError(`Failed to load applications: ${err.response?.data?.error || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (appId, newStatus) => {
    try {
      await generate.updateApplicationStatus(appId, newStatus);
      // Update local state
      setApplications(applications.map(app => 
        app.id === appId ? { ...app, status: newStatus } : app
      ));
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update status');
    }
  };

  const handleDelete = async (appId) => {
    if (!confirm('Are you sure you want to delete this application?')) {
      return;
    }

    try {
      await generate.deleteApplication(appId);
      setApplications(applications.filter(app => app.id !== appId));
    } catch (err) {
      console.error('Error deleting application:', err);
      alert('Failed to delete application');
    }
  };

  const handleDownload = async (app) => {
    try {
      const response = await resumes.download(app.generated_resume_id);
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = app.original_filename || `resume_${app.company}_${app.job_title}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading resume:', err);
      alert('Failed to download resume');
    }
  };

  const getStatusColor = (status) => {
    const option = STATUS_OPTIONS.find(opt => opt.value === status);
    return option ? option.color : 'bg-gray-100 text-gray-800';
  };

  const getStatusLabel = (status) => {
    const option = STATUS_OPTIONS.find(opt => opt.value === status);
    return option ? option.label : status;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-500">Loading applications...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">My Applications</h1>
        <div className="text-sm text-gray-500">
          {applications.length} {applications.length === 1 ? 'application' : 'applications'}
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-500 mb-4">No applications yet</p>
          <a
            href="/generate"
            className="text-blue-600 hover:text-blue-800 font-medium"
          >
            Generate your first resume →
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-xl font-semibold text-gray-900">
                      {app.job_title}
                    </h3>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(app.status || 'in_progress')}`}>
                      {getStatusLabel(app.status || 'in_progress')}
                    </span>
                  </div>
                  
                  <p className="text-gray-600 mb-3">{app.company}</p>
                  
                  <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                    <span>Applied: {new Date(app.created_at).toLocaleDateString()}</span>
                    {app.job_url && (
                      <a
                        href={app.job_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                      >
                        <ExternalLink size={14} />
                        Job Posting
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="text-sm text-gray-600">Status:</label>
                    <select
                      value={app.status || 'in_progress'}
                      onChange={(e) => handleStatusChange(app.id, e.target.value)}
                      className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {STATUS_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {app.generated_resume_id && (
                    <button
                      onClick={() => handleDownload(app)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Download Resume"
                    >
                      <Download size={20} />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(app.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete Application"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Applications;

