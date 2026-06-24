import React, { useState } from 'react';
import { PlannerBucket, PlannerTask, UserProfile, TaskPriority, TaskStatus, ChatMessage } from '../types';
import { auth } from '../lib/firebase';
import { addBucket, addTask, updateTask, deleteBucket, deleteTask, updateBucket, deleteUserProfile, upsertUserProfile, addChatMessage } from '../lib/db';
import { TaskDetailsModal } from './TaskDetailsModal';
import { CompanyLogo } from './CompanyLogo';
import { compressImage } from '../lib/image';
import { GlobalChat } from './GlobalChat';
import { 
  Plus, LogOut, LayoutGrid, BarChart2, Users, Calendar, 
  CheckCircle, Clock, AlertTriangle, AlertCircle, MessageSquare, ChevronRight, 
  ChevronLeft, ArrowRightLeft, Sparkles, Filter, Trash2, Edit2, Check, Upload,
  Sun, Moon
} from 'lucide-react';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, 
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';

interface PlannerBoardProps {
  buckets: PlannerBucket[];
  tasks: PlannerTask[];
  users: UserProfile[];
  chatMessages: ChatMessage[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const COLORS = ['#f59e0b', '#10b981', '#eab308', '#ef4444', '#8b5cf6', '#06b6d4'];

const PRESETS_AVATARS_CREATION = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Bruno',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Clara',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Diego',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Eliana',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Felipe',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Gabi',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Hugo'
];

export function PlannerBoard({ buckets, tasks, users, chatMessages, theme, toggleTheme }: PlannerBoardProps) {
  const [activeTab, setActiveTab] = useState<'board' | 'charts' | 'members' | 'chat'>('board');
  const [isFloatingChatOpen, setIsFloatingChatOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<PlannerTask | null>(null);
  
  // Create bucket state
  const [newBucketName, setNewBucketName] = useState('');
  const [isCreatingBucket, setIsCreatingBucket] = useState(false);
  
  // Create task states
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingTaskToBucketId, setAddingTaskToBucketId] = useState<string | null>(null);

  // Filters state
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Team member creation states
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Arquiteto Pleno');
  const [newMemberAvatar, setNewMemberAvatar] = useState(PRESETS_AVATARS_CREATION[0]);
  const [newMemberEmail, setNewMemberEmail] = useState('');

  // Editing bucket states
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [editingBucketName, setEditingBucketName] = useState('');

  // Bucket deletion feedback and confirmation states
  const [bucketToDelete, setBucketToDelete] = useState<string | null>(null);
  const [bucketDeleteError, setBucketDeleteError] = useState<string | null>(null);

  // User profile deletion confirmation state
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);

  // Drag and Drop state
  const [activeDragBucketId, setActiveDragBucketId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, bucketId: string) => {
    e.preventDefault();
    if (activeDragBucketId !== bucketId) {
      setActiveDragBucketId(bucketId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetBucketId: string) => {
    e.preventDefault();
    setActiveDragBucketId(null);
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;

    const task = tasks.find(t => t.id === taskId);
    if (!task || task.bucketId === targetBucketId) return;

    // Infer status from target bucket name to align the styling nicely
    const targetBucket = buckets.find(b => b.id === targetBucketId);
    let updatedStatus = task.status;

    if (targetBucket) {
      const nameLower = targetBucket.name.toLowerCase();
      if (nameLower.includes('concluid') || nameLower.includes('concluíd') || nameLower.includes('pronto') || nameLower.includes('feito') || nameLower.includes('finalizad')) {
        updatedStatus = 'Concluído';
      } else if (nameLower.includes('andamento') || nameLower.includes('fazendo') || nameLower.includes('revis') || nameLower.includes('process')) {
        updatedStatus = 'Em Andamento';
      } else if (nameLower.includes('fazer') || nameLower.includes('inici') || nameLower.includes('backlog')) {
        updatedStatus = 'Não Iniciado';
      }
    }

    try {
      await updateTask(taskId, { 
        bucketId: targetBucketId,
        status: updatedStatus
      });
    } catch (err) {
      console.error('Erro ao mover tarefa:', err);
    }
  };

  const currentUser = auth.currentUser;
  const currentProfile = users.find(u => u.uid === currentUser?.uid);

  const handleLogout = () => {
    auth.signOut();
  };

  const handleAddBucketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBucketName.trim()) return;
    const maxOrder = buckets.reduce((max, b) => b.order > max ? b.order : max, 0);
    await addBucket(newBucketName.trim(), maxOrder + 1);
    setNewBucketName('');
    setIsCreatingBucket(false);
  };

  const handleAddTaskSubmit = async (bucketId: string) => {
    if (!newTaskTitle.trim()) return;
    
    const maxOrder = tasks.filter(t => t.bucketId === bucketId).reduce((max, t) => t.order > max ? t.order : max, 0);
    
    await addTask({
      title: newTaskTitle.trim(),
      description: '',
      bucketId,
      assigneeId: null,
      priority: 'Média',
      status: 'Não Iniciado',
      checklist: [],
      comments: [],
      labels: [],
      order: maxOrder + 1
    });

    setNewTaskTitle('');
    setAddingTaskToBucketId(null);
  };

  const handleMoveTaskBucket = async (task: PlannerTask, direction: 'left' | 'right') => {
    const currentIndex = buckets.findIndex(b => b.id === task.bucketId);
    if (currentIndex === -1) return;

    let targetIndex = currentIndex;
    if (direction === 'left' && currentIndex > 0) {
      targetIndex = currentIndex - 1;
    } else if (direction === 'right' && currentIndex < buckets.length - 1) {
      targetIndex = currentIndex + 1;
    }

    if (targetIndex !== currentIndex) {
      const targetBucket = buckets[targetIndex];
      const updates: Partial<PlannerTask> = { bucketId: targetBucket.id };

      // Automap task status based on destination bucket name
      const bucketNameLower = targetBucket.name.toLowerCase();
      if (bucketNameLower.includes('concl') || bucketNameLower.includes('done') || targetBucket.id === 'b4') {
        updates.status = 'Concluído';
      } else if (bucketNameLower.includes('andamento') || bucketNameLower.includes('progresso') || targetBucket.id === 'b2' || targetBucket.id === 'b3') {
        updates.status = 'Em Andamento';
      } else if (bucketNameLower.includes('fazer') || bucketNameLower.includes('todo') || targetBucket.id === 'b1') {
        updates.status = 'Não Iniciado';
      }

      await updateTask(task.id, updates);
    }
  };

  const handleCreateMockMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    const mockUid = "mock_user_" + Math.random().toString(36).substring(2, 9);
    // Directly add profile record to firestore
    const { upsertUserProfile } = await import('../lib/db');
    await upsertUserProfile({
      uid: mockUid,
      email: newMemberEmail.trim() || `${newMemberName.toLowerCase().replace(/\s+/g, '')}@planner.com`,
      displayName: newMemberName.trim(),
      photoURL: newMemberAvatar,
      role: newMemberRole,
      createdAt: new Date().toISOString()
    });

    setNewMemberName('');
    setNewMemberEmail('');
    alert("Novo membro adicionado com sucesso! Agora você já pode atribuí-lo em qualquer tarefa!");
  };

  const handleStartEditBucketName = (bucket: PlannerBucket) => {
    setEditingBucketId(bucket.id);
    setEditingBucketName(bucket.name);
  };

  const handleSaveBucketName = async (id: string) => {
    if (!editingBucketName.trim()) return;
    await updateBucket(id, { name: editingBucketName.trim() });
    setEditingBucketId(null);
  };

  const handleDeleteBucketAction = async (id: string) => {
    const hasTasks = tasks.some(t => t.bucketId === id);
    if (hasTasks) {
      setBucketDeleteError("Este balde possui tarefas ativas! Mova ou exclua as tarefas para outras colunas antes de poder remover este balde.");
      return;
    }
    setBucketToDelete(id);
  };

  // Filter tasks
  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (t.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPriority = priorityFilter === 'all' || t.priority === priorityFilter;
    const matchesAssignee = assigneeFilter === 'all' || 
                            (assigneeFilter === 'unassigned' && !t.assigneeId) ||
                            (t.assigneeId === assigneeFilter);
    return matchesSearch && matchesPriority && matchesAssignee;
  });

  // Analytics helper data calculations
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter(t => t.status === 'Concluído').length;
  const inProgressTasksCount = tasks.filter(t => t.status === 'Em Andamento').length;
  const notStartedTasksCount = tasks.filter(t => t.status === 'Não Iniciado').length;

  // Pie chart data
  const statusPieData = [
    { name: 'Não Iniciado', value: notStartedTasksCount, color: '#475569' },
    { name: 'Em Andamento', value: inProgressTasksCount, color: '#f59e0b' },
    { name: 'Concluído', value: completedTasksCount, color: '#10b981' }
  ].filter(d => d.value > 0);

  // Priority chart data
  const priorityDistribution = {
    'Baixa': tasks.filter(t => t.priority === 'Baixa').length,
    'Média': tasks.filter(t => t.priority === 'Média').length,
    'Alta': tasks.filter(t => t.priority === 'Alta').length,
    'Urgente': tasks.filter(t => t.priority === 'Urgente').length
  };

  const priorityBarData = Object.entries(priorityDistribution).map(([name, value]) => ({
    name,
    Quantidade: value
  }));

  // Tasks per Bucket data
  const bucketTasksData = buckets.map(b => ({
    name: b.name,
    Quantidade: tasks.filter(t => t.bucketId === b.id).length
  }));

  // Tasks per Member
  const memberTasksData = users.map(u => ({
    name: u.displayName,
    Quantidade: tasks.filter(t => t.assigneeId === u.uid).length
  })).sort((a, b) => b.Quantidade - a.Quantidade).slice(0, 8);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans relative">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#0e1017] border-b border-slate-800 px-4 py-2 sm:px-6 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <CompanyLogo size="sm" showText={false} className="shrink-0 scale-90" />
          <div>
            <h1 className="text-sm font-bold text-slate-100 flex items-center gap-1.5 tracking-wider uppercase font-mono">
              A.M <span className="text-amber-500 font-semibold">Projetos & Engenharia</span>
            </h1>
            <p className="text-[9px] text-slate-400 leading-none mt-1 font-semibold uppercase tracking-wider">Gestão Integrada de Obras & Projetos</p>
          </div>
        </div>

        {/* Dynamic Navigation Tabs */}
        <div className="hidden md:flex bg-[#05060a] p-0.5 rounded border border-slate-800">
          <button
            onClick={() => setActiveTab('board')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'board' ? 'bg-amber-500 text-[#07080d] shadow-sm shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid size={13} />
            Quadro (Board)
          </button>
          <button
            onClick={() => setActiveTab('charts')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'charts' ? 'bg-amber-500 text-[#07080d] shadow-sm shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart2 size={13} />
            Gráficos (Charts)
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'members' ? 'bg-amber-500 text-[#07080d] shadow-sm shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users size={13} />
            Membros ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'chat' ? 'bg-amber-500 text-[#07080d] shadow-sm shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare size={13} />
            Chat Global
          </button>
        </div>

        {/* User profile actions */}
        <div className="flex items-center gap-3">
          {currentProfile && (
            <div className="flex items-center gap-2 border-r border-slate-800 pr-3">
              <img 
                src={currentProfile.photoURL} 
                alt={currentProfile.displayName} 
                className="w-8 h-8 rounded-full border border-amber-500/30 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-slate-200 leading-none">{currentProfile.displayName}</p>
                <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">{currentProfile.role || 'Responsável'}</p>
              </div>
            </div>
          )}

          <button
            onClick={toggleTheme}
            className="flex items-center justify-center bg-slate-950 border border-slate-800 hover:bg-slate-900 text-amber-500 hover:text-amber-400 p-1.5 rounded transition-all cursor-pointer"
            title={theme === 'light' ? 'Ativar Modo Escuro' : 'Ativar Modo Claro'}
          >
            {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1 bg-slate-950 border border-slate-800 hover:bg-slate-900 text-rose-400 hover:text-rose-300 px-2.5 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            title="Sair do aplicativo"
          >
            <LogOut size={13} />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Mobile navigation tab buttons */}
      <div className="md:hidden flex bg-[#0e1017] border-b border-slate-800/80 p-1">
        <button
          onClick={() => setActiveTab('board')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'board' ? 'bg-amber-500 text-[#07080d]' : 'text-slate-400'
          }`}
        >
          <LayoutGrid size={12} />
          Quadro
        </button>
        <button
          onClick={() => setActiveTab('charts')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'charts' ? 'bg-amber-500 text-[#07080d]' : 'text-slate-400'
          }`}
        >
          <BarChart2 size={12} />
          Gráficos
        </button>
        <button
          onClick={() => setActiveTab('members')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'members' ? 'bg-amber-500 text-[#07080d]' : 'text-slate-400'
          }`}
        >
          <Users size={12} />
          Membros ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'chat' ? 'bg-amber-500 text-[#07080d]' : 'text-slate-400'
          }`}
        >
          <MessageSquare size={12} />
          Chat Global
        </button>
      </div>

      {/* Sub Header Search Filters (only visible for board and charts) */}
      {activeTab === 'board' && (
        <div className="bg-slate-900/40 border-b border-slate-800 px-4 py-3 sm:px-6 flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar tarefas..."
                className="w-full text-xs bg-slate-950 border border-slate-800 rounded px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500 text-slate-200 placeholder-slate-600"
              />
            </div>

            {/* Priority filter */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="text-xs bg-slate-950 border border-slate-800 rounded px-2 py-1.5 focus:outline-none text-slate-300 font-semibold cursor-pointer focus:ring-1 focus:ring-amber-500"
            >
              <option value="all">Todas Prioridades</option>
              <option value="Baixa">Prioridade Baixa</option>
              <option value="Média">Prioridade Média</option>
              <option value="Alta">Prioridade Alta</option>
              <option value="Urgente">Prioridade Urgente</option>
            </select>

            {/* Assignee filter */}
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="text-xs bg-slate-950 border border-slate-800 rounded px-2 py-1.5 focus:outline-none text-slate-300 font-semibold cursor-pointer focus:ring-1 focus:ring-amber-500"
            >
              <option value="all">Todos Responsáveis</option>
              <option value="unassigned">Sem Responsável</option>
              {users.map(u => (
                <option key={u.uid} value={u.uid}>{u.displayName}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setIsCreatingBucket(true)}
            className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-[#07080d] font-black text-[10px] px-3.5 py-1.5 rounded uppercase tracking-wider shadow shadow-amber-500/5 transition-all cursor-pointer"
          >
            <Plus size={13} />
            Novo Balde (Coluna)
          </button>
        </div>
      )}

      {/* Main Tab Contents */}
      <main className="flex-1 p-4 sm:p-6 overflow-hidden flex flex-col">
        {/* TAB 1: BOARD / KANBAN */}
        {activeTab === 'board' && (
          <div className="flex-1 flex gap-4 overflow-x-auto pb-4 items-start select-none">
            {/* Columns List */}
            {buckets.map((bucket) => {
              const bucketTasks = filteredTasks.filter(t => t.bucketId === bucket.id);
              return (
                <div 
                  key={bucket.id} 
                  onDragOver={(e) => handleDragOver(e, bucket.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, bucket.id)}
                  className={`flex-col rounded-lg p-3 w-[280px] sm:w-[310px] shrink-0 max-h-[80vh] overflow-y-auto flex space-y-3 transition-all duration-200 ${
                    activeDragBucketId === bucket.id
                      ? 'bg-amber-950/20 border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.15)] ring-2 ring-amber-500/20'
                      : 'bg-slate-900/55 border-slate-800/80'
                  }`}
                >
                  {/* Bucket Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    {editingBucketId === bucket.id ? (
                      <div className="flex items-center gap-1 flex-1">
                        <input
                          type="text"
                          value={editingBucketName}
                          onChange={(e) => setEditingBucketName(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSaveBucketName(bucket.id)}
                          className="text-xs bg-slate-950 border border-amber-500 rounded px-1.5 py-0.5 text-slate-100 font-bold flex-1"
                          autoFocus
                        />
                        <button 
                          onClick={() => handleSaveBucketName(bucket.id)}
                          className="p-1 bg-amber-500 text-[#07080d] rounded cursor-pointer"
                        >
                          <Check size={10} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase">
                          {bucket.name}
                        </h3>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-800/60 text-slate-400 border border-slate-850">
                          {bucketTasks.length}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleStartEditBucketName(bucket)}
                        className="text-slate-500 hover:text-amber-400 p-1 rounded transition-colors cursor-pointer"
                        title="Renomear balde"
                      >
                        <Edit2 size={11} />
                      </button>
                      <button
                        onClick={() => handleDeleteBucketAction(bucket.id)}
                        className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors cursor-pointer"
                        title="Remover balde"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>

                  {/* Tasks in Bucket */}
                  <div className="space-y-2.5 overflow-y-auto pr-0.5 flex-1 min-h-[100px]">
                    {bucketTasks.length === 0 ? (
                      <div className="h-20 border border-dashed border-slate-800/60 rounded flex flex-col items-center justify-center p-3 text-slate-600">
                        <p className="text-[10px] font-semibold uppercase tracking-wider">Arraste ou crie</p>
                        <p className="text-[9px] mt-0.5">tarefas aqui</p>
                      </div>
                    ) : (
                      bucketTasks.map((task) => {
                        const assignee = users.find(u => u.uid === task.assigneeId);
                        const completedCount = (task.checklist || []).filter(c => c.completed).length;
                        const totalCount = (task.checklist || []).length;
                        
                        // Check if task is overdue
                        let isOverdue = false;
                        if (task.dueDate && task.status !== 'Concluído') {
                          const today = new Date().toISOString().split('T')[0];
                          isOverdue = task.dueDate < today;
                        }

                        return (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, task.id)}
                            onDragEnd={() => setActiveDragBucketId(null)}
                            className={`group border-l-3 p-3.5 rounded-lg border border-slate-800/90 shadow-sm cursor-pointer hover:border-amber-500/60 transition-all duration-200 text-left flex flex-col space-y-3 relative select-none ${
                              task.status === 'Concluído'
                                ? 'border-l-emerald-500 bg-emerald-950/5 opacity-70 hover:opacity-100'
                                : task.status === 'Em Andamento'
                                  ? 'border-l-amber-500 bg-amber-950/5'
                                  : 'border-l-slate-600 bg-slate-900/40'
                            }`}
                            onClick={() => setSelectedTask(task)}
                          >
                            {/* Tags labels row */}
                            {task.labels && task.labels.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {task.labels.map(l => (
                                  <span 
                                    key={l} 
                                    className={`text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                      l === 'Design' || l === 'Marketing' ? 'bg-amber-950/50 text-amber-400 border-amber-900/30' :
                                      l === 'Engenharia' ? 'bg-emerald-950/50 text-emerald-400 border-emerald-900/30' :
                                      l === 'Financeiro' ? 'bg-rose-950/50 text-rose-400 border-rose-900/30' :
                                      l === 'Projeto Arquitetura' || l === 'Obras' ? 'bg-violet-950/50 text-violet-400 border-violet-900/30' :
                                      l === 'Planejamento' ? 'bg-sky-950/50 text-sky-400 border-sky-900/30' :
                                      l === 'Comercial' ? 'bg-cyan-950/50 text-cyan-400 border-cyan-900/30' :
                                      l === 'TI / Tecnologia' ? 'bg-indigo-950/50 text-indigo-400 border-indigo-900/30' :
                                      l === 'Suporte' ? 'bg-fuchsia-950/50 text-fuchsia-400 border-fuchsia-900/30' :
                                      'bg-slate-950 text-slate-400 border-slate-850'
                                    }`}
                                  >
                                    {l}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Task Title */}
                            <div>
                              <h4 className={`text-xs font-bold leading-normal tracking-wide text-slate-100 ${
                                task.status === 'Concluído' ? 'line-through text-slate-500' : ''
                              }`}>
                                {task.title}
                              </h4>
                              {task.description && (
                                <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                                  {task.description}
                                </p>
                              )}
                            </div>

                            {/* Progress bar / Checklist indicator */}
                            {totalCount > 0 && (
                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[8px] font-bold text-slate-500">
                                  <span>Checklist</span>
                                  <span>{completedCount}/{totalCount} ({Math.round((completedCount/totalCount)*100)}%)</span>
                                </div>
                                <div className="w-full h-1 bg-slate-950 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-emerald-500" 
                                    style={{ width: `${(completedCount/totalCount)*100}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Bottom row: Dates, assignee, comments, move quick selectors */}
                            <div className="flex items-center justify-between border-t border-slate-800/40 pt-2.5">
                              {/* Date and Comments badges */}
                              <div className="flex items-center gap-2">
                                {task.dueDate && (
                                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1 font-mono ${
                                    isOverdue 
                                      ? 'bg-rose-950/55 text-rose-400 border border-rose-900/30' 
                                      : 'bg-slate-950 text-slate-500 border border-slate-850'
                                  }`} title="Vencimento">
                                    <Calendar size={10} />
                                    {task.dueDate.split('-').reverse().slice(0, 2).join('/')}
                                  </span>
                                )}

                                {task.comments && task.comments.length > 0 && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-850 text-slate-500 inline-flex items-center gap-1" title="Mensagens">
                                    <MessageSquare size={10} />
                                    {task.comments.length}
                                  </span>
                                )}
                              </div>

                              {/* Assignee and Action Arrow Controls */}
                              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                {/* Quick movement controls */}
                                <div className="flex items-center bg-slate-950 border border-slate-850 rounded p-0.5 md:opacity-0 md:group-hover:opacity-100 opacity-100 transition-opacity">
                                  <button
                                    onClick={() => handleMoveTaskBucket(task, 'left')}
                                    className="p-1 text-slate-400 hover:text-indigo-400 active:scale-95 transition-all cursor-pointer"
                                    title="Mover para esquerda"
                                  >
                                    <ChevronLeft size={12} />
                                  </button>
                                  <button
                                    onClick={() => handleMoveTaskBucket(task, 'right')}
                                    className="p-1 text-slate-400 hover:text-indigo-400 active:scale-95 transition-all cursor-pointer"
                                    title="Mover para direita"
                                  >
                                    <ChevronRight size={12} />
                                  </button>
                                </div>

                                {/* Assignee Avatar */}
                                {assignee ? (
                                  <img 
                                    src={assignee.photoURL} 
                                    alt={assignee.displayName}
                                    title={`Responsável: ${assignee.displayName}`}
                                    className="w-5.5 h-5.5 rounded-full border border-slate-800 object-cover shrink-0"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div 
                                    className="w-5.5 h-5.5 rounded-full bg-slate-950 border border-slate-850 flex items-center justify-center text-[8px] text-slate-600 font-bold" 
                                    title="Sem responsável atribuído"
                                  >
                                    +
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Add task trigger */}
                  <div className="pt-1.5">
                    {addingTaskToBucketId === bucket.id ? (
                      <div className="space-y-2 bg-slate-950 p-2.5 border border-slate-800 rounded animate-fadeIn">
                        <input
                          type="text"
                          value={newTaskTitle}
                          onChange={(e) => setNewTaskTitle(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddTaskSubmit(bucket.id)}
                          placeholder="Digite o título da tarefa..."
                          className="w-full text-xs bg-slate-900 border border-slate-800 rounded p-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                          autoFocus
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => setAddingTaskToBucketId(null)}
                            className="bg-slate-900 hover:bg-slate-850 text-slate-400 text-[10px] px-2 py-1 rounded font-bold uppercase transition-colors cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => handleAddTaskSubmit(bucket.id)}
                            className="bg-amber-500 hover:bg-amber-600 text-[#07080d] text-[10px] px-3 py-1 rounded font-black uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setAddingTaskToBucketId(bucket.id);
                          setNewTaskTitle('');
                        }}
                        className="w-full py-1.5 hover:bg-amber-500/10 text-amber-500 hover:text-amber-400 border border-dashed border-amber-950/40 hover:border-amber-800 rounded text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={11} />
                        Adicionar Tarefa
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Create bucket input card */}
            {isCreatingBucket ? (
              <form 
                onSubmit={handleAddBucketSubmit}
                className="bg-slate-900 border border-slate-800 rounded-lg p-3.5 w-[280px] sm:w-[310px] shrink-0 space-y-3 animate-fadeIn"
              >
                <h3 className="text-xs font-black text-slate-200 uppercase tracking-widest">Criar Nova Coluna</h3>
                <input
                  type="text"
                  value={newBucketName}
                  onChange={(e) => setNewBucketName(e.target.value)}
                  placeholder="Nome do Balde (ex: Projetos Hidros)"
                  className="w-full text-xs bg-slate-950 border border-slate-850 rounded p-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                  autoFocus
                  required
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsCreatingBucket(false)}
                    className="bg-slate-950 hover:bg-slate-900 text-slate-400 text-[10px] px-3 py-1.5 rounded font-bold uppercase cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-amber-500 hover:bg-amber-600 text-[#07080d] text-[10px] px-4 py-1.5 rounded font-black uppercase tracking-wider cursor-pointer shadow shadow-amber-500/10"
                  >
                    Salvar Coluna
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setIsCreatingBucket(true)}
                className="w-[280px] sm:w-[310px] shrink-0 h-32 border border-dashed border-slate-800/80 hover:border-amber-500/50 hover:bg-amber-950/5 rounded-lg flex flex-col items-center justify-center p-5 text-slate-500 hover:text-amber-400 transition-all cursor-pointer"
              >
                <Plus size={18} className="mb-2" />
                <span className="text-xs font-black uppercase tracking-wider">Criar Novo Balde</span>
                <span className="text-[10px] text-slate-600 mt-1 uppercase tracking-widest font-mono text-[8px]">Organização AM Engenharia</span>
              </button>
            )}
          </div>
        )}

        {/* TAB 2: CHARTS & ANALYTICS */}
        {activeTab === 'charts' && (
          <div className="flex-1 space-y-6 overflow-y-auto pb-6">
            {/* Top overview statistics cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded p-4 flex flex-col justify-between">
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Total de Tarefas</span>
                <p className="text-2xl font-bold text-slate-200 mt-2 font-mono">{totalTasksCount}</p>
                <span className="text-[10px] text-slate-400 font-semibold mt-1">Registradas no sistema</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded p-4 flex flex-col justify-between">
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider text-emerald-400">Concluídas</span>
                <p className="text-2xl font-bold text-emerald-400 mt-2 font-mono">{completedTasksCount}</p>
                <span className="text-[10px] text-emerald-500/80 font-bold mt-1 uppercase tracking-wider">
                  {totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0}% de taxa de entrega
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded p-4 flex flex-col justify-between">
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider text-amber-400">Em Andamento</span>
                <p className="text-2xl font-bold text-amber-400 mt-2 font-mono">{inProgressTasksCount}</p>
                <span className="text-[10px] text-slate-400 font-semibold mt-1">Sendo resolvidas agora</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded p-4 flex flex-col justify-between">
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">Não Iniciadas</span>
                <p className="text-2xl font-bold text-slate-200 mt-2 font-mono">{notStartedTasksCount}</p>
                <span className="text-[10px] text-slate-400 font-semibold mt-1">Na fila de prioridade</span>
              </div>
            </div>

            {/* Recharts widgets grids */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Task status pie chart distribution */}
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col h-[320px]">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest mb-4">
                  Distribuição por Status
                </h3>
                <div className="flex-1 flex items-center justify-center">
                  {statusPieData.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem tarefas para exibir no gráfico</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {statusPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', fontSize: '11px' }}
                        />
                        <Legend 
                          verticalAlign="bottom" 
                          height={36} 
                          formatter={(value) => <span className="text-xs text-slate-400 font-semibold">{value}</span>}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Priority Bar Chart */}
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col h-[320px]">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest mb-4">
                  Tarefas por Prioridade
                </h3>
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityBarData}>
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} allowDecimals={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', fontSize: '11px' }}
                      />
                      <Bar dataKey="Quantidade" fill="#6366f1" radius={[4, 4, 0, 0]}>
                        {priorityBarData.map((entry, index) => {
                          const pColors: Record<string, string> = {
                            'Baixa': '#475569',
                            'Média': '#3b82f6',
                            'Alta': '#f59e0b',
                            'Urgente': '#ef4444'
                          };
                          return <Cell key={`cell-${index}`} fill={pColors[entry.name] || '#6366f1'} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Tasks per Column/Bucket */}
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col h-[320px]">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest mb-4">
                  Carga de Trabalho por Balde (Coluna)
                </h3>
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bucketTasksData}>
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} allowDecimals={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', fontSize: '11px' }}
                      />
                      <Bar dataKey="Quantidade" fill="#a855f7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Tasks per Team Member */}
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col h-[320px]">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest mb-4">
                  Distribuição de Responsabilidade (Top Membros)
                </h3>
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={memberTasksData} layout="vertical">
                      <XAxis type="number" stroke="#94a3b8" fontSize={10} tickLine={false} allowDecimals={false} />
                      <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={10} tickLine={false} width={100} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f1f5f9', fontSize: '11px' }}
                      />
                      <Bar dataKey="Quantidade" fill="#10b981" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TEAM MEMBERS */}
        {activeTab === 'members' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto pb-6 items-start">
            
            {/* Team member list */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between bg-slate-900/40 p-3 border border-slate-800 rounded">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest flex items-center gap-1.5">
                  <Users size={14} className="text-amber-500" /> Membros Ativos do Time ({users.length})
                </h3>
                <span className="text-[10px] font-mono font-bold text-amber-400 bg-amber-950/50 border border-amber-900/30 px-2 py-0.5 rounded">
                  Todos Sincronizados
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {users.map((member) => {
                  const memberTasksCount = tasks.filter(t => t.assigneeId === member.uid).length;
                  const memberCompletedCount = tasks.filter(t => t.assigneeId === member.uid && t.status === 'Concluído').length;
                  const isCEO = member.role === 'CEO' || 
                                member.email?.toLowerCase() === 'lukasmatozinhos@gmail.com' || 
                                member.email?.toLowerCase() === 'lukasmatozinhos3@gmail.com';

                  return (
                    <div 
                      key={member.uid} 
                      className={`border rounded-lg p-4 flex gap-3 items-center transition-all ${
                        isCEO 
                          ? 'border-amber-500 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 shadow-lg shadow-amber-500/5' 
                          : 'bg-slate-900 border-slate-800/85 hover:border-slate-700'
                      }`}
                    >
                      <div className="relative group/avatar">
                        <img 
                          src={member.photoURL} 
                          alt={member.displayName} 
                          className={`w-12 h-12 rounded-full object-cover shrink-0 border-2 transition-all duration-300 ${
                            isCEO ? 'border-amber-400 p-0.5' : 'border-slate-850'
                          }`}
                          referrerPolicy="no-referrer"
                        />
                        {isCEO && (
                          <div className="absolute -top-1 -right-1 bg-amber-500 text-slate-950 rounded-full p-0.5 shadow border border-slate-900" title="CEO / Administrador">
                            <Sparkles size={10} className="text-slate-950" />
                          </div>
                        )}
                        
                        {/* Camera upload overlay for changing the member profile photo */}
                        <label className="absolute inset-0 bg-slate-950/70 rounded-full flex flex-col items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-all duration-250 cursor-pointer text-amber-500 hover:text-amber-400 border border-amber-500/30">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                try {
                                  const compressed = await compressImage(file);
                                  await upsertUserProfile({
                                    ...member,
                                    photoURL: compressed
                                  });
                                } catch (err) {
                                  console.error("Erro ao comprimir imagem de perfil:", err);
                                }
                              }
                            }}
                          />
                          <Upload size={12} />
                          <span className="text-[6px] font-bold uppercase tracking-wider mt-0.5">Alt.</span>
                        </label>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-100 truncate leading-tight flex items-center gap-1.5">
                          {member.displayName}
                          {isCEO && (
                            <span className="text-[8px] font-black bg-amber-950 text-amber-400 border border-amber-500/40 px-1.5 py-0.5 rounded shadow-sm">
                              CEO
                            </span>
                          )}
                        </h4>
                        <div className="relative inline-block mt-0.5 max-w-full">
                          <select
                            value={member.role || 'Membro do Time'}
                            onChange={async (e) => {
                              const newRole = e.target.value;
                              try {
                                await upsertUserProfile({
                                  ...member,
                                  role: newRole
                                });
                              } catch (err) {
                                console.error("Erro ao alterar cargo:", err);
                              }
                            }}
                            className="appearance-none bg-[#05060a] hover:bg-slate-950 text-[10px] text-amber-500 hover:text-amber-400 font-bold uppercase tracking-wider px-2 py-0.5 pr-6 rounded border border-slate-800/80 cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all truncate max-w-full"
                            title="Clique para alterar o cargo"
                          >
                            {/* Only allow CEO option if this member has Lucas's name and email */}
                            {((member.email?.toLowerCase() === 'lukasmatozinhos@gmail.com' || member.email?.toLowerCase() === 'lukasmatozinhos3@gmail.com') &&
                              (member.displayName?.toLowerCase().includes('lucas') || member.displayName?.toLowerCase().includes('lukas')) &&
                              member.displayName?.toLowerCase().includes('matozinhos')) && (
                              <option value="CEO" className="bg-[#05060a] text-slate-200">CEO / Diretor Geral</option>
                            )}
                            <option value="Coordenador de Projetos" className="bg-[#05060a] text-slate-200">Coordenador de Projetos</option>
                            <option value="Coordenador de Marketing" className="bg-[#05060a] text-slate-200">Coordenador de Marketing</option>
                            <option value="Consultor de Marketing" className="bg-[#05060a] text-slate-200">Consultor de Marketing</option>
                            <option value="Arquiteto Líder" className="bg-[#05060a] text-slate-200">Arquiteto Líder</option>
                            <option value="Designer de Interiores" className="bg-[#05060a] text-slate-200">Designer de Interiores</option>
                            <option value="Estagiário" className="bg-[#05060a] text-slate-200">Estagiário</option>
                            <option value="Financeiro" className="bg-[#05060a] text-slate-200">Financeiro</option>
                            <option value="Membro do Time" className="bg-[#05060a] text-slate-200">Membro do Time</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-1.5 text-slate-500">
                            <svg className="h-3 w-3 fill-current" viewBox="0 0 20 20">
                              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                            </svg>
                          </div>
                        </div>
                        <p className="text-[9px] text-slate-500 font-mono truncate">
                          {member.email}
                        </p>
                      </div>

                      {/* Actions and Summary */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right bg-slate-950 p-2 border border-slate-850 rounded">
                          <p className="text-[14px] font-mono font-bold text-slate-200 leading-none">
                            {memberTasksCount}
                          </p>
                          <p className="text-[8px] text-slate-500 uppercase font-bold tracking-wider mt-1">Tarefas</p>
                          {memberTasksCount > 0 && (
                            <p className="text-[8px] text-emerald-400 font-bold mt-0.5">
                              {memberCompletedCount} OK
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => setUserToDelete(member)}
                          className="p-2 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer flex items-center justify-center border border-transparent hover:border-rose-500/20"
                          title={member.uid === currentUser?.uid ? "Excluir meu próprio cadastro" : "Excluir este membro"}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Create new mock user form (very useful to seed team and assign cards) */}
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
              <div className="border-b border-slate-800 pb-2.5">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest flex items-center gap-1.5">
                  <Plus size={14} className="text-amber-500" /> Adicionar Novo Membro
                </h3>
                <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                  Crie e registre perfis de parceiros ou colaboradores adicionais para delegar tarefas.
                </p>
              </div>

              <form onSubmit={handleCreateMockMemberSubmit} className="space-y-3.5">
                {/* Member Name */}
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Ex: Clara Rezende"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                    required
                  />
                </div>

                {/* Member Role */}
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Cargo / Função
                  </label>
                  <select
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                  >
                    <option value="Arquiteto Pleno">Arquiteto Pleno</option>
                    <option value="Arquiteto Sênior">Arquiteto Sênior</option>
                    <option value="Engenheiro Calculista">Engenheiro Calculista</option>
                    <option value="Estagiário de Design">Estagiário de Design</option>
                    <option value="Mestre de Obras">Mestre de Obras</option>
                    <option value="Consultor Comercial">Consultor Comercial</option>
                    <option value="Coordenador de Marketing">Coordenador de Marketing</option>
                    <option value="Consultor de Marketing">Consultor de Marketing</option>
                  </select>
                </div>

                {/* Member Email */}
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    E-mail do Membro (Opcional)
                  </label>
                  <input
                    type="email"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="clara@empresa.com"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded p-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>

                {/* Avatar presets */}
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Selecione o Avatar
                  </label>
                  <div className="grid grid-cols-4 gap-2 bg-slate-950 p-2 border border-slate-800 rounded">
                    {PRESETS_AVATARS_CREATION.map((avatarUrl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setNewMemberAvatar(avatarUrl)}
                        className={`relative w-9 h-9 rounded-full overflow-hidden border-2 transition-all p-0.5 cursor-pointer flex items-center justify-center ${
                          newMemberAvatar === avatarUrl ? 'border-amber-500 bg-amber-950/30' : 'border-transparent hover:border-slate-700'
                        }`}
                      >
                        <img src={avatarUrl} alt="Avatar Preset" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit member */}
                <button
                  type="submit"
                  className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-[#07080d] font-black text-[10px] rounded uppercase tracking-wider transition-all shadow cursor-pointer mt-2 shadow-amber-500/10"
                >
                  Registrar Membro no BD
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 4: CHAT GLOBAL */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col p-3 sm:p-4 overflow-hidden h-[calc(100vh-140px)] md:h-[calc(100vh-90px)]">
            <GlobalChat chatMessages={chatMessages} users={users} theme={theme} />
          </div>
        )}
      </main>

      {/* Task Details Side Slider/Modal */}
      {selectedTask && (
        <TaskDetailsModal
          task={selectedTask}
          buckets={buckets}
          users={users}
          onClose={() => setSelectedTask(null)}
          onUpdate={async (id, updates) => {
            await updateTask(id, updates);
            // Sync with current locally tracked selectedTask so modal updates in real-time
            setSelectedTask(prev => prev && prev.id === id ? { ...prev, ...updates } : prev);
          }}
          onDelete={async (id) => {
            await deleteTask(id);
            setSelectedTask(null);
          }}
        />
      )}

      {/* Non-blocking Bucket Deletion Confirmation Modal */}
      {bucketToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-sm w-full shadow-2xl animate-scaleUp">
            <div className="flex items-start gap-3 text-rose-400 mb-4">
              <AlertCircle size={24} className="shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-100">Excluir Coluna / Balde?</h3>
                <p className="text-xs text-slate-400 mt-1">Deseja realmente remover esta coluna de tarefas de forma permanente? Esta ação não poderá ser desfeita.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setBucketToDelete(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  await deleteBucket(bucketToDelete);
                  setBucketToDelete(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded shadow-md transition-all cursor-pointer"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Bucket Deletion Error Modal */}
      {bucketDeleteError && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-sm w-full shadow-2xl animate-scaleUp">
            <div className="flex items-start gap-3 text-amber-400 mb-4">
              <AlertCircle size={24} className="shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-100">Ação não permitida</h3>
                <p className="text-xs text-slate-400 mt-1">{bucketDeleteError}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setBucketDeleteError(null)}
                className="px-4 py-1.5 text-xs font-black bg-amber-500 hover:bg-amber-600 text-[#07080d] rounded shadow-md transition-all cursor-pointer shadow-amber-500/10"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Deletion Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-sm w-full shadow-2xl animate-scaleUp font-sans">
            <div className="flex items-start gap-3 text-rose-500 mb-4">
              <AlertTriangle size={24} className="shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-100">Excluir Cadastro?</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Deseja realmente excluir o cadastro de <strong className="text-slate-200">{userToDelete.displayName}</strong> de forma permanente?
                </p>
                {userToDelete.uid === currentUser?.uid && (
                  <p className="text-[11px] text-amber-500 font-bold mt-2 bg-amber-950/20 border border-amber-900/30 p-2 rounded">
                    Atenção: Você está excluindo seu próprio cadastro ativo. Você será deslogado e redirecionado para a tela de login.
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setUserToDelete(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  const uidToDelete = userToDelete.uid;
                  const isSelf = uidToDelete === currentUser?.uid;
                  await deleteUserProfile(uidToDelete);
                  setUserToDelete(null);
                  if (isSelf) {
                    auth.signOut();
                  }
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded shadow-md transition-all cursor-pointer shadow-rose-500/10"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING COLLAPSIBLE CHAT WIDGET (Only when not in full-screen chat tab) */}
      {activeTab !== 'chat' && (
        <div className="fixed bottom-6 right-6 z-45 flex flex-col items-end">
          {/* Slide-up Floating Chat window */}
          {isFloatingChatOpen && (
            <div className="w-[320px] sm:w-[400px] h-[520px] bg-[#0e1017] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col mb-3 transition-all duration-300 transform scale-100 origin-bottom-right">
              {/* Floating Chat Header */}
              <div className="bg-[#05060a] border-b border-slate-800 px-4 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></div>
                  <span className="text-[10px] font-black uppercase tracking-wider font-mono text-slate-200">
                    Chat Global Integrado
                  </span>
                </div>
                <button 
                  onClick={() => setIsFloatingChatOpen(false)}
                  className="text-rose-400 hover:text-rose-300 text-[10px] font-bold px-1.5 py-0.5 rounded hover:bg-slate-900 border border-slate-800"
                >
                  Fechar [X]
                </button>
              </div>

              {/* Chat View content */}
              <div className="flex-1 overflow-hidden h-full">
                <GlobalChat chatMessages={chatMessages} users={users} theme={theme} />
              </div>
            </div>
          )}

          {/* Floating Toggle Button */}
          <button
            onClick={() => setIsFloatingChatOpen(prev => !prev)}
            className="flex items-center gap-2 px-4 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-105 active:scale-95 cursor-pointer font-black text-xs uppercase tracking-wider border border-amber-600 group"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-950 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-950"></span>
            </span>
            <MessageSquare size={16} className="text-slate-950" />
            <span>Chat Global</span>
          </button>
        </div>
      )}
    </div>
  );
}
