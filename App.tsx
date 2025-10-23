

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
// FIX: The `User` type is now a separate type export in Firebase v9+.
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, query } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { WorkBook } from 'xlsx';
import { Note, Priority, Schedule, DAYS_OF_WEEK, ScheduleItem, DeadlineTask, Recurrence } from './types';
import NoteModal from './components/NoteModal';
import DeadlineModal from './components/DeadlineModal';
import ConfirmationModal from './components/ConfirmationModal';
import AnalysisModal from './components/AnalysisModal';
import Login from './components/Login';
import Auth from './components/Auth';
import { PlusIcon, EditIcon, TrashIcon, UploadIcon, BellIcon, FilterIcon, SparklesIcon, ChevronLeftIcon, ChevronRightIcon, CalendarIcon, ClipboardCheckIcon, SunIcon, MoonIcon, SystemIcon, XIcon, CheckIcon } from './components/icons';

// --- Toast Notification Components ---

interface ToastData {
  id: number;
  title: string;
  message: React.ReactNode;
}

interface ToastNotificationProps {
  toast: ToastData;
  onClose: (id: number) => void;
}

const ToastNotification: React.FC<ToastNotificationProps> = ({ toast, onClose }) => {
  return (
    <div className="animate-toast-in-right pointer-events-auto w-full max-w-sm overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow-lg ring-1 ring-black ring-opacity-5">
      <div className="p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <BellIcon className="h-6 w-6 text-blue-500" />
          </div>
          <div className="ml-3 w-0 flex-1 pt-0.5">
            <p className="text-sm font-bold text-gray-900 dark:text-white">{toast.title}</p>
            <div className="mt-1 text-sm text-gray-700 dark:text-gray-300">{toast.message}</div>
          </div>
          <div className="ml-4 flex flex-shrink-0">
            <button
              type="button"
              className="inline-flex rounded-md bg-white dark:bg-gray-800 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              onClick={() => onClose(toast.id)}
            >
              <span className="sr-only">Close</span>
              <XIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ToastContainerProps {
  toasts: ToastData[];
  onClose: (id: number) => void;
}

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onClose }) => {
  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed inset-0 flex items-end px-4 py-6 sm:items-start sm:p-6 z-[100]"
    >
      <div className="flex w-full flex-col items-center space-y-4 sm:items-end">
        {toasts.map((toast) => (
          <ToastNotification key={toast.id} toast={toast} onClose={onClose} />
        ))}
      </div>
    </div>
  );
};


const App: React.FC = () => {
    const [user, setUser] = useState<User | null>(null);
    const [loadingAuth, setLoadingAuth] = useState(true);
    const [loadingData, setLoadingData] = useState(true);

    const [schedule, setSchedule] = useState<Schedule>({});
    const [notes, setNotes] = useState<Note[]>([]);
    const [deadlineTasks, setDeadlineTasks] = useState<DeadlineTask[]>([]);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [noteToEdit, setNoteToEdit] = useState<Note | null>(null);
    const [scheduleContextForModal, setScheduleContextForModal] = useState<{ dayOfWeek: string; session: 'morning' | 'afternoon'; subject: string; period: string; } | null>(null);
    const [noteIdToDelete, setNoteIdToDelete] = useState<string | null>(null);
    const [editingScheduleItem, setEditingScheduleItem] = useState<{ day: string; session: 'morning' | 'afternoon'; index: number } | null>(null);
    const [editingSubjectText, setEditingSubjectText] = useState('');

    const [isDeadlineModalOpen, setIsDeadlineModalOpen] = useState(false);
    const [deadlineTaskToEdit, setDeadlineTaskToEdit] = useState<DeadlineTask | null>(null);
    const [deadlineIdToDelete, setDeadlineIdToDelete] = useState<string | null>(null);

    const [activeView, setActiveView] = useState<'schedule' | 'deadlines'>('schedule');

    const [notificationLeadTime, setNotificationLeadTime] = useState(5 * 60 * 1000);
    const [deadlineNotificationLeadTime, setDeadlineNotificationLeadTime] = useState(15 * 60 * 1000);
    const [toasts, setToasts] = useState<ToastData[]>([]);
    const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
    const [statusFilter, setStatusFilter] = useState<'All' | 'Completed' | 'Incomplete'>('All');
    const [deadlinePriorityFilter, setDeadlinePriorityFilter] = useState<'All' | Priority>('All');
    const [deadlineStatusFilter, setDeadlineStatusFilter] = useState<'All' | 'Completed' | 'Incomplete'>('All');
    const [deadlineSubjectFilter, setDeadlineSubjectFilter] = useState<string>('');
    const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
    const [aiAnalysisResult, setAiAnalysisResult] = useState('');
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');

    const sentNotifications = useRef(new Set<string>());
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            setLoadingAuth(false);
        });
        return () => unsubscribe();
    }, []);

    const addToast = useCallback((title: string, message: React.ReactNode) => {
        playNotificationSound();
        const id = Date.now();
        setToasts(prevToasts => [...prevToasts, { id, title, message }]);
        setTimeout(() => removeToast(id), 15000); 
    }, []);

    const fetchData = useCallback(async (uid: string) => {
        setLoadingData(true);
        try {
            // Fetch Schedule
            const scheduleDocRef = doc(db, 'users', uid, 'data', 'schedule');
            const scheduleSnap = await getDoc(scheduleDocRef);
            if (scheduleSnap.exists()) {
                setSchedule(scheduleSnap.data().schedule as Schedule);
            } else {
                setSchedule({});
            }

            // Fetch Notes
            const notesQuery = query(collection(db, 'users', uid, 'notes'));
            const notesSnap = await getDocs(notesQuery);
            setNotes(notesSnap.docs.map(d => ({ ...d.data(), id: d.id })) as Note[]);

            // Fetch Deadline Tasks
            const tasksQuery = query(collection(db, 'users', uid, 'deadlineTasks'));
            const tasksSnap = await getDocs(tasksQuery);
            setDeadlineTasks(tasksSnap.docs.map(d => ({ ...d.data(), id: d.id })) as DeadlineTask[]);

             // Fetch Settings
            const settingsDocRef = doc(db, 'users', uid, 'data', 'settings');
            const settingsSnap = await getDoc(settingsDocRef);
            if (settingsSnap.exists()) {
                const settings = settingsSnap.data();
                setNotificationLeadTime(settings.notificationLeadTime || 5 * 60 * 1000);
                setDeadlineNotificationLeadTime(settings.deadlineNotificationLeadTime || 15 * 60 * 1000);
                setTheme(settings.theme || 'system');
            }
        } catch (error) {
            console.error("Error fetching data:", error);
            addToast("Lỗi", "Không thể tải dữ liệu từ server.");
        } finally {
            setLoadingData(false);
        }
    }, [addToast]);

    useEffect(() => {
        if (user) {
            fetchData(user.uid);
        } else {
            // Clear data on logout
            setSchedule({});
            setNotes([]);
            setDeadlineTasks([]);
            setLoadingData(false);
        }
    }, [user, fetchData]);

    const saveSettings = useCallback(async () => {
        if (!user) return;
        const settingsDocRef = doc(db, 'users', user.uid, 'data', 'settings');
        const settings = { notificationLeadTime, deadlineNotificationLeadTime, theme };
        await setDoc(settingsDocRef, settings, { merge: true });
    }, [user, notificationLeadTime, deadlineNotificationLeadTime, theme]);

    useEffect(() => {
        const handler = setTimeout(() => saveSettings(), 1000);
        return () => clearTimeout(handler);
    }, [notificationLeadTime, deadlineNotificationLeadTime, theme, saveSettings]);


    // Apply theme
    useEffect(() => {
        const root = window.document.documentElement;
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

        const applyTheme = () => {
            const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
            root.classList.toggle('dark', isDark);
        };

        applyTheme();

        mediaQuery.addEventListener('change', applyTheme);
        return () => mediaQuery.removeEventListener('change', applyTheme);
    }, [theme]);

    const playNotificationSound = () => {
        try {
            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            if (!audioContext) return;
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (error) {
            console.error("Could not play notification sound:", error);
        }
    };

    const removeToast = useCallback((id: number) => {
        setToasts(prevToasts => prevToasts.filter(toast => toast.id !== id));
    }, []);
    
    const getWeekDays = useCallback((refDate: Date) => {
        const startOfWeek = new Date(refDate);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); 
        startOfWeek.setDate(diff);
        const days = [];
        for (let i = 0; i < 7; i++) {
            const nextDay = new Date(startOfWeek);
            nextDay.setDate(startOfWeek.getDate() + i);
            days.push(nextDay);
        }
        return days;
    }, []);

    // Startup notification for deadlines created this week
    useEffect(() => {
        const weekDays = getWeekDays(new Date());
        const startOfWeek = weekDays[0];
        startOfWeek.setHours(0, 0, 0, 0); // Start of Monday
        const endOfWeek = weekDays[6];
        endOfWeek.setHours(23, 59, 59, 999); // End of Sunday

        const tasksCreatedThisWeek = deadlineTasks.filter(task => {
            if (!task.creationDate || task.completed) return false;
            const creationDate = new Date(task.creationDate);
            return creationDate >= startOfWeek && creationDate <= endOfWeek;
        });

        if (tasksCreatedThisWeek.length > 0) {
            const messageContent = (
                <div>
                    <p className="mb-2 font-semibold">Deadline chưa hoàn thành:</p>
                    <div className="space-y-2">
                        {tasksCreatedThisWeek.map((task, index) => {
                            const dueDate = new Date(task.dueDate);
                            const formattedDate = dueDate.toLocaleDateString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                            });
                            return (
                                <div key={task.id} className={`${index > 0 ? 'border-t border-gray-200 dark:border-gray-600 mt-2 pt-2' : ''}`}>
                                   <p><span className="font-semibold">Tên công việc:</span> {task.taskName}</p>
                                   <p><span className="font-semibold">Hạn giao nộp:</span> <span className="font-bold text-red-500 text-lg">{formattedDate}</span></p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
            
            addToast(
                `Công việc trong tuần (${tasksCreatedThisWeek.length})`,
                messageContent
            );
        }
    }, [deadlineTasks]); // Run when tasks load

    // Note notifications
    useEffect(() => {
        const checkAndSendNotifications = () => {
            const now = new Date();
            const currentDayJs = now.getDay(); // Sunday is 0
            const currentDayName = DAYS_OF_WEEK[(currentDayJs + 6) % 7]; // Monday is 0 in our array

            notes.forEach(note => {
                if (note.completed || note.dayOfWeek !== currentDayName) {
                    return;
                }
                
                const [hour, minute] = note.time.split(':').map(Number);
                const noteTimeToday = new Date(now);
                noteTimeToday.setHours(hour, minute, 0, 0);

                const notificationTime = noteTimeToday.getTime() - notificationLeadTime;
                
                const notificationId = `${note.id}-${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
                
                if (now.getTime() >= notificationTime && now.getTime() <= noteTimeToday.getTime() + 60000) {
                     if (sentNotifications.current.has(notificationId)) return;
                    addToast(
                        `Nhắc nhở: "${note.taskName}"`,
                        `Công việc cho môn ${note.subject} (${note.period}) sắp diễn ra lúc ${note.time}.`
                    );
                    sentNotifications.current.add(notificationId);
                }
            });
        };

        const intervalId = setInterval(checkAndSendNotifications, 5 * 1000);
        checkAndSendNotifications();
        
        const cleanupInterval = setInterval(() => {
            const todayStr = `${new Date().getFullYear()}-${new Date().getMonth()}-${new Date().getDate()}`;
            sentNotifications.current.forEach(id => {
                if (!id.endsWith(todayStr)) {
                    sentNotifications.current.delete(id);
                }
            });
        }, 6 * 60 * 60 * 1000);

        return () => {
            clearInterval(intervalId);
            clearInterval(cleanupInterval);
        };
    }, [notes, notificationLeadTime, addToast]);

    // Deadline notifications
    useEffect(() => {
        const checkAndSendDeadlineNotifications = () => {
            const now = new Date();
    
            deadlineTasks.forEach(task => {
                if (task.completed) {
                    return;
                }
                
                const dueDate = new Date(task.dueDate);
                const notificationTime = dueDate.getTime() - deadlineNotificationLeadTime;
                
                const notificationId = `deadline-${task.id}`;
                
                if (now.getTime() >= notificationTime && now.getTime() <= dueDate.getTime() + 60000) { // 1 min buffer after due date
                     if (sentNotifications.current.has(notificationId)) {
                         return;
                     }
                    
                    addToast(
                        `Nhắc nhở Deadline: "${task.taskName}"`,
                        `Deadline cho môn ${task.subject} sắp đến hạn lúc ${dueDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.`
                    );
                    sentNotifications.current.add(notificationId);
                }
            });
        };
    
        const intervalId = setInterval(checkAndSendDeadlineNotifications, 5 * 1000);
        checkAndSendDeadlineNotifications();
    
        return () => {
            clearInterval(intervalId);
        };
    }, [deadlineTasks, deadlineNotificationLeadTime, addToast]);


    const handleGenerateAnalysis = useCallback(async () => {
        setIsAiLoading(true);
        setAiAnalysisResult('');
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

            const incompleteNotes = notes.filter(note => !note.completed);
            const incompleteDeadlines = deadlineTasks.filter(task => !task.completed);

            const simplifiedNotes = incompleteNotes.map(note => ({
                taskName: note.taskName,
                dayOfWeek: note.dayOfWeek,
                subject: note.subject,
                period: note.period,
                time: note.time,
                description: note.description,
                priority: note.priority,
            }));

            const simplifiedDeadlines = incompleteDeadlines.map(task => ({
                taskName: task.taskName,
                subject: task.subject,
                dueDate: task.dueDate,
                priority: task.priority,
                isOverdue: new Date(task.dueDate) < new Date()
            }));

            const dataForAI = {
                notes: simplifiedNotes,
                deadlines: simplifiedDeadlines,
                schedule
            };

            const prompt = `Bạn là một cố vấn học tập thông minh. Phân tích lịch học, các ghi chú công việc và các hạn nộp bài (deadline) chưa hoàn thành.
Dựa trên dữ liệu, vui lòng cung cấp câu trả lời bằng tiếng Việt:
1. **Tổng quan công việc (Ghi chú):** Nhận xét ngắn gọn về số lượng và độ ưu tiên của các công việc ghi chú còn tồn đọng.
2. **Tổng quan Hạn nộp bài (Deadline):** Nhận xét về số lượng và mức độ khẩn cấp của các deadline chưa hoàn thành. Có deadline nào đã quá hạn không?
3. **Gợi ý cho môn học:** Dựa vào các ghi chú và deadline cho từng môn, hãy đưa ra gợi ý cụ thể. Ví dụ: "Môn Toán có deadline 'bài tập chương 3' sắp hết hạn, hãy ưu tiên làm nó."
4. **Tối ưu hóa:** Đề xuất 1-2 cách để giải quyết các công việc và deadline hiệu quả hơn, có thể dựa vào việc nhóm các công việc cùng môn học hoặc xếp lịch làm việc vào các buổi trống.
Hãy trình bày câu trả lời thân thiện, trực tiếp, ngắn gọn, dùng gạch đầu dòng và xưng hô "Bạn".
Dữ liệu:
${JSON.stringify(dataForAI, null, 2)}
`;

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
            
            setAiAnalysisResult(response.text);

        } catch (error) {
            console.error("Error generating AI analysis:", error);
            let errorMessage = "Đã xảy ra lỗi khi phân tích. Vui lòng thử lại.";
            if (error instanceof Error && error.message.includes("API key")) {
                errorMessage = "Lỗi: API key không hợp lệ hoặc bị thiếu. Vui lòng kiểm tra lại cấu hình.";
            } else if (error instanceof Error) {
                errorMessage += ` Chi tiết: ${error.message}`;
            }
            setAiAnalysisResult(errorMessage);
        } finally {
            setIsAiLoading(false);
        }
    }, [notes, schedule, deadlineTasks]);

    const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target?.result as ArrayBuffer);
                    const workbook: WorkBook = (window as any).XLSX.read(data, { type: 'array' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const json: any[][] = (window as any).XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                    parseAndSaveSchedule(json);
                } catch (error) {
                    addToast("Lỗi xử lý file", "Không thể đọc file. File có thể bị hỏng hoặc không phải là định dạng Excel hợp lệ.");
                    console.error("Error reading excel file:", error);
                }
            };
            reader.readAsArrayBuffer(file);
        }
        if (event.target) event.target.value = '';
    };

    const parseAndSaveSchedule = async (data: any[][]) => {
        if (!user) return;
        const newSchedule: Schedule = {};
        if (!data || data.length < 2) {
            addToast("Lỗi nhập file", "Định dạng file Excel không hợp lệ hoặc quá ngắn.");
            return;
        }

        const dayMap = Object.fromEntries(DAYS_OF_WEEK.map(d => [d.toLowerCase().replace(/\s/g, ''), d]));
        const columnToDayMap = new Map<number, string>();
        const headerRow = data[0] || [];

        for (let i = 0; i < headerRow.length; i++) {
            const headerText = (headerRow[i] || '').toString().toLowerCase().trim().replace(/\s/g, '');
            const dayName = dayMap[headerText];
            if (dayName) {
                columnToDayMap.set(i, dayName);
            }
        }

        if (columnToDayMap.size === 0) {
            addToast("Lỗi nhập file", "Không tìm thấy các cột ngày hợp lệ (ví dụ: 'Thứ 2') trong hàng đầu tiên của file.");
            return;
        }

        let currentSession: 'morning' | 'afternoon' | null = null;
        for (let i = 1; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0 || row.every(cell => !cell)) continue;

            const sessionCell = (row[0] || '').toString().toLowerCase().trim();
            if (sessionCell.includes('sáng')) {
                currentSession = 'morning';
            } else if (sessionCell.includes('chiều')) {
                currentSession = 'afternoon';
            }

            if (!currentSession) continue;

            const period = (row[1] || '').toString().trim();
            if (period && period.toLowerCase().startsWith('tiết')) {
                for (const [colIndex, day] of columnToDayMap.entries()) {
                    if (!newSchedule[day]) {
                        newSchedule[day] = { morning: [], afternoon: [] };
                    }
                    const subject = (row[colIndex] || '').toString().trim();
                    if (subject) {
                        newSchedule[day][currentSession].push({ subject: subject, period: period });
                    }
                }
            }
        }

        if (Object.keys(newSchedule).length > 0) {
             try {
                const scheduleDocRef = doc(db, 'users', user.uid, 'data', 'schedule');
                await setDoc(scheduleDocRef, { schedule: newSchedule });
                setSchedule(newSchedule);
                addToast("Thành công", "Đã nhập và lưu thời khóa biểu thành công!");
            } catch (error) {
                console.error("Error saving schedule:", error);
                addToast("Lỗi", "Không thể lưu thời khóa biểu.");
            }
        } else {
            addToast("Lỗi xử lý file", "Không tìm thấy dữ liệu lịch học trong file. Vui lòng kiểm tra định dạng và đảm bảo có các cột 'Buổi', 'Tiết' và các ngày trong tuần.");
        }
    };
    
    const openModalToAdd = useCallback((dayOfWeek: string, session: 'morning' | 'afternoon', subject: string, period: string) => {
        setScheduleContextForModal({ dayOfWeek, session, subject, period });
        setNoteToEdit(null);
        setIsModalOpen(true);
    }, []);

    const openModalToEdit = useCallback((note: Note) => {
        setNoteToEdit(note);
        setScheduleContextForModal(null);
        setIsModalOpen(true);
    }, []);

    const handleSaveNote = useCallback(async (note: Note) => {
        if (!user) return;
        const isEditing = !!notes.find(n => n.id === note.id);
        const { id, ...noteData } = note;

        try {
            if (isEditing) {
                const noteRef = doc(db, 'users', user.uid, 'notes', id);
                await updateDoc(noteRef, noteData);
            } else {
                const newDocRef = await addDoc(collection(db, 'users', user.uid, 'notes'), noteData);
                note.id = newDocRef.id; // Update note object with new ID
            }
            // Optimistic update
            setNotes(prevNotes => {
                if (isEditing) {
                    return prevNotes.map(n => n.id === id ? note : n);
                } else {
                    return [...prevNotes, note];
                }
            });
        } catch (error) {
            console.error("Error saving note:", error);
            addToast("Lỗi", "Không thể lưu ghi chú.");
        }
    }, [user, notes, setNotes, addToast]);

    const handleConfirmDelete = useCallback(async () => {
        if (noteIdToDelete && user) {
            try {
                await deleteDoc(doc(db, 'users', user.uid, 'notes', noteIdToDelete));
                setNotes(prevNotes => prevNotes.filter(note => note.id !== noteIdToDelete));
            } catch (error) {
                console.error("Error deleting note:", error);
                addToast("Lỗi", "Không thể xóa ghi chú.");
            } finally {
                setNoteIdToDelete(null);
            }
        }
    }, [noteIdToDelete, user, setNotes, addToast]);

    const toggleNoteCompletion = async (noteId: string) => {
        if(!user) return;
        const note = notes.find(n => n.id === noteId);
        if (!note) return;

        const updatedCompleted = !note.completed;
        const updatedCompletionDate = updatedCompleted ? new Date().toISOString() : null;
        
        const noteRef = doc(db, 'users', user.uid, 'notes', noteId);
        try {
            await updateDoc(noteRef, { completed: updatedCompleted, completionDate: updatedCompletionDate });
            setNotes(notes => notes.map(n => n.id === noteId ? { ...n, completed: updatedCompleted, completionDate: updatedCompletionDate } : n));
        } catch (error) {
            console.error("Error updating note completion:", error);
            addToast("Lỗi", "Không thể cập nhật trạng thái ghi chú.");
        }
    };
    
    // --- Schedule Edit Handlers ---
    const startEditingScheduleItem = (day: string, session: 'morning' | 'afternoon', index: number, currentSubject: string) => {
        setEditingScheduleItem({ day, session, index });
        setEditingSubjectText(currentSubject);
    };

    const handleCancelSubjectEdit = () => {
        setEditingScheduleItem(null);
        setEditingSubjectText('');
    };

    const handleSaveSubjectChange = async () => {
        if (!editingScheduleItem || !user) return;
        const { day, session, index } = editingScheduleItem;
        const newSchedule = JSON.parse(JSON.stringify(schedule));
        const trimmedSubject = editingSubjectText.trim();

        if (trimmedSubject) {
            if (newSchedule[day]?.[session]?.[index]) {
                newSchedule[day][session][index].subject = trimmedSubject;
            }
        } else {
             if (newSchedule[day]?.[session]) {
                newSchedule[day][session].splice(index, 1);
            }
        }
        
        try {
            const scheduleDocRef = doc(db, 'users', user.uid, 'data', 'schedule');
            await setDoc(scheduleDocRef, { schedule: newSchedule });
            setSchedule(newSchedule);
            addToast("Thành công", `Thời khóa biểu đã được cập nhật.`);
        } catch (error) {
            console.error("Error saving updated schedule:", error);
            addToast("Lỗi", "Không thể cập nhật thời khóa biểu.");
        } finally {
            setEditingScheduleItem(null);
        }
    };

    // --- Deadline Handlers ---
    const openDeadlineModalToAdd = useCallback(() => {
        setDeadlineTaskToEdit(null);
        setIsDeadlineModalOpen(true);
    }, []);

    const openDeadlineModalToEdit = useCallback((task: DeadlineTask) => {
        setDeadlineTaskToEdit(task);
        setIsDeadlineModalOpen(true);
    }, []);

    const handleSaveDeadlineTask = useCallback(async (task: DeadlineTask) => {
        if (!user) return;
        const isEditing = !!deadlineTasks.find(t => t.id === task.id);
        const { id, ...taskData } = task;

        try {
            if (isEditing) {
                const taskRef = doc(db, 'users', user.uid, 'deadlineTasks', id);
                await updateDoc(taskRef, taskData);
            } else {
                const newDocRef = await addDoc(collection(db, 'users', user.uid, 'deadlineTasks'), taskData);
                task.id = newDocRef.id;
            }
            setDeadlineTasks(prevTasks => {
                if (isEditing) {
                    return prevTasks.map(t => t.id === id ? task : t);
                } else {
                    return [...prevTasks, task];
                }
            });
        } catch (error) {
            console.error("Error saving deadline:", error);
            addToast("Lỗi", "Không thể lưu hạn nộp bài.");
        }
    }, [user, deadlineTasks, setDeadlineTasks, addToast]);
    
    const handleConfirmDeleteDeadline = useCallback(async () => {
        if (deadlineIdToDelete && user) {
            try {
                await deleteDoc(doc(db, 'users', user.uid, 'deadlineTasks', deadlineIdToDelete));
                setDeadlineTasks(prevTasks => prevTasks.filter(task => task.id !== deadlineIdToDelete));
            } catch (error) {
                console.error("Error deleting deadline:", error);
                addToast("Lỗi", "Không thể xóa hạn nộp bài.");
            } finally {
                setDeadlineIdToDelete(null);
            }
        }
    }, [deadlineIdToDelete, user, setDeadlineTasks, addToast]);

    const toggleDeadlineCompletion = async (taskId: string) => {
        if (!user) return;
        let taskToRecur: DeadlineTask | null = null;
        const originalTask = deadlineTasks.find(t => t.id === taskId);
        if(!originalTask) return;

        const updatedCompleted = !originalTask.completed;

        try {
            const taskRef = doc(db, 'users', user.uid, 'deadlineTasks', taskId);
            await updateDoc(taskRef, { completed: updatedCompleted });

            if (updatedCompleted && originalTask.recurrence && originalTask.recurrence !== Recurrence.None) {
                taskToRecur = { ...originalTask, completed: updatedCompleted };
            }

            setDeadlineTasks(currentTasks => currentTasks.map(t => t.id === taskId ? { ...t, completed: updatedCompleted } : t));
    
            if (taskToRecur) {
                const originalDueDate = new Date(taskToRecur.dueDate);
                const newDueDate = new Date(originalDueDate);
    
                if (taskToRecur.recurrence === Recurrence.Weekly) {
                    newDueDate.setDate(originalDueDate.getDate() + 7);
                } else if (taskToRecur.recurrence === Recurrence.Monthly) {
                    newDueDate.setMonth(originalDueDate.getMonth() + 1);
                }
    
                const { id, ...newTaskData } = {
                    ...taskToRecur,
                    completed: false,
                    creationDate: new Date().toISOString(),
                    dueDate: newDueDate.toISOString(),
                };

                const newDocRef = await addDoc(collection(db, 'users', user.uid, 'deadlineTasks'), newTaskData);
                setDeadlineTasks(prev => [...prev, {id: newDocRef.id, ...newTaskData}]);
            }
        } catch (error) {
            console.error("Error toggling deadline completion:", error);
            addToast("Lỗi", "Không thể cập nhật trạng thái.");
        }
    };

    const priorityColor = (priority: Priority) => {
        switch (priority) {
            case Priority.High: return 'border-red-500';
            case Priority.Medium: return 'border-yellow-500';
            case Priority.Low: return 'border-green-500';
            default: return 'border-gray-300';
        }
    };
    
    const handlePrevWeek = () => setCurrentDate(d => new Date(d.setDate(d.getDate() - 7)));
    const handleNextWeek = () => setCurrentDate(d => new Date(d.setDate(d.getDate() + 7)));
    
    const weekDays = getWeekDays(currentDate);
    const startOfWeekDate = new Date(weekDays[0]);
    startOfWeekDate.setHours(0, 0, 0, 0);

    const formatDateRange = (start: Date, end: Date) => {
        const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
        return `${start.toLocaleDateString('vi-VN', options)} - ${end.toLocaleDateString('vi-VN', options)}`;
    }

    if (loadingAuth || loadingData) {
        return <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900"><div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div></div>;
    }

    if (!user) {
        return <Login />;
    }

    return (
        <div className="min-h-screen text-gray-800 dark:text-gray-200 flex flex-col bg-gray-50 dark:bg-gray-900">
            <ToastContainer toasts={toasts} onClose={removeToast} />
            <header className="bg-white dark:bg-gray-800 shadow-md p-4 flex justify-between items-center flex-wrap gap-y-2 sticky top-0 z-40">
                <h1 className="text-3xl font-bold text-blue-600 dark:text-blue-400">Quản lý Lịch học</h1>
                <div className="flex items-center gap-2 md:gap-4 flex-wrap">
                     <div className="p-1 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center">
                        <button onClick={() => setTheme('light')} title="Light mode" className={`p-1.5 rounded-md transition-colors ${theme === 'light' ? 'bg-white dark:bg-gray-500 shadow text-blue-600' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>
                            <SunIcon className="h-5 w-5" />
                            <span className="sr-only">Light mode</span>
                        </button>
                        <button onClick={() => setTheme('dark')} title="Dark mode" className={`p-1.5 rounded-md transition-colors ${theme === 'dark' ? 'bg-white dark:bg-gray-800 shadow text-blue-500' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>
                            <MoonIcon className="h-5 w-5" />
                            <span className="sr-only">Dark mode</span>
                        </button>
                        <button onClick={() => setTheme('system')} title="System mode" className={`p-1.5 rounded-md transition-colors ${theme === 'system' ? 'bg-white dark:bg-gray-500 shadow text-blue-600' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>
                            <SystemIcon className="h-5 w-5" />
                            <span className="sr-only">System mode</span>
                        </button>
                    </div>
                    <div className="flex items-center gap-4 p-2 rounded-lg border border-gray-200 dark:border-gray-700">
                        <BellIcon className="h-5 w-5 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                        <div className="flex flex-col sm:flex-row gap-x-4 gap-y-2">
                            <div className="flex items-center gap-2">
                                <label htmlFor="notificationTime" className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Ghi chú:</label>
                                <select id="notificationTime" value={notificationLeadTime} onChange={(e) => setNotificationLeadTime(Number(e.target.value))} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 w-24">
                                    <option value={5 * 60 * 1000}>5 phút</option>
                                    <option value={10 * 60 * 1000}>10 phút</option>
                                    <option value={15 * 60 * 1000}>15 phút</option>
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <label htmlFor="deadlineNotificationTime" className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Deadline:</label>
                                <select id="deadlineNotificationTime" value={deadlineNotificationLeadTime} onChange={(e) => setDeadlineNotificationLeadTime(Number(e.target.value))} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 w-24">
                                    <option value={15 * 60 * 1000}>15 phút</option>
                                    <option value={30 * 60 * 1000}>30 phút</option>
                                    <option value={60 * 60 * 1000}>1 giờ</option>
                                    <option value={2 * 60 * 60 * 1000}>2 giờ</option>
                                    <option value={24 * 60 * 60 * 1000}>1 ngày</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <button onClick={() => setIsAnalysisModalOpen(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 transition-colors"><SparklesIcon className="h-5 w-5" /><span className="hidden md:inline">Phân tích AI</span></button>
                    <input type="file" accept=".xlsx, .xls" ref={fileInputRef} onChange={handleFileImport} className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"><UploadIcon className="h-5 w-5" /><span className="hidden md:inline">Nhập TKB</span></button>
                    <Auth user={user} />
                </div>
            </header>

            <main className="p-2 md:p-4 flex-grow flex flex-col">
                 <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg mb-4">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <button onClick={handlePrevWeek} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"><ChevronLeftIcon className="h-6 w-6" /></button>
                            <h2 className="text-xl md:text-2xl font-bold text-center w-auto">{formatDateRange(weekDays[0], weekDays[6])}</h2>
                            <button onClick={handleNextWeek} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"><ChevronRightIcon className="h-6 w-6" /></button>
                        </div>
                         <div className="bg-gray-100 dark:bg-gray-900 p-1 rounded-lg flex items-center space-x-1">
                            <button onClick={() => setActiveView('schedule')} className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${activeView === 'schedule' ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'}`}>
                                <CalendarIcon className="h-5 w-5" /> <span>Lịch học</span>
                            </button>
                            <button onClick={() => setActiveView('deadlines')} className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${activeView === 'deadlines' ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'}`}>
                                <ClipboardCheckIcon className="h-5 w-5" /> <span>Hạn nộp bài</span>
                            </button>
                        </div>
                    </div>
                    <div className="border-t dark:border-gray-700 mt-4 pt-4">
                        {activeView === 'schedule' ? (
                            <div className="flex flex-wrap items-center gap-4 md:gap-6">
                                <h3 className="text-lg font-semibold flex items-center gap-2"><FilterIcon className="h-5 w-5" />Lọc Ghi chú:</h3>
                                <div className="flex items-center gap-2">
                                    <label htmlFor="priorityFilter" className="text-sm font-medium">Ưu tiên:</label>
                                    <select id="priorityFilter" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1">
                                        <option value="All">Tất cả</option><option value={Priority.High}>Cao</option><option value={Priority.Medium}>Trung bình</option><option value="Low">Thấp</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-2">
                                    <label htmlFor="statusFilter" className="text-sm font-medium">Trạng thái:</label>
                                    <select id="statusFilter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Completed' | 'Incomplete')} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1">
                                        <option value="All">Tất cả</option><option value="Completed">Hoàn thành</option><option value="Incomplete">Chưa xong</option>
                                    </select>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-4 md:gap-6">
                                    <h3 className="text-lg font-semibold flex items-center gap-2"><FilterIcon className="h-5 w-5" />Lọc Hạn nộp:</h3>
                                    <div className="flex items-center gap-2">
                                        <label htmlFor="deadlinePriorityFilter" className="text-sm font-medium">Ưu tiên:</label>
                                        <select id="deadlinePriorityFilter" value={deadlinePriorityFilter} onChange={(e) => setDeadlinePriorityFilter(e.target.value as 'All' | Priority)} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1">
                                            <option value="All">Tất cả</option><option value={Priority.High}>Cao</option><option value={Priority.Medium}>Trung bình</option><option value="Low">Thấp</option>
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <label htmlFor="deadlineStatusFilter" className="text-sm font-medium">Trạng thái:</label>
                                        <select id="deadlineStatusFilter" value={deadlineStatusFilter} onChange={(e) => setDeadlineStatusFilter(e.target.value as 'All' | 'Completed' | 'Incomplete')} className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1">
                                            <option value="All">Tất cả</option><option value="Completed">Hoàn thành</option><option value="Incomplete">Chưa xong</option>
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <label htmlFor="deadlineSubjectFilter" className="text-sm font-medium">Môn học:</label>
                                        <input
                                            type="text"
                                            id="deadlineSubjectFilter"
                                            value={deadlineSubjectFilter}
                                            onChange={(e) => setDeadlineSubjectFilter(e.target.value)}
                                            placeholder="Nhập tên môn..."
                                            className="text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 w-32"
                                        />
                                    </div>
                                </div>
                                <button onClick={openDeadlineModalToAdd} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                                    <PlusIcon className="h-5 w-5" />
                                    Thêm Hạn nộp
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex-grow grid grid-cols-1 md:grid-cols-7 gap-2">
                    {weekDays.map((date, index) => {
                        const dayName = DAYS_OF_WEEK[index];
                        const isToday = new Date().toDateString() === date.toDateString();
                        
                        return (
                            <div key={dayName} className="bg-white dark:bg-gray-800 rounded-xl shadow-lg flex flex-col min-h-[400px]">
                                <header className={`flex justify-between items-center p-3 border-b-2 ${isToday ? 'border-blue-500' : 'dark:border-gray-700'}`}>
                                    <h3 className="font-bold text-lg">{dayName}</h3>
                                    <time dateTime={date.toISOString()} className={`text-sm font-semibold ${isToday ? 'h-7 w-7 flex items-center justify-center rounded-full bg-blue-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}>{date.getDate()}</time>
                                </header>
                                <div className="p-2 flex-grow overflow-y-auto space-y-2">
                                    {activeView === 'schedule' ? (
                                        (() => {
                                            const scheduleForDay = schedule[dayName];
                                            const renderSession = (session: 'morning' | 'afternoon') => (
                                                <div className="space-y-2">
                                                    {scheduleForDay?.[session].map((item, i) => {
                                                        if (!item.subject && editingScheduleItem?.index !== i) return null;

                                                        const isEditingThisItem = editingScheduleItem?.day === dayName && editingScheduleItem?.session === session && editingScheduleItem?.index === i;
                                                        const notesForSubject = notes.filter(n => {
                                                            if (n.subject !== item.subject || n.session !== session || n.period !== item.period || n.dayOfWeek !== dayName) return false;
                                                            if (priorityFilter !== 'All' && n.priority !== priorityFilter) return false;
                                                            const noteStatus = n.completed ? 'Completed' : 'Incomplete';
                                                            if (statusFilter !== 'All' && noteStatus !== statusFilter) return false;
                                                            
                                                            if (n.completed && n.completionDate) {
                                                                const completionDate = new Date(n.completionDate);
                                                                if (completionDate < startOfWeekDate) {
                                                                    return false;
                                                                }
                                                            }

                                                            return true;
                                                        }).sort((a, b) => a.time.localeCompare(b.time));
                                                        
                                                        const sessionColors = session === 'morning'
                                                            ? "bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200 border-yellow-300 dark:border-yellow-700"
                                                            : "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700";

                                                        return (
                                                            <div key={`${session}-${i}`} className={`p-2 rounded-lg ${sessionColors}`}>
                                                                <div className="flex justify-between items-center group">
                                                                    <div className="flex-grow min-w-0 pr-2">
                                                                        {isEditingThisItem ? (
                                                                            <input
                                                                                type="text"
                                                                                value={editingSubjectText}
                                                                                onChange={(e) => setEditingSubjectText(e.target.value)}
                                                                                onKeyDown={(e) => {
                                                                                    if (e.key === 'Enter') { e.preventDefault(); handleSaveSubjectChange(); }
                                                                                    if (e.key === 'Escape') handleCancelSubjectEdit();
                                                                                }}
                                                                                autoFocus
                                                                                className="w-full bg-transparent p-0 border-b-2 border-blue-500 focus:outline-none text-sm font-bold text-gray-800 dark:text-gray-200"
                                                                            />
                                                                        ) : (
                                                                            <>
                                                                                <p className="font-bold text-sm truncate">{item.subject}</p>
                                                                                <p className="text-xs text-gray-500 dark:text-gray-400">{item.period}</p>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-center space-x-1 flex-shrink-0">
                                                                        {isEditingThisItem ? (
                                                                            <>
                                                                                <button onClick={handleSaveSubjectChange} className="p-1 rounded-md hover:bg-green-100 dark:hover:bg-green-800" title="Lưu"><CheckIcon className="h-4 w-4 text-green-600 dark:text-green-400" /></button>
                                                                                <button onClick={handleCancelSubjectEdit} className="p-1 rounded-md hover:bg-red-100 dark:hover:bg-red-800" title="Hủy"><XIcon className="h-4 w-4 text-red-600 dark:text-red-400" /></button>
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <button onClick={() => startEditingScheduleItem(dayName, session, i, item.subject)} className="p-1 rounded-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity" title="Sửa môn học"><EditIcon className="h-4 w-4 text-gray-600 dark:text-gray-300" /></button>
                                                                                <button onClick={() => openModalToAdd(dayName, session, item.subject, item.period)} className="p-1 rounded-md opacity-40 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity" title={`Thêm ghi chú cho ${item.subject}`}><PlusIcon className="h-5 w-5" /></button>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                {notesForSubject.length > 0 && <div className="mt-2 pt-2 border-t border-black/10 dark:border-white/10 space-y-2">
                                                                    {notesForSubject.map(note => (
                                                                        <div key={note.id} className={`p-2 rounded-lg border-l-4 ${priorityColor(note.priority)} ${note.completed ? 'opacity-50 bg-gray-100 dark:bg-gray-900/50' : 'bg-white dark:bg-gray-700/60 shadow-sm'}`}>
                                                                            <div className="flex items-start gap-2">
                                                                                <input type="checkbox" checked={note.completed} onChange={() => toggleNoteCompletion(note.id)} className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                                                                                <div className="flex-1">
                                                                                    <p className={`font-bold text-sm truncate ${note.completed ? 'line-through' : ''}`}>{note.taskName}</p>
                                                                                    <p className={`text-xs ${note.completed ? 'line-through' : 'text-gray-500 dark:text-gray-400'}`}>{note.time}</p>
                                                                                    {note.description && <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 truncate">{note.description}</p>}
                                                                                </div>
                                                                            </div>
                                                                            {!note.completed && <div className="flex gap-2 mt-2 pl-6">
                                                                                <button onClick={() => openModalToEdit(note)} className="text-blue-500 hover:text-blue-700"><EditIcon className="h-4 w-4" /></button>
                                                                                <button onClick={() => setNoteIdToDelete(note.id)} className="text-red-500 hover:text-red-700"><TrashIcon className="h-4 w-4" /></button>
                                                                            </div>}
                                                                        </div>
                                                                    ))}
                                                                </div>}
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            );
                                            return scheduleForDay ? (
                                                <>
                                                    {renderSession('morning')}
                                                    {renderSession('afternoon')}
                                                </>
                                            ) : null;
                                        })()
                                    ) : (
                                        (() => {
                                            const tasksForDay = deadlineTasks.filter(task => {
                                                if (new Date(task.dueDate).toDateString() !== date.toDateString()) return false;
                                                if (deadlinePriorityFilter !== 'All' && task.priority !== deadlinePriorityFilter) return false;
                                                const taskStatus = task.completed ? 'Completed' : 'Incomplete';
                                                if (deadlineStatusFilter !== 'All' && taskStatus !== deadlineStatusFilter) return false;
                                                if (deadlineSubjectFilter.trim() && !task.subject.toLowerCase().includes(deadlineSubjectFilter.trim().toLowerCase())) return false;
                                                return true;
                                            }).sort((a,b) => a.dueDate.localeCompare(b.dueDate));

                                            return tasksForDay.length > 0 ? (
                                                tasksForDay.map(task => {
                                                    const isOverdue = !task.completed && new Date(task.dueDate) < new Date();
                                                    return (
                                                        <div key={task.id} className={`p-2 rounded-lg border-l-4 ${priorityColor(task.priority)} ${task.completed ? 'opacity-50 bg-gray-100 dark:bg-gray-900/50' : 'bg-white dark:bg-gray-700/60 shadow-sm'}`}>
                                                            <div className="flex items-start gap-2">
                                                                <input type="checkbox" checked={task.completed} onChange={() => toggleDeadlineCompletion(task.id)} className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"/>
                                                                <div className="flex-1 min-w-0">
                                                                    <p className={`font-bold text-sm truncate ${task.completed ? 'line-through' : ''}`}>
                                                                        {task.taskName}
                                                                        {isOverdue && <span className="ml-2 text-xs font-semibold text-red-500">Quá hạn</span>}
                                                                    </p>
                                                                    <p className={`text-xs truncate ${task.completed ? 'line-through' : 'text-gray-500 dark:text-gray-400'}`}>
                                                                        {task.subject} - {new Date(task.dueDate).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                                                    </p>
                                                                    {task.description && <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 truncate">{task.description}</p>}
                                                                </div>
                                                            </div>
                                                            {!task.completed && <div className="flex gap-2 mt-2 pl-6">
                                                                <button onClick={() => openDeadlineModalToEdit(task)} className="text-blue-500 hover:text-blue-700"><EditIcon className="h-4 w-4" /></button>
                                                                <button onClick={() => setDeadlineIdToDelete(task.id)} className="text-red-500 hover:text-red-700"><TrashIcon className="h-4 w-4" /></button>
                                                            </div>}
                                                        </div>
                                                    )
                                                })
                                            ) : (
                                                <div className="text-center text-sm text-gray-400 dark:text-gray-500 pt-4">Không có hạn nộp.</div>
                                            );
                                        })()
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </main>
            
            <NoteModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={handleSaveNote} noteToEdit={noteToEdit} scheduleContext={scheduleContextForModal} />
            <DeadlineModal isOpen={isDeadlineModalOpen} onClose={() => setIsDeadlineModalOpen(false)} onSave={handleSaveDeadlineTask} taskToEdit={deadlineTaskToEdit} />
            <ConfirmationModal 
                isOpen={!!noteIdToDelete || !!deadlineIdToDelete} 
                onConfirm={noteIdToDelete ? handleConfirmDelete : handleConfirmDeleteDeadline} 
                onCancel={() => { setNoteIdToDelete(null); setDeadlineIdToDelete(null); }} 
                title="Xác nhận Xóa" 
                message="Bạn có chắc chắn muốn xóa mục này không? Hành động này không thể hoàn tác."
            />
            <AnalysisModal isOpen={isAnalysisModalOpen} onClose={() => setIsAnalysisModalOpen(false)} notes={notes} deadlineTasks={deadlineTasks} onGenerate={handleGenerateAnalysis} isLoading={isAiLoading} analysisResult={aiAnalysisResult} />
        </div>
    );
};

export default App;
