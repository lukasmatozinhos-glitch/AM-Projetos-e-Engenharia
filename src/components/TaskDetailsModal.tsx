import React, { useState } from 'react';
import { PlannerTask, PlannerBucket, UserProfile, ChecklistItem, TaskComment, TaskPriority, TaskStatus } from '../types';
import { auth } from '../lib/firebase';
import { 
  X, Calendar, CheckSquare, MessageSquare, Trash2, Tag, 
  AlertCircle, ArrowRightLeft, Plus, Check, MessageCircle, UserPlus, Clock
} from 'lucide-react';

interface TaskDetailsModalProps {
  task: PlannerTask;
  buckets: PlannerBucket[];
  users: UserProfile[];
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<PlannerTask>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PREDEFINED_LABELS = [
  { name: 'Projeto Arquitetura', color: 'bg-violet-500/20 text-violet-300 border-violet-500/30' },
  { name: 'Design', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { name: 'Engenharia', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  { name: 'Marketing', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { name: 'Financeiro', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  { name: 'Obras', color: 'bg-violet-500/20 text-violet-300 border-violet-500/30' },
  { name: 'Planejamento', color: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
  { name: 'Comercial', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  { name: 'TI / Tecnologia', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  { name: 'Suporte', color: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30' },
  { name: 'Administrativo', color: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
];

export function TaskDetailsModal({ task, buckets, users, onClose, onUpdate, onDelete }: TaskDetailsModalProps) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [bucketId, setBucketId] = useState(task.bucketId);
  const [assigneeId, setAssigneeId] = useState(task.assigneeId || '');
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [startDate, setStartDate] = useState(task.startDate || '');
  const [dueDate, setDueDate] = useState(task.dueDate || '');
  
  // Deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  // Checklist states
  const [newChecklistItem, setNewChecklistItem] = useState('');
  
  // Comment states
  const [newComment, setNewComment] = useState('');

  const currentUser = auth.currentUser;
  const dbUser = users.find(u => u.uid === currentUser?.uid);

  // Active labels
  const [selectedLabels, setSelectedLabels] = useState<string[]>(task.labels || []);

  const handleFieldChange = async (fieldName: string, value: any) => {
    const updates: Partial<PlannerTask> = { [fieldName]: value };
    await onUpdate(task.id, updates);
  };

  const handleToggleLabel = async (labelName: string) => {
    let newLabels;
    if (selectedLabels.includes(labelName)) {
      newLabels = selectedLabels.filter(l => l !== labelName);
    } else {
      newLabels = [...selectedLabels, labelName];
    }
    setSelectedLabels(newLabels);
    await onUpdate(task.id, { labels: newLabels });
  };

  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistItem.trim()) return;

    const newItem: ChecklistItem = {
      id: "ch_" + Math.random().toString(36).substring(2, 9),
      text: newChecklistItem.trim(),
      completed: false
    };

    const updatedChecklist = [...(task.checklist || []), newItem];
    await onUpdate(task.id, { checklist: updatedChecklist });
    setNewChecklistItem('');
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    const updatedChecklist = (task.checklist || []).map(item => {
      if (item.id === itemId) {
        return { ...item, completed: !item.completed };
      }
      return item;
    });
    await onUpdate(task.id, { checklist: updatedChecklist });
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    const updatedChecklist = (task.checklist || []).filter(item => item.id !== itemId);
    await onUpdate(task.id, { checklist: updatedChecklist });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const commentAuthorName = dbUser?.displayName || currentUser?.displayName || currentUser?.email || "Usuário";
    const commentAuthorPhoto = dbUser?.photoURL || "https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda";

    const comment: TaskComment = {
      id: "com_" + Math.random().toString(36).substring(2, 9),
      userId: currentUser?.uid || "anonymous",
      userName: commentAuthorName,
      userPhoto: commentAuthorPhoto,
      text: newComment.trim(),
      createdAt: new Date().toISOString()
    };

    const updatedComments = [comment, ...(task.comments || [])];
    await onUpdate(task.id, { comments: updatedComments });
    setNewComment('');
  };

  const handleDeleteTask = async () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    await onDelete(task.id);
    onClose();
  };

  // Calculate checklist progress
  const checklist = task.checklist || [];
  const completedCount = checklist.filter(item => item.completed).length;
  const totalCount = checklist.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Selected Assignee profile
  const activeAssignee = users.find(u => u.uid === assigneeId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end font-sans">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Slide-out Panel */}
      <div className="relative w-full max-w-xl h-full bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col z-10 animate-slideLeft">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex-1 mr-4">
            <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest block mb-1">
              Editar Tarefa
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => handleFieldChange('title', title)}
              className="w-full text-base font-bold bg-transparent text-slate-100 focus:outline-none focus:border-b focus:border-amber-500 py-0.5 border-b border-transparent font-sans"
              placeholder="Título da Tarefa"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDeleteTask}
              className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/20 transition-all cursor-pointer"
              title="Excluir tarefa"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-all cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Inline Delete Confirmation */}
        {showDeleteConfirm && (
          <div className="bg-rose-950/90 border-b border-rose-800/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="text-rose-400 shrink-0 mt-0.5" size={18} />
              <div>
                <h4 className="text-xs font-bold text-rose-200">Excluir esta tarefa permanente?</h4>
                <p className="text-[10px] text-rose-300/80 font-medium">Esta ação não poderá ser desfeita e removerá todos os dados.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:text-white hover:bg-slate-850 rounded transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-2.5 py-1 text-[10px] font-bold bg-rose-600 hover:bg-rose-500 text-white rounded shadow-md hover:shadow-rose-600/10 transition-all cursor-pointer"
              >
                Excluir
              </button>
            </div>
          </div>
        )}

        {/* Content Area - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Status, Priority & Bucket details */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-950/30 border border-slate-800/80 rounded-lg p-3.5">
            {/* Status Selector */}
            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                Progresso
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const val = e.target.value as TaskStatus;
                  setStatus(val);
                  handleFieldChange('status', val);
                }}
                className="w-full text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-800 rounded p-1.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
              >
                <option value="Não Iniciado">Não Iniciado</option>
                <option value="Em Andamento">Em Andamento</option>
                <option value="Concluído">Concluído</option>
              </select>
            </div>

            {/* Priority Selector */}
            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => {
                  const val = e.target.value as TaskPriority;
                  setPriority(val);
                  handleFieldChange('priority', val);
                }}
                className="w-full text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-800 rounded p-1.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
              >
                <option value="Baixa">Baixa</option>
                <option value="Média">Média</option>
                <option value="Alta">Alta</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>

            {/* Bucket Location Selector */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                Balde (Coluna)
              </label>
              <select
                value={bucketId}
                onChange={(e) => {
                  const val = e.target.value;
                  setBucketId(val);
                  handleFieldChange('bucketId', val);
                }}
                className="w-full text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-800 rounded p-1.5 focus:ring-1 focus:ring-amber-500 focus:outline-none"
              >
                {buckets.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Assignee / Responsible Selection */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <UserPlus size={12} className="text-amber-500" /> Atribuir Responsável (Pessoa)
            </label>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <select
                  value={assigneeId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAssigneeId(val);
                    handleFieldChange('assigneeId', val || null);
                  }}
                  className="w-full text-xs font-semibold bg-slate-950 text-slate-200 border border-slate-800 rounded p-2.5 focus:ring-1 focus:ring-amber-500 focus:outline-none pl-9"
                >
                  <option value="">-- Não atribuído (Sem responsável) --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.role || 'Membro'})
                    </option>
                  ))}
                </select>
                <div className="absolute left-3 top-2.5">
                  {activeAssignee ? (
                    <img 
                      src={activeAssignee.photoURL} 
                      alt={activeAssignee.displayName}
                      className="w-5 h-5 rounded-full" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-400">
                      ?
                    </div>
                  )}
                </div>
              </div>

              {activeAssignee && (
                <div className="text-xs hidden sm:block">
                  <p className="font-bold text-slate-300 leading-tight">{activeAssignee.displayName}</p>
                  <p className="text-[10px] text-slate-500 font-mono">{activeAssignee.role || 'Membro'}</p>
                </div>
              )}
            </div>
          </div>

          {/* Start Date & Due Date Picker */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <Calendar size={12} className="text-slate-500" /> Data de Início
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  handleFieldChange('startDate', e.target.value);
                }}
                className="w-full text-xs border border-slate-800 rounded p-2 bg-slate-950 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <Clock size={12} className="text-rose-400" /> Data de Vencimento
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  handleFieldChange('dueDate', e.target.value);
                }}
                className="w-full text-xs border border-slate-800 rounded p-2 bg-slate-950 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
              />
            </div>
          </div>

          {/* Labels / Tags Checklist */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Tag size={12} className="text-amber-400" /> Rótulos (Labels)
            </label>
            <div className="flex flex-wrap gap-1.5 bg-slate-950/20 p-2 border border-slate-800/60 rounded">
              {PREDEFINED_LABELS.map((lbl) => {
                const isActive = selectedLabels.includes(lbl.name);
                return (
                  <button
                    key={lbl.name}
                    type="button"
                    onClick={() => handleToggleLabel(lbl.name)}
                    className={`text-[10px] font-black px-2.5 py-1 rounded border transition-all cursor-pointer flex items-center gap-1 ${
                      isActive 
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow shadow-amber-500/10' 
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {isActive && <Check size={10} />}
                    {lbl.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description Textarea */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Descrição / Anotações
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => handleFieldChange('description', description)}
              placeholder="Adicione observações mais detalhadas para orientar a resolução desta tarefa..."
              rows={3}
              className="w-full text-xs border border-slate-800 rounded p-2.5 bg-slate-950 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
            />
          </div>

          {/* Checklist System */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <CheckSquare size={13} className="text-emerald-400" /> Lista de Verificação (Checklist)
              </label>
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-950/50 border border-emerald-900/30 px-1.5 py-0.5 rounded">
                {percent}% concluído
              </span>
            </div>

            {/* Progress bar */}
            {totalCount > 0 && (
              <div className="w-full h-1.5 bg-slate-950 border border-slate-850 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            )}

            {/* Checklist items list */}
            <div className="space-y-1.5">
              {checklist.map((item) => (
                <div 
                  key={item.id} 
                  className="flex items-center justify-between gap-2 p-2 bg-slate-950/40 rounded border border-slate-850 hover:bg-slate-950/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleChecklistItem(item.id)}
                    className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${
                      item.completed 
                        ? 'bg-emerald-600 border-emerald-500 text-white' 
                        : 'border-slate-700 hover:border-slate-500'
                    }`}>
                      {item.completed && <Check size={10} />}
                    </div>
                    <span className={`text-xs ${item.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>
                      {item.text}
                    </span>
                  </button>

                  <button
                    onClick={() => handleDeleteChecklistItem(item.id)}
                    className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                    title="Excluir item"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add checklist item Form */}
            <form onSubmit={handleAddChecklistItem} className="flex gap-2">
              <input
                type="text"
                value={newChecklistItem}
                onChange={(e) => setNewChecklistItem(e.target.value)}
                placeholder="Adicionar novo item no checklist..."
                className="flex-1 text-xs border border-slate-800 rounded p-2 bg-slate-950 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
              />
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-[#07080d] p-2 rounded cursor-pointer transition-colors"
              >
                <Plus size={15} />
              </button>
            </form>
          </div>

          {/* Comments and Conversation */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <MessageSquare size={13} className="text-amber-500" /> Discussão & Comentários ({task.comments?.length || 0})
            </label>

            {/* Post comment form */}
            <form onSubmit={handleAddComment} className="flex gap-2 items-start">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Escreva uma mensagem ou atualização..."
                rows={2}
                className="flex-1 text-xs border border-slate-800 rounded p-2.5 bg-slate-950 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
              />
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-[#07080d] font-black text-[10px] uppercase px-3 py-2 rounded h-full tracking-wider cursor-pointer transition-colors"
              >
                Enviar
              </button>
            </form>

            {/* Comments list */}
            <div className="space-y-3.5 max-h-[250px] overflow-y-auto pr-1">
              {(task.comments || []).map((com) => {
                const dateFormatted = new Date(com.createdAt).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div key={com.id} className="flex gap-2.5 items-start p-2 rounded bg-slate-950/20 border border-slate-850/50">
                    <img 
                      src={com.userPhoto} 
                      alt={com.userName} 
                      className="w-6.5 h-6.5 rounded-full object-cover shrink-0 mt-0.5 border border-slate-800"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1">
                      <div className="flex justify-between items-baseline">
                        <span className="text-xs font-bold text-slate-300 leading-none">{com.userName}</span>
                        <span className="text-[9px] text-slate-500 font-mono">{dateFormatted}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed bg-slate-950/60 p-2 rounded border border-slate-850 font-semibold">
                        {com.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-[#07080d] font-black text-[10px] rounded uppercase tracking-wider shadow cursor-pointer transition-colors shadow-amber-500/10"
          >
            Fechar e Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
