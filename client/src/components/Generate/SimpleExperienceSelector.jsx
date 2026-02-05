import { useState } from 'react';
import { GripVertical } from 'lucide-react';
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

function SortableItem({ experience, isSelected, onToggle }) {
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
      className={`p-3 border rounded-lg mb-2 ${
        isSelected ? 'bg-primary-50 border-primary-300' : 'bg-white border-gray-200'
      }`}
    >
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(experience.id)}
          className="w-4 h-4"
        />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-900">{experience.title}</span>
            <span className="badge badge-outline text-xs">{experience.type}</span>
          </div>
          {experience.company && (
            <p className="text-sm text-gray-600">{experience.company}</p>
          )}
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

export default function SimpleExperienceSelector({ experiences, onSelectionChange }) {
  const [items, setItems] = useState(experiences);
  const [selectedIds, setSelectedIds] = useState(new Set());

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.findIndex(item => item.id === active.id);
        const newIndex = items.findIndex(item => item.id === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Update parent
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

    // Update parent
    const selected = items.filter(exp => newSelectedIds.has(exp.id));
    onSelectionChange(selected);
  };

  const handleSelectAll = () => {
    const allIds = new Set(items.map(exp => exp.id));
    setSelectedIds(allIds);
    onSelectionChange(items);
  };

  const handleClearAll = () => {
    setSelectedIds(new Set());
    onSelectionChange([]);
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Select Experiences to Include
          </h3>
          <p className="text-sm text-gray-600">
            {selectedIds.size} selected • AI will add keywords automatically
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSelectAll}
            className="btn btn-outline btn-sm"
          >
            Select All
          </button>
          <button
            onClick={handleClearAll}
            className="btn btn-outline btn-sm"
          >
            Clear
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>No experiences found. Add some experiences first!</p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map(exp => exp.id)}
            strategy={verticalListSortingStrategy}
          >
            {items.map((experience) => (
              <SortableItem
                key={experience.id}
                experience={experience}
                isSelected={selectedIds.has(experience.id)}
                onToggle={handleToggle}
              />
            ))}
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}



