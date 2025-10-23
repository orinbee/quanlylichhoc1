import React, { useState, useEffect } from 'react';
import { Note, Priority } from '../types';

interface NoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (note: Note) => void;
  noteToEdit: Note | null;
  scheduleContext: { dayOfWeek: string; session: 'morning' | 'afternoon'; subject: string; period: string; } | null;
}

const NoteModal: React.FC<NoteModalProps> = ({ isOpen, onClose, onSave, noteToEdit, scheduleContext }) => {
  const [taskName, setTaskName] = useState('');
  const [description, setDescription] = useState('');
  const [time, setTime] = useState('08:00');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);

  const context = noteToEdit ?? scheduleContext;

  useEffect(() => {
    if (isOpen) {
        setTaskName(noteToEdit?.taskName || '');
        setDescription(noteToEdit?.description || '');
        setPriority(noteToEdit?.priority || Priority.Medium);
        setTime(noteToEdit?.time || '08:00');
    }
  }, [noteToEdit, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!context) return; // Should not happen if modal is open correctly

    const newNote: Note = {
      id: noteToEdit ? noteToEdit.id : new Date().toISOString(),
      dayOfWeek: context.dayOfWeek,
      session: context.session,
      subject: context.subject,
      period: context.period,
      time,
      taskName,
      description,
      priority,
      completed: noteToEdit ? noteToEdit.completed : false,
      completionDate: noteToEdit ? noteToEdit.completionDate : null,
    };
    onSave(newNote);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md m-4">
        <h2 className="text-2xl font-bold mb-1 text-gray-800 dark:text-white">{noteToEdit ? 'Chỉnh sửa Ghi chú' : 'Thêm Ghi chú mới'}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Cho môn: <span className="font-semibold">{context?.subject}</span> ({context?.dayOfWeek}, {context?.period})
        </p>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="taskName">Tên công việc</label>
            <input
              id="taskName"
              type="text"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="description">Mô tả</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-4 mb-6">
             <div>
              <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="time">Giờ thực hiện</label>
              <input
                id="time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                required
              />
            </div>
            <div>
                <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="priority">Độ ưu tiên</label>
                <select
                  id="priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                >
                  <option value={Priority.High}>Cao</option>
                  <option value={Priority.Medium}>Trung bình</option>
                  <option value={Priority.Low}>Thấp</option>
                </select>
            </div>
          </div>
         
          <div className="flex justify-end gap-4">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-lg">Hủy</button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">{noteToEdit ? 'Lưu thay đổi' : 'Thêm'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NoteModal;