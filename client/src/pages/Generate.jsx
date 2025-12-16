import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Sparkles, Download, Eye, Loader2, CheckCircle, FileText } from 'lucide-react';
import { generate, resumes as resumesApi } from '../utils/api';

export default function Generate() {
  const { register, handleSubmit, formState: { errors }, reset } = useForm();
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [generatedResume, setGeneratedResume] = useState(null);
  const [applications, setApplications] = useState([]);
  const [hasBaseTemplate, setHasBaseTemplate] = useState(false);
  const [minRoles, setMinRoles] = useState(2);
  const [minProjects, setMinProjects] = useState(3);
  const [maxTotal, setMaxTotal] = useState(5);
  const [selectedExperiences, setSelectedExperiences] = useState([]);

  useEffect(() => {
    checkBaseTemplate();
    loadApplications();
  }, []);

  const checkBaseTemplate = async () => {
    try {
      await resumesApi.getBaseTemplate();
      setHasBaseTemplate(true);
    } catch (error) {
      setHasBaseTemplate(false);
    }
  };

  const loadApplications = async () => {
    try {
      const response = await generate.getApplications();
      setApplications(response.data.applications);
    } catch (error) {
      console.error('Error loading applications:', error);
    }
  };

  const handlePreview = async (data) => {
    try {
      setPreviewLoading(true);
      setPreview(null);
      const payload = {
        ...data,
        options: { minRoles, minProjects, maxTotal }
      };
      const response = await generate.previewOptimization(payload);
      setPreview(response.data);
    } catch (error) {
      console.error('Error previewing:', error);
      alert(error.response?.data?.error || 'Failed to generate preview');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleGenerate = async (data) => {
    if (selectedExperiences.length === 0) {
      alert('Please select at least one experience from the preview below');
      return;
    }

    try {
      setLoading(true);
      setGeneratedResume(null);
      const payload = {
        ...data,
        selectedExperiences: selectedExperiences.map((exp, idx) => ({
          id: exp.id,
          order: idx
        }))
      };
      const response = await generate.generateResume(payload);
      setGeneratedResume(response.data);
      
      // Reload applications
      await loadApplications();
      
      // Show appropriate message based on generation method
      if (response.data.method === 'ats_template') {
        alert(`✅ Professional resume generated successfully!\n\n${response.data.replacementsCount} experiences included.\nCheck Recent Applications to download.`);
      } else if (response.data.placeholdersApplied) {
        alert(`✅ Resume generated successfully with ${response.data.replacementsCount} modifications! Check Recent Applications to download.`);
      } else {
        alert('⚠️ Resume cloned but NOT modified!\n\nConsider using the ATS template option instead.');
      }
      
      reset();
      setPreview(null);
    } catch (error) {
      console.error('Error generating:', error);
      alert(error.response?.data?.error || 'Failed to generate resume');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadApplication = async (id, filename) => {
    try {
      const response = await resumesApi.download(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error downloading:', error);
      alert('Failed to download resume');
    }
  };

  const handleDeleteApplication = async (id) => {
    if (!confirm('Are you sure you want to delete this application? This cannot be undone.')) {
      return;
    }

    try {
      await generate.deleteApplication(id);
      alert('Application deleted successfully!');
      await loadApplications();
    } catch (error) {
      console.error('Error deleting:', error);
      alert('Failed to delete application');
    }
  };

  const handleRegenerateResume = async (id) => {
    if (!confirm('Regenerate this resume with current experiences and settings?')) {
      return;
    }

    try {
      setLoading(true);
      const response = await generate.regenerateResume(id, { minRoles, minProjects, maxTotal });
      alert(`✅ Resume regenerated successfully with ${response.data.replacementsCount} experiences!`);
      await loadApplications();
    } catch (error) {
      console.error('Error regenerating:', error);
      alert('Failed to regenerate resume');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Generate Customized Resume</h1>
        <p className="text-gray-600 mt-2">
          AI-powered resume customization for specific job applications
        </p>
      </div>

      {!hasBaseTemplate && (
        <div className="card mb-6 bg-yellow-50 border-yellow-200">
          <div className="flex items-start space-x-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <h3 className="font-semibold text-yellow-900 mb-1">Base Template Required</h3>
              <p className="text-sm text-yellow-800">
                Please upload a base resume template in the{' '}
                <a href="/resumes" className="font-semibold underline">
                  Resumes section
                </a>{' '}
                before generating customized resumes.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <div className="card">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Resume Generation Settings</h2>
            
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="useATSTemplate"
                  checked={true}
                  disabled
                  className="w-4 h-4"
                />
                <label htmlFor="useATSTemplate" className="text-sm font-medium text-blue-900">
                  ✨ Use Clean ATS Template (Recommended)
                </label>
              </div>
              <p className="text-xs text-blue-700 ml-6">
                Generates a professional, ATS-optimized resume from scratch using your data. No need for placeholders or base templates!
              </p>
            </div>
            
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-2">Experience Selection Settings</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Min Roles</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={minRoles}
                    onChange={(e) => setMinRoles(parseInt(e.target.value))}
                    className="input text-sm py-1"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Min Projects</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={minProjects}
                    onChange={(e) => setMinProjects(parseInt(e.target.value))}
                    className="input text-sm py-1"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Max Total</label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={maxTotal}
                    onChange={(e) => setMaxTotal(parseInt(e.target.value))}
                    className="input text-sm py-1"
                  />
                </div>
              </div>
            </div>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Job Details</h3>
            
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., Software Engineer"
                  {...register('jobTitle', { required: 'Job title is required' })}
                />
                {errors.jobTitle && (
                  <p className="mt-1 text-sm text-red-600">{errors.jobTitle.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Company <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., Google"
                  {...register('company', { required: 'Company is required' })}
                />
                {errors.company && (
                  <p className="mt-1 text-sm text-red-600">{errors.company.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  className="input"
                  rows="10"
                  placeholder="Paste the full job description here..."
                  {...register('jobDescription', { required: 'Job description is required' })}
                />
                {errors.jobDescription && (
                  <p className="mt-1 text-sm text-red-600">{errors.jobDescription.message}</p>
                )}
              </div>

              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={handleSubmit(handlePreview)}
                  className="btn btn-outline flex-1 flex items-center justify-center space-x-2"
                  disabled={previewLoading || loading}
                >
                  {previewLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" />
                      <span>Preview</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSubmit(handleGenerate)}
                  className="btn btn-primary flex-1 flex items-center justify-center space-x-2"
                  disabled={loading || previewLoading || !hasBaseTemplate}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate Resume</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div>
          {preview && (
            <div className="card">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Optimization Preview</h2>
              
              <div className="space-y-4">
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h3 className="font-semibold text-green-900 mb-2">Match Score</h3>
                  <div className="text-3xl font-bold text-green-700">
                    {preview.matchScore?.score || 0}%
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Top Keywords</h3>
                  <div className="flex flex-wrap gap-2">
                    {preview.summary?.topKeywords?.slice(0, 8).map((keyword, idx) => (
                      <span key={idx} className="badge badge-primary">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">
                    Selected Experiences ({preview.selectedExperiences?.length || 0})
                  </h3>
                  <div className="space-y-2">
                    {preview.selectedExperiences?.slice(0, 5).map((exp) => (
                      <div key={exp.id} className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm">{exp.title}</span>
                          <span className="badge badge-success">{exp.relevanceScore}%</span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1">{exp.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {generatedResume && (
            <div className="card bg-green-50 border-green-200 mb-6">
              <div className="flex items-start space-x-3">
                <CheckCircle className="h-6 w-6 text-green-600 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-green-900 mb-2">Resume Generated!</h3>
                  <p className="text-sm text-green-800 mb-3">
                    Your customized resume has been created successfully.
                  </p>
                  <button
                    onClick={() => handleDownloadApplication(
                      generatedResume.resumeId,
                      generatedResume.filename
                    )}
                    className="btn btn-primary text-sm flex items-center space-x-2"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Resume</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Application History</h2>
        {applications.length === 0 ? (
          <div className="card text-center py-8 text-gray-500">
            <FileText className="h-12 w-12 mx-auto mb-3 text-gray-400" />
            <p>No applications yet</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {applications.map((app) => (
              <div key={app.id} className="card hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{app.job_title}</h3>
                    <p className="text-gray-600">{app.company}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(app.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  {app.generated_resume_id && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRegenerateResume(app.id)}
                        className="btn btn-secondary flex items-center space-x-2"
                        title="Regenerate with current settings"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDownloadApplication(
                          app.generated_resume_id,
                          app.original_filename || `Resume_${app.company}_${app.job_title}.docx`
                        )}
                        className="btn btn-primary flex items-center space-x-2"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download</span>
                      </button>
                      <button
                        onClick={() => handleDeleteApplication(app.id)}
                        className="btn bg-red-600 hover:bg-red-700 text-white px-3"
                        title="Delete application"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
