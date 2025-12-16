import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Briefcase, TrendingUp, Plus } from 'lucide-react';
import { experiences, generate } from '../utils/api';

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalExperiences: 0,
    totalApplications: 0,
    recentApplications: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [expResponse, appResponse] = await Promise.all([
        experiences.getAll(),
        generate.getApplications()
      ]);

      setStats({
        totalExperiences: expResponse.data.experiences.length,
        totalApplications: appResponse.data.applications.length,
        recentApplications: appResponse.data.applications.slice(0, 5)
      });
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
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
        <p className="text-gray-600 mt-2">Welcome to your ATS resume customization tool</p>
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

