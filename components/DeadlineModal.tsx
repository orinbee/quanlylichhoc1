import React, { useState, useEffect } from 'react';
import { DeadlineTask, Priority, Recurrence } from '../types';

interface DeadlineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: DeadlineTask) => void;
  taskToEdit: DeadlineTask | null;
}

const DeadlineModal: React.FC<DeadlineModalProps> = ({ isOpen, onClose, onSave, taskToEdit }) => {
  const [taskName, setTaskName] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [creationDate, setCreationDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [recurrence, setRecurrence] = useState<Recurrence>(Recurrence.None);

  useEffect(() => {
    if (isOpen) {
        setTaskName(taskToEdit?.taskName || '');
        setSubject(taskToEdit?.subject || '');
        setDescription(taskToEdit?.description || '');
        setPriority(taskToEdit?.priority || Priority.Medium);
        setRecurrence(taskToEdit?.recurrence || Recurrence.None);
        
        // Handle creation date
        if (taskToEdit?.creationDate) {
            const date = new Date(taskToEdit.creationDate);
            const timezoneOffset = date.getTimezoneOffset() * 60000;
            const localDate = new Date(date.getTime() - timezoneOffset);
            setCreationDate(localDate.toISOString().split('T')[0]); // Format for 'date' input
        } else {
            const now = new Date();
            const timezoneOffset = now.getTimezoneOffset() * 60000;
            const localDate = new Date(now.getTime() - timezoneOffset);
            setCreationDate(localDate.toISOString().split('T')[0]);
        }

        // Handle due date
        if (taskToEdit?.dueDate) {
            const date = new Date(taskToEdit.dueDate);
            const timezoneOffset = date.getTimezoneOffset() * 60000;
            const localDate = new Date(date.getTime() - timezoneOffset);
            setDueDate(localDate.toISOString().slice(0, 16));
        } else {
             const now = new Date();
             now.setHours(23, 59); // Default to end of day
             const timezoneOffset = now.getTimezoneOffset() * 60000;
             const localDate = new Date(now.getTime() - timezoneOffset);
             setDueDate(localDate.toISOString().slice(0, 16));
        }
    }
  }, [taskToEdit, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskName || !subject || !dueDate) return;

    const newTask: DeadlineTask = {
      id: taskToEdit ? taskToEdit.id : new Date().toISOString(),
      taskName,
      subject,
      description,
      creationDate: new Date(creationDate).toISOString(),
      dueDate: new Date(dueDate).toISOString(),
      priority,
      recurrence,
      completed: taskToEdit ? taskToEdit.completed : false,
    };
    onSave(newTask);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md m-4">
        <h2 className="text-2xl font-bold mb-4 text-gray-800 dark:text-white">{taskToEdit ? 'Chỉnh sửa Hạn nộp' : 'Thêm Hạn nộp mới'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="taskName">Tên công việc</label>
            <input
              id="taskName"
              type="text"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
              required
            />
          </div>
           <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="subject">Môn học</label>
            <input
              id="subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="description">Mô tả</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
             <div>
              <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="creationDate">Ngày tạo</label>
              <input
                id="creationDate"
                type="date"
                value={creationDate}
                onChange={(e) => setCreationDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="dueDate">Hạn chót</label>
              <input
                id="dueDate"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                required
              />
            </div>
          </div>
           <div className="grid grid-cols-2 gap-4 mb-6">
                 <div>
                    <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="priority">Độ ưu tiên</label>
                    <select
                      id="priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as Priority)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                    >
                      <option value={Priority.High}>Cao</option>
                      <option value={Priority.Medium}>Trung bình</option>
                      <option value={Priority.Low}>Thấp</option>
                    </select>
                </div>
                <div>
                    <label className="block text-gray-700 dark:text-gray-300 mb-2" htmlFor="recurrence">Lặp lại</label>
                    <select
                        id="recurrence"
                        value={recurrence}
                        onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                    >
                        <option value={Recurrence.None}>Không lặp lại</option>
                        <option value={Recurrence.Weekly}>Hàng tuần</option>
                        <option value={Recurrence.Monthly}>Hàng tháng</option>
                    </select>
                </div>
            </div>
         
          <div className="flex justify-end gap-4">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-lg">Hủy</button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">{taskToEdit ? 'Lưu thay đổi' : 'Thêm'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DeadlineModal;