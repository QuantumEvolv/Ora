
export interface Task {
  id: string;
  title: string;
  description: string;
  deadline: string; // ISO string format
  reminder: boolean;
  completed: boolean;
  createdAt: string; // ISO string format
  completedAt?: string; // ISO string format
}