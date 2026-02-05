import { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

function SortableExperienceItem({ experience, isSelected, onToggle }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: experience.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-4 border rounded-lg mb-2 ${
        isSelected ? 'bg-primary-50 border-primary-300' : 'bg-white border-gray-200'
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(experience.id)}
          className="mt-1 w-4 h-4"
        />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-gray-900">{experience.title}</h4>
            <span className={`badge ${
              experience.relevanceScore >= 80 ? 'badge-success' :
              experience.relevanceScore >= 60 ? 'badge-primary' :
              'badge-secondary'
            }`}>
              {experience.relevanceScore}%
            </span>
            <span className="badge badge-outline text-xs">
              {experience.type}
            </span>
          </div>
          {experience.company && (
            <p className="text-sm text-gray-600">{experience.company}</p>
          )}
          <p className="text-xs text-gray-500 mt-1">{experience.reasoning}</p>
        </div>
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600"
        >
          <GripVertical className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

export default function ExperienceSelector({ rankedExperiences, onSelectionChange }) {
  const [experiences, setExperiences] = useState(rankedExperiences);
  const [selectedIds, setSelectedIds] = useState(
    new Set(rankedExperiences.slice(0, 5).map(exp => exp.id))
  );

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setExperiences((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Notify parent of changes
        const selected = newOrder.filter(exp => selectedIds.has(exp.id));
        onSelectionChange(selected);
        
        return newOrder;
      });
    }
  };

  const handleToggle = (id) => {
    const newSelectedIds = new Set(selectedIds);
    if (newSelectedIds.has(id)) {
      newSelectedIds.delete(id);
    } else {
      newSelectedIds.add(id);
    }
    setSelectedIds(newSelectedIds);

    // Notify parent
    const selected = experiences.filter(exp => newSelectedIds.has(exp.id));
    onSelectionChange(selected);
  };

  const handleSelectAll = () => {
    const allIds = new Set(experiences.map(exp => exp.id));
    setSelectedIds(allIds);
    onSelectionChange(experiences);
  };

  const handleClearAll = () => {
    setSelectedIds(new Set());
    onSelectionChange([]);
  };

  const handleTopN = (n) => {
    const topIds = new Set(experiences.slice(0, n).map(exp => exp.id));
    setSelectedIds(topIds);
    onSelectionChange(experiences.slice(0, n));
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Select & Reorder Experiences
          </h3>
          <p className="text-sm text-gray-600">
            {selectedIds.size} selected • AI ranked by relevance
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleTopN(3)}
            className="btn btn-outline btn-sm"
          >
            Top 3
          </button>
          <button
            onClick={() => handleTopN(5)}
            className="btn btn-outline btn-sm"
          >
            Top 5
          </button>
          <button
            onClick={handleSelectAll}
            className="btn btn-outline btn-sm"
          >
            All
          </button>
          <button
            onClick={handleClearAll}
            className="btn btn-outline btn-sm"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
        💡 <strong>Tip:</strong> Check experiences to include, drag to reorder. Top experiences appear first on your resume.
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={experiences.map(exp => exp.id)}
          strategy={verticalListSortingStrategy}
        >
          {experiences.map((experience) => (
            <SortableExperienceItem
              key={experience.id}
              experience={experience}
              isSelected={selectedIds.has(experience.id)}
              onToggle={handleToggle}
            />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}



