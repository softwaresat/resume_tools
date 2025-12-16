import { useState } from 'react';
import { X, Github, Star, GitFork, Loader2, CheckCircle, Calendar } from 'lucide-react';
import { useForm } from 'react-hook-form';

export default function GitHubImportModal({ onClose, onImportComplete }) {
  const [loading, setLoading] = useState(false);
  const [repos, setRepos] = useState(null);
  const [selectedRepos, setSelectedRepos] = useState(new Set());
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(null);
  const [editingProject, setEditingProject] = useState(null);
  const [showForks, setShowForks] = useState(true);

  const { register, handleSubmit, reset, setValue } = useForm();

  const displayedRepos = repos ? repos.filter(r => showForks || !r.isFork) : [];

  const loadRepos = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:5000/api/github/repos', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to fetch repositories');
      }

      const data = await response.json();
      setRepos(data.repos);
    } catch (error) {
      console.error('Load repos error:', error);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (repoId) => {
    const newSelected = new Set(selectedRepos);
    if (newSelected.has(repoId)) {
      newSelected.delete(repoId);
    } else {
      newSelected.add(repoId);
    }
    setSelectedRepos(newSelected);
  };

  const handleAnalyze = async () => {
    try {
      setAnalyzing(true);
      const selectedRepoObjects = repos.filter(r => selectedRepos.has(r.id));

      const response = await fetch('http://localhost:5000/api/github/analyze-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ repos: selectedRepoObjects })
      });

      if (!response.ok) {
        throw new Error('Failed to analyze repositories');
      }

      const data = await response.json();
      setAnalyzed(data.analyses.filter(a => a.success));
      
      // Move to review step
    } catch (error) {
      console.error('Analyze error:', error);
      alert('Failed to analyze repositories');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleEditProject = (project) => {
    setEditingProject(project);
    reset({
      title: project.title,
      description: project.description,
      start_date: project.suggestedStartDate || '',
      end_date: project.suggestedEndDate || ''
    });
  };

  const handleSaveEdit = (data) => {
    const updatedAnalyzed = analyzed.map(p => 
      p.repoId === editingProject.repoId
        ? { ...p, ...data, edited: true }
        : p
    );
    setAnalyzed(updatedAnalyzed);
    setEditingProject(null);
  };

  const handleImportAll = async () => {
    try {
      const experiences = analyzed.map(a => ({
        type: 'project',
        title: a.title,
        company: null,
        description: a.description,
        bullets: a.bullets,
        skills: a.skills,
        start_date: a.start_date || a.suggestedStartDate,
        end_date: a.end_date || a.suggestedEndDate,
        is_validated: false
      }));

      const response = await fetch('http://localhost:5000/api/experiences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(experiences[0]) // Import first one as test
      });

      // Import all experiences
      for (const exp of experiences) {
        await fetch('http://localhost:5000/api/experiences', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify(exp)
        });
      }

      alert(`Successfully imported ${experiences.length} projects!`);
      onImportComplete();
    } catch (error) {
      console.error('Import error:', error);
      alert('Failed to import projects');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <Github className="h-6 w-6" />
            <h2 className="text-2xl font-bold text-gray-900">Import from GitHub</h2>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-6">
          {!repos ? (
            <div className="text-center py-12">
              <Github className="h-16 w-16 mx-auto text-gray-400 mb-4" />
              <p className="text-gray-600 mb-4">
                Load your GitHub repositories and select which projects to import
              </p>
              <button
                onClick={loadRepos}
                disabled={loading}
                className="btn btn-primary flex items-center space-x-2 mx-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading Repositories...</span>
                  </>
                ) : (
                  <>
                    <Github className="h-4 w-4" />
                    <span>Load My Repositories</span>
                  </>
                )}
              </button>
            </div>
          ) : !analyzed ? (
            <>
              <div className="mb-4">
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-3">
                  <p className="text-sm text-blue-900">
                    Found <strong>{repos.length}</strong> repositories 
                    ({repos.filter(r => r.isFork).length} forked). Select which projects to import.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="showForks"
                    checked={showForks}
                    onChange={(e) => setShowForks(e.target.checked)}
                    className="h-4 w-4 text-primary-600 rounded"
                  />
                  <label htmlFor="showForks" className="text-sm text-gray-700">
                    Show forked repositories ({repos.filter(r => r.isFork).length})
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 max-h-96 overflow-y-auto">
                {displayedRepos.map(repo => (
                  <div
                    key={repo.id}
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${
                      selectedRepos.has(repo.id)
                        ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200'
                        : 'border-gray-200 hover:border-primary-300'
                    }`}
                    onClick={() => toggleSelection(repo.id)}
                  >
                    <div className="flex items-start justify-between">
                      <input
                        type="checkbox"
                        checked={selectedRepos.has(repo.id)}
                        onChange={() => toggleSelection(repo.id)}
                        className="mt-1 h-4 w-4 text-primary-600 rounded"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="flex-1 ml-3">
                        <div className="flex items-center space-x-2">
                          <h3 className="font-semibold text-gray-900">{repo.name}</h3>
                          {repo.isFork && (
                            <span className="badge bg-gray-200 text-gray-700 text-xs">Fork</span>
                          )}
                        </div>
                        {repo.description && (
                          <p className="text-sm text-gray-600 mt-1">{repo.description}</p>
                        )}
                        {repo.isFork && repo.forkParent && (
                          <p className="text-xs text-gray-500 mt-1">Forked from {repo.forkParent}</p>
                        )}
                        <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                          {repo.language && (
                            <span className="badge bg-purple-100 text-purple-800">{repo.language}</span>
                          )}
                          <span className="flex items-center space-x-1">
                            <Star className="h-3 w-3" />
                            <span>{repo.stargazersCount}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <GitFork className="h-3 w-3" />
                            <span>{repo.forksCount}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  {selectedRepos.size} repositories selected
                </p>
                <div className="flex space-x-3">
                  <button onClick={onClose} className="btn btn-secondary">
                    Cancel
                  </button>
                  <button
                    onClick={handleAnalyze}
                    disabled={analyzing || selectedRepos.size === 0}
                    className="btn btn-primary flex items-center space-x-2"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing with AI...</span>
                      </>
                    ) : (
                      <>
                        <span>Analyze Selected ({selectedRepos.size})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-900">
                  ✨ AI analyzed <strong>{analyzed.length}</strong> projects. Review and edit before importing.
                </p>
              </div>

              <div className="space-y-4 mb-6 max-h-96 overflow-y-auto">
                {analyzed.map(project => (
                  <div key={project.repoId} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-900">{project.title}</h3>
                        <a 
                          href={project.repoUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline"
                        >
                          {project.repoName}
                        </a>
                      </div>
                      <button
                        onClick={() => handleEditProject(project)}
                        className="text-sm text-primary-600 hover:text-primary-700"
                      >
                        Edit
                      </button>
                    </div>
                    
                    {project.description && (
                      <p className="text-sm text-gray-700 mb-2">{project.description}</p>
                    )}
                    
                    <div className="mb-2">
                      <p className="text-xs text-gray-500 mb-1">Achievements:</p>
                      <ul className="space-y-1">
                        {project.bullets.map((bullet, idx) => (
                          <li key={idx} className="text-xs text-gray-600 flex items-start">
                            <span className="mr-1">•</span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <Calendar className="h-3 w-3" />
                      <span>{project.suggestedStartDate || 'Date unknown'} - {project.suggestedEndDate || 'Present'}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button onClick={() => setAnalyzed(null)} className="btn btn-secondary">
                  Back
                </button>
                <button
                  onClick={handleImportAll}
                  className="btn btn-primary flex items-center space-x-2"
                >
                  <CheckCircle className="h-4 w-4" />
                  <span>Import All ({analyzed.length})</span>
                </button>
              </div>
            </>
          )}

          {editingProject && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg max-w-2xl w-full p-6">
                <h3 className="text-xl font-bold mb-4">Edit Project Details</h3>
                <form onSubmit={handleSubmit(handleSaveEdit)} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                    <input type="text" className="input" {...register('title')} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea className="input" rows="3" {...register('description')} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                      <input type="text" className="input" placeholder="e.g. Jan 2023" {...register('start_date')} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                      <input type="text" className="input" placeholder="e.g. Present" {...register('end_date')} />
                    </div>
                  </div>
                  <div className="flex justify-end space-x-3">
                    <button type="button" onClick={() => setEditingProject(null)} className="btn btn-secondary">
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Save Changes
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

