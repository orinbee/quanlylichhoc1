import React, { useMemo } from 'react';
import { Note, Priority, DeadlineTask } from '../types';
import { SparklesIcon } from './icons';

interface AnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: Note[];
  deadlineTasks: DeadlineTask[];
  onGenerate: () => void;
  isLoading: boolean;
  analysisResult: string;
}

const PRIORITY_COLORS: Record<Priority, string> = {
  [Priority.High]: 'hsl(0 90% 60%)',    // Red
  [Priority.Medium]: 'hsl(45 90% 50%)', // Yellow
  [Priority.Low]: 'hsl(145 70% 45%)', // Green
};

// --- Chart Components ---

const PriorityPieChart: React.FC<{ notes: Note[] }> = ({ notes }) => {
    const data = useMemo(() => {
        const counts = { [Priority.High]: 0, [Priority.Medium]: 0, [Priority.Low]: 0 };
        notes.forEach(note => {
            counts[note.priority]++;
        });
        const total = notes.length;
        if (total === 0) return [];
        
        let cumulativePercent = 0;
        return [Priority.High, Priority.Medium, Priority.Low].map(p => {
            const percent = (counts[p] / total) * 100;
            const item = { name: p, percent, color: PRIORITY_COLORS[p], offset: cumulativePercent, count: counts[p] };
            cumulativePercent += percent;
            return item;
        });
    }, [notes]);

    if (notes.length === 0) return <div className="text-center text-sm text-gray-500 dark:text-gray-400">Không có dữ liệu</div>;

    const circumference = 2 * Math.PI * 45; // 2 * pi * r

    return (
        <div className="flex flex-col items-center gap-4">
            <svg viewBox="0 0 100 100" className="w-32 h-32 transform -rotate-90">
                {data.map(item => (
                    <circle
                        key={item.name}
                        cx="50" cy="50" r="45"
                        fill="transparent"
                        stroke={item.color}
                        strokeWidth="10"
                        strokeDasharray={`${(item.percent / 100) * circumference} ${circumference}`}
                        strokeDashoffset={-((item.offset / 100) * circumference)}
                    />
                ))}
            </svg>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                {data.map(item => item.count > 0 && (
                    <div key={item.name} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }}></span>
                        <span>{item.name} ({item.count})</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const CompletionDonutChart: React.FC<{ notes: Note[] }> = ({ notes }) => {
    const allNotes = useMemo(() => {
         const completed = notes.filter(n => n.completed).length;
         const incomplete = notes.length - completed;
         const total = notes.length;
         if (total === 0) return null;
         return { completed, incomplete, total };
    }, [notes]);

    if (!allNotes) return <div className="text-center text-sm text-gray-500 dark:text-gray-400">Không có dữ liệu</div>;

    const completedPercent = allNotes.total > 0 ? (allNotes.completed / allNotes.total) * 100 : 0;
    const colors = { completed: 'hsl(210 90% 55%)', incomplete: 'hsl(210 10% 80%)' };

    return (
        <div className="flex flex-col items-center gap-4">
             <div className="relative w-32 h-32">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                    <circle cx="50" cy="50" r="45" fill="transparent" stroke={colors.incomplete} strokeWidth="10" />
                    <circle
                        cx="50" cy="50" r="45"
                        fill="transparent"
                        stroke={colors.completed}
                        strokeWidth="10"
                        strokeDasharray={`${(completedPercent / 100) * (2 * Math.PI * 45)} ${2 * Math.PI * 45}`}
                        strokeLinecap="round"
                    />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-xl font-bold">
                    {Math.round(completedPercent)}<span className="text-xs font-normal">%</span>
                </div>
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.completed }}></span>
                    <span>Hoàn thành ({allNotes.completed})</span>
                </div>
                 <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.incomplete }}></span>
                    <span>Chưa xong ({allNotes.incomplete})</span>
                </div>
            </div>
        </div>
    );
};

const DeadlineCompletionDonutChart: React.FC<{ tasks: DeadlineTask[] }> = ({ tasks }) => {
    const data = useMemo(() => {
         const completed = tasks.filter(t => t.completed).length;
         const incomplete = tasks.length - completed;
         const total = tasks.length;
         if (total === 0) return null;
         return { completed, incomplete, total };
    }, [tasks]);

    if (!data) return <div className="text-center text-sm text-gray-500 dark:text-gray-400">Không có dữ liệu</div>;

    const completedPercent = data.total > 0 ? (data.completed / data.total) * 100 : 0;
    const colors = { completed: 'hsl(145 70% 45%)', incomplete: 'hsl(210 10% 80%)' }; // Green for completed

    return (
        <div className="flex flex-col items-center gap-4">
             <div className="relative w-32 h-32">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                    <circle cx="50" cy="50" r="45" fill="transparent" stroke={colors.incomplete} strokeWidth="10" />
                    <circle
                        cx="50" cy="50" r="45"
                        fill="transparent"
                        stroke={colors.completed}
                        strokeWidth="10"
                        strokeDasharray={`${(completedPercent / 100) * (2 * Math.PI * 45)} ${2 * Math.PI * 45}`}
                        strokeLinecap="round"
                    />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-xl font-bold">
                    {Math.round(completedPercent)}<span className="text-xs font-normal">%</span>
                </div>
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.completed }}></span>
                    <span>Hoàn thành ({data.completed})</span>
                </div>
                 <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.incomplete }}></span>
                    <span>Chưa xong ({data.incomplete})</span>
                </div>
            </div>
        </div>
    );
};


// --- Main Modal Component ---

const AnalysisModal: React.FC<AnalysisModalProps> = ({ isOpen, onClose, notes, deadlineTasks, onGenerate, isLoading, analysisResult }) => {
  if (!isOpen) return null;

  const incompleteNotes = notes.filter(note => !note.completed);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <header className="flex justify-between items-center p-4 border-b dark:border-gray-700">
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                <SparklesIcon className="text-green-500"/>
                Phân tích Công việc Bằng AI
            </h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-3xl leading-none">&times;</button>
        </header>

        <main className="p-6 overflow-y-auto">
            <section className="mb-8">
                <h3 className="text-xl font-semibold mb-4 text-gray-700 dark:text-gray-300">Thống kê Hiện tại</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-gray-800 dark:text-gray-200">
                    <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                        <h4 className="font-bold text-center mb-3">Ghi chú chưa hoàn thành (Ưu tiên)</h4>
                        <PriorityPieChart notes={incompleteNotes} />
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                        <h4 className="font-bold text-center mb-3">Tiến độ Ghi chú</h4>
                        <CompletionDonutChart notes={notes} />
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                        <h4 className="font-bold text-center mb-3">Tiến độ Hạn nộp</h4>
                        <DeadlineCompletionDonutChart tasks={deadlineTasks} />
                    </div>
                </div>
            </section>

            <section>
                <h3 className="text-xl font-semibold mb-4 text-gray-700 dark:text-gray-300">Nhận xét & Gợi ý từ AI</h3>
                <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-lg min-h-[150px]">
                    {isLoading ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                                <p className="mt-2 text-gray-600 dark:text-gray-400">AI đang phân tích dữ liệu của bạn...</p>
                            </div>
                        </div>
                    ) : analysisResult ? (
                        <pre className="whitespace-pre-wrap font-sans text-sm text-gray-800 dark:text-gray-200">{analysisResult}</pre>
                    ) : (
                        <div className="text-center flex flex-col items-center justify-center h-full">
                            <p className="mb-4 text-gray-600 dark:text-gray-400">Nhận phân tích và các gợi ý được cá nhân hóa để cải thiện việc quản lý thời gian của bạn.</p>
                            <button
                                onClick={onGenerate}
                                disabled={isLoading || (notes.length === 0 && deadlineTasks.length === 0)}
                                className="bg-green-600 text-white px-5 py-2.5 rounded-lg hover:bg-green-700 flex items-center gap-2 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                            >
                                <SparklesIcon className="h-5 w-5" />
                                Bắt đầu Phân tích
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </main>
      </div>
    </div>
  );
};

export default AnalysisModal;