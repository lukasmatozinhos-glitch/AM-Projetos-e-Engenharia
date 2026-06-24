export type TaskPriority = 'Baixa' | 'Média' | 'Alta' | 'Urgente';
export type TaskStatus = 'Não Iniciado' | 'Em Andamento' | 'Concluído';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role?: string;
  createdAt?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface TaskComment {
  id: string;
  userId: string;
  userName: string;
  userPhoto: string;
  text: string;
  createdAt: string; // ISO string
}

export interface PlannerTask {
  id: string;
  title: string;
  description: string;
  bucketId: string;
  assigneeId: string | null; // UID of UserProfile or null
  priority: TaskPriority;
  status: TaskStatus;
  startDate?: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  checklist: ChecklistItem[];
  comments: TaskComment[];
  labels: string[]; // e.g. ["Marketing", "Engenharia", "Design", "Financeiro"]
  createdAt: string; // ISO string
  order: number;
}

export interface PlannerBucket {
  id: string;
  name: string;
  order: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  text: string;
  createdAt: string; // ISO string
}
