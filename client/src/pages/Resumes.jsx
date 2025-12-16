import { useEffect, useState } from 'react';
import { Upload, Download, Trash2, FileText, Star, StarOff, Import } from 'lucide-react';
import { resumes } from '../utils/api';
import ImportModal from '../components/Resume/ImportModal';

export default function Resumes() {
  const [resumeList, setResumeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState(null);

  useEffect(() => {
    loadResumes();
  }, []);

  const loadResumes = async () => {
    try {
      const response = await resumes.getAll();
      setResumeList(response.data.resumes);
    } catch (error) {
      console.error('Error loading resumes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.docx') && !file.name.endsWith('.doc')) {
      alert('Please upload a .docx or .doc file');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('is_base_template', 'false');

      await resumes.upload(formData);
      loadResumes();
    } catch (error) {
      console.error('Error uploading resume:', error);
      alert('Failed to upload resume');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleSetTemplate = async (id) => {
    try {
      await resumes.setTemplate(id);
      loadResumes();
    } catch (error) {
      console.error('Error setting template:', error);
      alert('Failed to set base template');
    }
  };

  const handleDownload = async (id, filename) => {
    try {
      const response = await resumes.download(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error downloading resume:', error);
      alert('Failed to download resume');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this resume?')) return;

    try {
      await resumes.delete(id);
      setResumeList(prev => prev.filter(r => r.id !== id));
    } catch (error) {
      console.error('Error deleting resume:', error);
      alert('Failed to delete resume');
    }
  };

  const handleImport = (id) => {
    setSelectedResumeId(id);
    setImportModalOpen(true);
  };

  const handleImportComplete = () => {
    setImportModalOpen(false);
    setSelectedResumeId(null);
    // Optionally navigate to experiences page
    alert('Experiences imported! Go to the Experiences page to review them.');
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
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Resumes</h1>
          <p className="text-gray-600 mt-1">Manage your resume templates and generated resumes</p>
        </div>
        <label className="btn btn-primary flex items-center space-x-2 cursor-pointer">
          <Upload className="h-4 w-4" />
          <span>{uploading ? 'Uploading...' : 'Upload Resume'}</span>
          <input
            type="file"
            accept=".doc,.docx"
            onChange={handleUpload}
            className="hidden"
            disabled={uploading}
          />
        </label>
      </div>

      {resumeList.length === 0 ? (
        <div className="card text-center py-12">
          <FileText className="h-16 w-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No resumes yet</h3>
          <p className="text-gray-600 mb-4">
            Upload your base resume template to get started
          </p>
          <label className="btn btn-primary cursor-pointer inline-flex items-center space-x-2">
            <Upload className="h-4 w-4" />
            <span>Upload Resume</span>
            <input
              type="file"
              accept=".doc,.docx"
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <>
          <div className="card mb-4 bg-blue-50 border-blue-200">
            <div className="flex items-start space-x-3">
              <Star className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-blue-900 mb-1">About Base Template</h3>
                <p className="text-sm text-blue-800">
                  Your base template is used as the starting point for generating customized resumes. 
                  Click the star icon to set a resume as your base template.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4">
            {resumeList.map((resume) => (
              <div
                key={resume.id}
                className={`card hover:shadow-lg transition-shadow ${
                  resume.is_base_template ? 'border-2 border-primary-500' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    {resume.is_base_template ? (
                      <Star className="h-6 w-6 text-yellow-500 fill-current" />
                    ) : (
                      <FileText className="h-6 w-6 text-gray-400" />
                    )}
                    
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 flex items-center space-x-2">
                        <span>{resume.original_filename}</span>
                        {resume.is_base_template && (
                          <span className="badge badge-primary">Base Template</span>
                        )}
                      </h3>
                      <p className="text-sm text-gray-500">
                        Uploaded {new Date(resume.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleImport(resume.id)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      title="Import experiences from this resume"
                    >
                      <Import className="h-5 w-5" />
                    </button>
                    {!resume.is_base_template && (
                      <button
                        onClick={() => handleSetTemplate(resume.id)}
                        className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                        title="Set as base template"
                      >
                        <StarOff className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDownload(resume.id, resume.original_filename)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Download"
                    >
                      <Download className="h-5 w-5" />
                    </button>
                    {!resume.is_base_template && (
                      <button
                        onClick={() => handleDelete(resume.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {importModalOpen && (
        <ImportModal
          resumeId={selectedResumeId}
          onClose={() => setImportModalOpen(false)}
          onImportComplete={handleImportComplete}
        />
      )}
    </div>
  );
}
