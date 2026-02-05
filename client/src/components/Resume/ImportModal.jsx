import { useState } from 'react';
import { X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';

export default function ImportModal({ resumeId, onClose, onImportComplete }) {
  const [loading, setLoading] = useState(false);
  const [experiences, setExperiences] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [importing, setImporting] = useState(false);

  const handleParse = async () => {
    try {
      setLoading(true);
      const response = await fetch(`http://localhost:5000/api/resumes/${resumeId}/parse`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to parse resume');
      }

      const data = await response.json();
      setExperiences(data.experiences);
      
      // Select all non-duplicates by default
      const nonDuplicates = data.experiences
        .map((exp, idx) => !exp.isDuplicate ? idx : null)
        .filter(idx => idx !== null);
      setSelectedIds(new Set(nonDuplicates));
    } catch (error) {
      console.error('Parse error:', error);
      alert('Failed to parse resume. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (index) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedIds(newSelected);
  };

  const handleImport = async () => {
    try {
      setImporting(true);
      const selectedExperiences = experiences
        .filter((_, idx) => selectedIds.has(idx))
        .map(({ isDuplicate, ...exp }) => exp); // Remove isDuplicate flag

      const response = await fetch(`http://localhost:5000/api/resumes/${resumeId}/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ experiences: selectedExperiences })
      });

      if (!response.ok) {
        throw new Error('Failed to import experiences');
      }

      const data = await response.json();
      alert(data.message);
      onImportComplete();
    } catch (error) {
      console.error('Import error:', error);
      alert('Failed to import experiences. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900">Import Experiences from Resume</h2>
          <button onClick={() => onClose()} className="text-gray-500 hover:text-gray-700">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-6">
          {!experiences ? (
            <div className="text-center py-12">
              <p className="text-gray-600 mb-4">
                Click the button below to analyze your resume and extract experiences using AI.
              </p>
              <button
                onClick={handleParse}
                disabled={loading}
                className="btn btn-primary flex items-center space-x-2 mx-auto"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing Resume...</span>
                  </>
                ) : (
                  <span>Extract Experiences</span>
                )}
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-900">
                  Found <strong>{experiences.length}</strong> experiences.{' '}
                  {experiences.filter(e => e.isDuplicate).length > 0 && (
                    <span className="text-yellow-700">
                      {experiences.filter(e => e.isDuplicate).length} duplicates detected.
                    </span>
                  )}
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  Review and select which experiences to import. Non-duplicates are selected by default.
                </p>
              </div>

              <div className="space-y-3 mb-6 max-h-96 overflow-y-auto">
                {experiences.map((exp, idx) => (
                  <div
                    key={idx}
                    className={`border rounded-lg p-4 ${
                      exp.isDuplicate ? 'border-yellow-300 bg-yellow-50' : 'border-gray-200'
                    } ${
                      selectedIds.has(idx) ? 'ring-2 ring-primary-500' : ''
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(idx)}
                        onChange={() => toggleSelection(idx)}
                        className="mt-1 h-4 w-4 text-primary-600 rounded"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className={`badge ${
                            exp.type === 'project' ? 'bg-purple-100 text-purple-800' :
                            exp.type === 'internship' ? 'bg-blue-100 text-blue-800' :
                            'bg-green-100 text-green-800'
                          }`}>
                            {exp.type}
                          </span>
                          {exp.isDuplicate && (
                            <span className="badge bg-yellow-100 text-yellow-800 flex items-center space-x-1">
                              <AlertCircle className="h-3 w-3" />
                              <span>Duplicate</span>
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900">{exp.title}</h3>
                        {exp.company && (
                          <p className="text-sm text-gray-600">{exp.company}</p>
                        )}
                        {exp.start_date && (
                          <p className="text-xs text-gray-500">
                            {exp.start_date} - {exp.end_date || 'Present'}
                          </p>
                        )}
                        <div className="mt-2">
                          <p className="text-sm text-gray-700">{exp.description}</p>
                          <ul className="mt-2 space-y-1">
                            {exp.bullets.slice(0, 2).map((bullet, bidx) => (
                              <li key={bidx} className="text-xs text-gray-600 flex items-start">
                                <span className="mr-1">•</span>
                                <span>{bullet}</span>
                              </li>
                            ))}
                            {exp.bullets.length > 2 && (
                              <li className="text-xs text-gray-500 italic">
                                +{exp.bullets.length - 2} more bullets...
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  {selectedIds.size} experiences selected
                </p>
                <div className="flex space-x-3">
                  <button
                    onClick={() => onClose()}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={importing || selectedIds.size === 0}
                    className="btn btn-primary flex items-center space-x-2"
                  >
                    {importing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Importing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4" />
                        <span>Import Selected ({selectedIds.size})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}



