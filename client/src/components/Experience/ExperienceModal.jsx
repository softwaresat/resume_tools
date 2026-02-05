import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { X, Plus, Trash2, Sparkles } from 'lucide-react';
import { experiences, generate } from '../../utils/api';

export default function ExperienceModal({ experience, onClose }) {
  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm({
    defaultValues: experience || {
      type: 'project',
      is_validated: false
    }
  });
  const [bullets, setBullets] = useState(experience?.bullets || ['']);
  const [skills, setSkills] = useState(experience?.skills || []);
  const [skillInput, setSkillInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const isEditing = !!experience;

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        ...data,
        bullets: bullets.filter(b => b.trim()),
        skills: skills.length > 0 ? skills : null
      };

      if (isEditing) {
        await experiences.update(experience.id, payload);
      } else {
        await experiences.create(payload);
      }

      onClose(true);
    } catch (error) {
      console.error('Error saving experience:', error);
      alert('Failed to save experience');
    } finally {
      setLoading(false);
    }
  };

  const addBullet = () => {
    setBullets([...bullets, '']);
  };

  const removeBullet = (index) => {
    setBullets(bullets.filter((_, i) => i !== index));
  };

  const updateBullet = (index, value) => {
    const newBullets = [...bullets];
    newBullets[index] = value;
    setBullets(newBullets);
  };

  const addSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const removeSkill = (skill) => {
    setSkills(skills.filter(s => s !== skill));
  };

  const handleAIGenerate = async () => {
    const title = watch('title');
    const type = watch('type');
    const company = watch('company');

    if (!title || !type) {
      alert('Please enter a title and select a type first');
      return;
    }

    try {
      setAiLoading(true);
      const response = await generate.autoGenerateExperience({
        title,
        type,
        company,
        skills: skills.length > 0 ? skills : null
      });

      if (response.data.description) {
        setValue('description', response.data.description);
      }

      if (response.data.bullets && response.data.bullets.length > 0) {
        setBullets(response.data.bullets);
      }
    } catch (error) {
      console.error('Error generating with AI:', error);
      alert('Failed to generate content with AI');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900">
            {isEditing ? 'Edit Experience' : 'Add Experience'}
          </h2>
          <button onClick={() => onClose(false)} className="text-gray-500 hover:text-gray-700">
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Type <span className="text-red-500">*</span>
            </label>
            <select className="input" {...register('type', { required: 'Type is required' })}>
              <option value="project">Project</option>
              <option value="internship">Internship</option>
              <option value="role">Role</option>
            </select>
            {errors.type && (
              <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              className="input"
              {...register('title', { required: 'Title is required' })}
            />
            {errors.title && (
              <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Company / Organization
            </label>
            <input type="text" className="input" {...register('company')} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input type="text" className="input" placeholder="e.g., Jan 2023" {...register('start_date')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input type="text" className="input" placeholder="e.g., Dec 2023 or Present" {...register('end_date')} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              className="input"
              rows="3"
              {...register('description')}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Key Achievements / Bullet Points <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAIGenerate}
                disabled={aiLoading}
                className="btn btn-outline text-sm flex items-center space-x-1"
              >
                <Sparkles className="h-4 w-4" />
                <span>{aiLoading ? 'Generating...' : 'AI Generate'}</span>
              </button>
            </div>
            <div className="space-y-2">
              {bullets.map((bullet, index) => (
                <div key={index} className="flex space-x-2">
                  <input
                    type="text"
                    className="input flex-1"
                    value={bullet}
                    onChange={(e) => updateBullet(index, e.target.value)}
                    placeholder="Describe your achievement or responsibility"
                  />
                  <button
                    type="button"
                    onClick={() => removeBullet(index)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addBullet}
              className="mt-2 text-primary-600 hover:text-primary-700 text-sm font-medium flex items-center space-x-1"
            >
              <Plus className="h-4 w-4" />
              <span>Add Bullet Point</span>
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Skills / Technologies
            </label>
            <div className="flex space-x-2 mb-2">
              <input
                type="text"
                className="input flex-1"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Add a skill and press Enter"
              />
              <button
                type="button"
                onClick={addSkill}
                className="btn btn-secondary"
              >
                Add
              </button>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="badge bg-primary-100 text-primary-800 flex items-center space-x-1"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      className="hover:text-primary-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="is_validated"
              className="h-4 w-4 text-primary-600 rounded"
              {...register('is_validated')}
            />
            <label htmlFor="is_validated" className="ml-2 text-sm text-gray-700">
              Mark as validated (AI-reviewed and user-approved)
            </label>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => onClose(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : (isEditing ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}



