import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, UserProfile } from '../types';
import { auth } from '../lib/firebase';
import { addChatMessage, deleteChatMessage } from '../lib/db';
import { Send, AtSign, Users, Mail, Bell, MessageSquare, AlertCircle, Sparkles, Trash2 } from 'lucide-react';

interface GlobalChatProps {
  chatMessages: ChatMessage[];
  users: UserProfile[];
  theme: 'light' | 'dark';
}

export function GlobalChat({ chatMessages, users, theme }: GlobalChatProps) {
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  
  // Suggestion states
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const currentUser = auth.currentUser;
  const currentProfile = users.find(u => u.uid === currentUser?.uid);
  const isCEO = currentProfile?.role === 'CEO' || 
                 currentUser?.email === 'lukasmatozinhos@gmail.com' || 
                 currentUser?.email === 'lukasmatozinhos3@gmail.com';

  // Scroll to bottom on load or new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Filter users for mention suggestions (exclude current user, query by displayName or email)
  const filteredUsers = users.filter(user => {
    if (user.uid === currentUser?.uid) return false;
    const nameMatch = user.displayName?.toLowerCase().includes(searchQuery.toLowerCase());
    const emailMatch = user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    return nameMatch || emailMatch;
  });

  // Handle typing inside text area
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessageText(value);

    const selectionStart = e.target.selectionStart;
    const textBeforeCursor = value.slice(0, selectionStart);
    
    // Find last @ before cursor
    const lastAtIdx = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtIdx !== -1) {
      // Check if there are spaces between the @ and the cursor
      const textAfterAt = textBeforeCursor.slice(lastAtIdx + 1);
      const hasSpace = textAfterAt.includes(' ') || textAfterAt.includes('\n');
      
      if (!hasSpace) {
        setShowSuggestions(true);
        setSearchQuery(textAfterAt);
        setMentionStartIndex(lastAtIdx);
        setActiveSuggestionIndex(0);
        return;
      }
    }
    
    setShowSuggestions(false);
  };

  // Insert mention into text
  const insertMention = (user: UserProfile) => {
    if (mentionStartIndex === -1 || !inputRef.current) return;

    const value = messageText;
    const beforeMention = value.slice(0, mentionStartIndex);
    const afterCursor = value.slice(inputRef.current.selectionStart);
    
    // Format: @Nome Completo
    const mentionText = `@${user.displayName} `;
    const newText = beforeMention + mentionText + afterCursor;
    
    setMessageText(newText);
    setShowSuggestions(false);
    
    // Refocus and place cursor after the inserted mention
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        const cursorPosition = mentionStartIndex + mentionText.length;
        inputRef.current.setSelectionRange(cursorPosition, cursorPosition);
      }
    }, 10);
  };

  // Keyboard navigation for suggestions
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && filteredUsers.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev + 1) % filteredUsers.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev - 1 + filteredUsers.length) % filteredUsers.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        insertMention(filteredUsers[activeSuggestionIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setShowSuggestions(false);
      }
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Send message
  const handleSend = async () => {
    const textToSend = messageText.trim();
    if (!textToSend || !currentUser || sending) return;

    setSending(true);
    setMessageText('');
    setShowSuggestions(false);

    try {
      const senderName = currentProfile?.displayName || currentUser.email || 'Membro';
      const senderPhoto = currentProfile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${senderName}`;

      // Save to Firebase Firestore
      await addChatMessage(textToSend, currentUser.uid, senderName, senderPhoto);

      // Check for mentions and trigger emails
      const normalizedText = textToSend.toLowerCase();
      
      users.forEach(async (u) => {
        // Skip notifying sender
        if (u.uid === currentUser.uid) return;

        const nameMention = `@${u.displayName.toLowerCase()}`;
        const emailMention = `@${u.email.toLowerCase()}`;
        const firstWordOfName = u.displayName.split(' ')[0].toLowerCase();
        const shortMention = `@${firstWordOfName}`;

        const hasFullMention = normalizedText.includes(nameMention) || normalizedText.includes(emailMention);
        const hasShortMention = normalizedText.includes(shortMention) && firstWordOfName.length > 2;

        if (hasFullMention || hasShortMention) {
          try {
            const res = await fetch('/api/notify-mention', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                toEmail: u.email,
                toName: u.displayName,
                mentionerName: senderName,
                messageText: textToSend
              })
            });
            const data = await res.json();
            console.log('Notificação enviada com sucesso para:', u.email, data);
          } catch (err) {
            console.error('Falha ao enviar e-mail de menção para:', u.email, err);
          }
        }
      });

    } catch (err) {
      console.error('Erro ao enviar mensagem no chat:', err);
    } finally {
      setSending(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      await deleteChatMessage(id);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('Erro ao deletar mensagem:', err);
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const formatDateLabel = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      if (date.toDateString() === today.toDateString()) {
        return 'Hoje';
      } else if (date.toDateString() === yesterday.toDateString()) {
        return 'Ontem';
      } else {
        return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
      }
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col h-full w-full max-w-4xl mx-auto bg-[#0e1017] border border-slate-800 rounded-xl overflow-hidden shadow-2xl relative">
      
      {/* Chat Header */}
      <div className="bg-[#05060a] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <MessageSquare size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Chat Coletivo da Equipe
            </h2>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-none font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
              Sincronizado em tempo real • Use @Nome para mencionar e notificar por e-mail
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] bg-slate-900/50 border border-slate-800 rounded px-2.5 py-1 text-slate-400 font-bold uppercase tracking-wider">
          <Users size={12} className="text-amber-500" />
          <span>{users.length} Membros</span>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-amber-950/10 border-b border-amber-900/20 px-4 py-2 flex items-center gap-2 text-amber-400/90 text-[10px] font-bold uppercase tracking-wider">
        <Bell size={12} className="animate-pulse text-amber-500 shrink-0" />
        <span>Mencione colegas usando @ para disparar alertas automáticos no e-mail corporativo deles!</span>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0a0b10]">
        {chatMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
            <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 animate-pulse">
              <MessageSquare size={24} />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Nenhuma mensagem ainda</p>
              <p className="text-[10px] text-slate-500 max-w-[280px] leading-relaxed">
                Seja o primeiro a enviar uma mensagem para alinhar as prioridades de projetos e obras!
              </p>
            </div>
          </div>
        ) : (
          chatMessages.map((msg, index) => {
            const senderProfile = users.find(u => u.uid === msg.userId);
            
            const isLucas = msg.userId === 'lucas-ceo' || 
                            senderProfile?.email?.toLowerCase() === 'lukasmatozinhos@gmail.com' || 
                            senderProfile?.email?.toLowerCase() === 'lukasmatozinhos3@gmail.com' || 
                            msg.userName?.toLowerCase() === 'lucas matozinhos santos' ||
                            msg.userName?.toLowerCase() === 'lucas matozinhos';
            
            const isMe = msg.userId === currentUser?.uid || (isLucas && (currentUser?.email === 'lukasmatozinhos3@gmail.com' || currentUser?.email === 'lukasmatozinhos@gmail.com'));
            
            const displayName = isLucas ? "Lucas Matozinhos Santos" : (senderProfile?.displayName || msg.userName);
            const displayRole = isLucas ? "CEO" : (senderProfile?.role || 'Membro');
            
            // Check if previous message has same date to group or show date headers
            const prevMsg = index > 0 ? chatMessages[index - 1] : null;
            const showDateHeader = !prevMsg || 
              new Date(msg.createdAt).toDateString() !== new Date(prevMsg.createdAt).toDateString();

            return (
              <div key={msg.id} className="space-y-2">
                {showDateHeader && (
                  <div className="flex justify-center my-4">
                    <span className="text-[9px] font-black uppercase tracking-widest bg-slate-900 border border-slate-800/80 text-slate-400 px-2.5 py-1 rounded-full">
                      {formatDateLabel(msg.createdAt)}
                    </span>
                  </div>
                )}

                <div className={`flex gap-3 max-w-[85%] ${isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}>
                  {/* Avatar */}
                  <img
                    src={msg.userPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${msg.userName}`}
                    alt={msg.userName}
                    className="w-8 h-8 rounded-full border border-slate-800 shrink-0 object-cover mt-1"
                    referrerPolicy="no-referrer"
                  />

                  {/* Message Bubble Column */}
                  <div className="flex flex-col space-y-1">
                    {/* Header: Name and Time */}
                    <div className={`flex items-center gap-1.5 text-[10px] ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <span className="font-bold text-slate-300">{displayName} - {displayRole}</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-500 font-mono">{formatTime(msg.createdAt)}</span>
                    </div>

                    {/* Speech Bubble and Actions */}
                    <div className={`flex items-center gap-2 group/msg ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div 
                        className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed break-words shadow-sm border ${
                          isMe 
                            ? 'bg-amber-500 text-[#07080d] font-semibold border-amber-600 rounded-tr-none' 
                            : 'bg-slate-900 text-slate-200 border-slate-800/80 rounded-tl-none'
                        }`}
                      >
                        {/* Stylize Mentions */}
                        {msg.text.split(/(\s+)/).map((part, pIdx) => {
                          if (part.startsWith('@')) {
                            return (
                              <span 
                                key={pIdx} 
                                className={`font-black rounded px-1 text-[11px] uppercase tracking-wide border ${
                                  isMe 
                                    ? 'bg-slate-950/20 text-slate-950 border-slate-950/10' 
                                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                }`}
                              >
                                {part}
                              </span>
                            );
                          }
                          return part;
                        })}
                      </div>

                      {/* CEO Delete Action */}
                      {isCEO && (
                        <div className="opacity-0 group-hover/msg:opacity-100 focus-within:opacity-100 transition-opacity duration-200 shrink-0">
                          {confirmDeleteId === msg.id ? (
                            <div className="flex items-center gap-1 bg-[#05060a]/95 border border-rose-500/30 rounded-lg p-1 text-[8px] font-black uppercase tracking-wider text-rose-400">
                              <span>Excluir?</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="px-1 py-0.5 bg-rose-600 text-white rounded hover:bg-rose-500 transition-colors font-black cursor-pointer"
                              >
                                Sim
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1 py-0.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 transition-colors font-black cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(msg.id)}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-900 border border-slate-800 text-slate-500 hover:text-rose-500 hover:border-rose-500/30 transition-all cursor-pointer shadow-sm"
                              title="Excluir mensagem (Apenas CEO)"
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Autocomplete Panel */}
      {showSuggestions && filteredUsers.length > 0 && (
        <div className="absolute bottom-[72px] left-4 right-4 bg-slate-900 border border-slate-800 rounded-lg shadow-2xl overflow-hidden max-h-48 overflow-y-auto z-50">
          <div className="bg-[#05060a] px-3 py-1.5 border-b border-slate-800/80 flex items-center justify-between text-[9px] text-slate-500 font-black uppercase tracking-wider">
            <span>Mencionar Membro</span>
            <span className="flex items-center gap-1">
              <AtSign size={10} /> Use setas ↑ ↓ e Enter
            </span>
          </div>
          <div className="divide-y divide-slate-800/50">
            {filteredUsers.map((user, idx) => (
              <button
                key={user.uid}
                type="button"
                onClick={() => insertMention(user)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-all text-xs font-semibold ${
                  idx === activeSuggestionIndex 
                    ? 'bg-amber-500 text-slate-950 font-bold' 
                    : 'text-slate-300 hover:bg-slate-800/45'
                }`}
              >
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-6 h-6 rounded-full border border-slate-700 object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1">
                  <p className="leading-tight">{user.displayName}</p>
                  <p className={`text-[9px] ${idx === activeSuggestionIndex ? 'text-slate-800 font-semibold' : 'text-slate-500'}`}>
                    {user.role || 'Cargo não especificado'} • {user.email}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Message Input Form */}
      <div className="bg-[#05060a] border-t border-slate-800 p-3">
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }} 
          className="flex items-end gap-2 bg-[#0a0b10] border border-slate-800/80 rounded-lg p-1.5 focus-within:border-amber-500/50 transition-all"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={messageText}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Escreva uma mensagem... Use @ para marcar alguém"
            disabled={sending}
            className="flex-1 bg-transparent border-0 outline-none focus:ring-0 text-xs text-slate-200 resize-none max-h-24 p-2 font-semibold placeholder-slate-600 leading-normal"
            style={{ minHeight: '36px' }}
          />

          <button
            type="submit"
            disabled={!messageText.trim() || sending}
            className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg bg-amber-500 text-[#07080d] hover:bg-amber-400 disabled:bg-slate-900 disabled:text-slate-600 disabled:border disabled:border-slate-800 transition-all cursor-pointer shadow"
          >
            <Send size={14} className={sending ? 'animate-pulse' : ''} />
          </button>
        </form>
      </div>

    </div>
  );
}
