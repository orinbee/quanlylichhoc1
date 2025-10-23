export enum Priority {
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
}

export enum Recurrence {
  None = 'none',
  Weekly = 'weekly',
  Monthly = 'monthly',
}

export interface Note {
  id: string;
  dayOfWeek: string; // e.g., 'Thứ 2'
  session: 'morning' | 'afternoon';
  subject: string;
  period: string;
  time: string; // HH:mm
  taskName: string;
  description: string;
  priority: Priority;
  completed: boolean;
  completionDate?: string | null; // ISO string for date
}

export interface DeadlineTask {
  id: string;
  taskName: string;
  description: string;
  subject: string;
  creationDate: string; // ISO string for date
  dueDate: string; // ISO string for date and time
  priority: Priority;
  completed: boolean;
  recurrence: Recurrence;
}

export interface ScheduleItem {
  subject: string;
  period: string;
}

export interface Schedule {
  [day: string]: {
    morning: ScheduleItem[];
    afternoon: ScheduleItem[];
  };
}

export const DAYS_OF_WEEK = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];