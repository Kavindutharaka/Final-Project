import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Avatar,
  IconButton,
  TextField,
  CircularProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Badge,
  Divider,
  Button,
  Tooltip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import EmojiEmotionsIcon from '@mui/icons-material/EmojiEmotions';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EmojiPicker from '../components/EmojiPicker';
import { messageService } from '../services/api';
import { formatDistanceToNow } from '../utils/timeFormat';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

// ── Single message bubble ─────────────────────────────────────────────────────
const MessageBubble = ({ msg, onDelete }) => {
  const [hover, setHover] = useState(false);
  if (msg.isDeleted) {
    return (
      <Box sx={{ display: 'flex', justifyContent: msg.isMine ? 'flex-end' : 'flex-start', mb: 0.5 }}>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.2)', fontStyle: 'italic' }}>
          Message deleted
        </Typography>
      </Box>
    );
  }
  return (
    <Box
      sx={{ display: 'flex', justifyContent: msg.isMine ? 'flex-end' : 'flex-start', mb: 0.75, alignItems: 'flex-end', gap: 0.5 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {!msg.isMine && (
        <Avatar
          src={msg.sender?.profilePicture ? `${BASE_URL}${msg.sender.profilePicture}` : msg.sender?.profilePicture}
          sx={{ width: 26, height: 26, fontSize: '0.65rem', bgcolor: '#7c3aed', flexShrink: 0, mb: 0.25 }}
        >
          {!msg.sender?.profilePicture && (msg.sender?.username?.charAt(0).toUpperCase() || 'U')}
        </Avatar>
      )}
      <Box sx={{ maxWidth: '72%' }}>
        <Box
          sx={{
            px: msg.emoji && !msg.text ? 0.5 : 1.75,
            py: msg.emoji && !msg.text ? 0.25 : 0.875,
            borderRadius: msg.isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
            background: msg.isMine
              ? 'linear-gradient(135deg, #7c3aed, #db2777)'
              : 'rgba(255,255,255,0.08)',
            display: 'inline-block',
            maxWidth: '100%',
          }}
        >
          {msg.emoji && !msg.text ? (
            <Typography sx={{ fontSize: '2rem', lineHeight: 1.2 }}>{msg.emoji}</Typography>
          ) : (
            <>
              {msg.text && (
                <Typography variant="body2" sx={{ color: 'white', lineHeight: 1.4, wordBreak: 'break-word' }}>
                  {msg.text}
                  {msg.emoji && <span style={{ marginLeft: 4 }}>{msg.emoji}</span>}
                </Typography>
              )}
            </>
          )}
        </Box>
        <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.25)', fontSize: '0.65rem', mt: 0.25, textAlign: msg.isMine ? 'right' : 'left', px: 0.5 }}>
          {formatDistanceToNow(msg.createdAt)}
        </Typography>
      </Box>
      {msg.isMine && hover && (
        <IconButton size="small" onClick={() => onDelete(msg.id)} sx={{ color: 'rgba(255,100,100,0.6)', p: 0.25, mb: 2.5 }}>
          <DeleteOutlineIcon sx={{ fontSize: 14 }} />
        </IconButton>
      )}
    </Box>
  );
};

// ── Main component ────────────────────────────────────────────────────────────
const Messages = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'chat'
  const [newWithUsername, setNewWithUsername] = useState('');

  const emojiBtnRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Check if we should open a specific conversation from URL (?with=username)
  const withParam = new URLSearchParams(location.search).get('with');

  // Load conversations
  useEffect(() => {
    const load = async () => {
      setLoadingConvs(true);
      try {
        const res = await messageService.getConversations();
        setConversations(res.data.data.conversations);
      } catch { /* handled by interceptor */ }
      finally { setLoadingConvs(false); }
    };
    load();
  }, []);

  // Open chat with specific user from URL param
  useEffect(() => {
    if (withParam) setNewWithUsername(withParam);
  }, [withParam]);

  // Load messages for active conversation
  const loadMessages = useCallback(async (convId) => {
    setLoadingMsgs(true);
    try {
      const res = await messageService.getMessages(convId);
      setMessages(res.data.data.messages);
      await messageService.markAsRead(convId);
      // Clear unread count locally
      setConversations((prev) => prev.map((c) => c.id === convId ? { ...c, unreadCount: 0 } : c));
    } catch { /* handled */ }
    finally { setLoadingMsgs(false); }
  }, []);

  useEffect(() => {
    if (activeConv) loadMessages(activeConv.id);
  }, [activeConv, loadMessages]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSelectConv = (conv) => {
    setActiveConv(conv);
    setMobileView('chat');
  };

  const handleSend = async () => {
    const trimText = text.trim();
    if (!trimText || sending) return;

    const recipientUsername = activeConv?.other?.username || newWithUsername;
    if (!recipientUsername) return;

    setSending(true);
    try {
      const res = await messageService.sendMessage(recipientUsername, trimText);
      const { message, conversationId } = res.data.data;
      setMessages((prev) => [...prev, message]);
      setText('');

      // If new conversation, refresh conversation list and set active
      if (!activeConv) {
        const convRes = await messageService.getConversations();
        const convs = convRes.data.data.conversations;
        setConversations(convs);
        const opened = convs.find((c) => c.id === conversationId);
        if (opened) { setActiveConv(opened); setMobileView('chat'); }
        setNewWithUsername('');
      } else {
        // Update last message in sidebar
        setConversations((prev) => prev.map((c) =>
          c.id === activeConv.id ? { ...c, lastMessage: { text: trimText, createdAt: new Date() } } : c
        ));
      }
    } catch { /* handled */ }
    finally { setSending(false); }
  };

  const handleEmojiSend = async (emoji) => {
    const recipientUsername = activeConv?.other?.username || newWithUsername;
    if (!recipientUsername) return;
    try {
      const res = await messageService.sendMessage(recipientUsername, '', emoji);
      setMessages((prev) => [...prev, res.data.data.message]);
    } catch { /* handled */ }
  };

  const handleDeleteMessage = async (msgId) => {
    try {
      await messageService.deleteMessage(msgId);
      setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, isDeleted: true, text: '', emoji: '' } : m));
    } catch { /* handled */ }
  };

  const totalUnread = conversations.reduce((s, c) => s + (c.unreadCount || 0), 0);

  // ── Sidebar ────────────────────────────────────────────────────────────────
  const sidebar = (
    <Box
      sx={{
        width: { xs: '100%', md: 300 },
        borderRight: { md: '1px solid rgba(147,51,234,0.2)' },
        display: { xs: mobileView === 'list' ? 'flex' : 'none', md: 'flex' },
        flexDirection: 'column',
        minHeight: { xs: 'calc(100vh - 64px)', md: 'auto' },
      }}
    >
      <Box sx={{ px: 2, py: 2, borderBottom: '1px solid rgba(147,51,234,0.15)' }}>
        <Typography variant="h6" fontWeight={700} sx={{ color: 'white' }}>
          Messages {totalUnread > 0 && (
            <Box component="span" sx={{ ml: 1, px: 0.75, py: 0.1, background: '#a855f7', borderRadius: 10, fontSize: '0.7rem' }}>
              {totalUnread}
            </Box>
          )}
        </Typography>
      </Box>

      {/* New conversation */}
      <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid rgba(147,51,234,0.1)' }}>
        <TextField
          placeholder="Start chat with @username..."
          value={newWithUsername}
          onChange={(e) => setNewWithUsername(e.target.value)}
          size="small"
          fullWidth
          onKeyDown={(e) => { if (e.key === 'Enter' && newWithUsername.trim()) { setActiveConv(null); setMobileView('chat'); } }}
          sx={{
            '& .MuiOutlinedInput-root': {
              color: 'white', fontSize: '0.82rem',
              '& fieldset': { borderColor: 'rgba(147,51,234,0.25)' },
              '&:hover fieldset': { borderColor: 'rgba(147,51,234,0.5)' },
              '&.Mui-focused fieldset': { borderColor: '#a855f7' },
            },
            '& .MuiInputBase-input::placeholder': { color: 'rgba(255,255,255,0.3)' },
          }}
        />
      </Box>

      {/* Conversation list */}
      {loadingConvs ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={24} sx={{ color: '#a855f7' }} />
        </Box>
      ) : (
        <List disablePadding sx={{ overflowY: 'auto', flex: 1 }}>
          {conversations.length === 0 && (
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.3)', textAlign: 'center', py: 4 }}>
              No conversations yet
            </Typography>
          )}
          {conversations.map((conv) => (
            <ListItem
              key={conv.id}
              button
              onClick={() => handleSelectConv(conv)}
              sx={{
                background: activeConv?.id === conv.id ? 'rgba(168,85,247,0.12)' : 'transparent',
                '&:hover': { background: 'rgba(168,85,247,0.08)' },
                borderLeft: activeConv?.id === conv.id ? '3px solid #a855f7' : '3px solid transparent',
                py: 1.25,
              }}
            >
              <ListItemAvatar>
                <Badge badgeContent={conv.unreadCount || 0} color="secondary" max={99}
                  sx={{ '& .MuiBadge-badge': { background: '#a855f7', fontSize: '0.6rem', minWidth: 16, height: 16 } }}>
                  <Avatar
                    src={conv.other?.profilePicture ? `${BASE_URL}${conv.other.profilePicture}` : conv.other?.profilePicture}
                    sx={{ width: 40, height: 40, bgcolor: '#7c3aed', fontSize: '0.9rem' }}
                  >
                    {!conv.other?.profilePicture && (conv.other?.username?.charAt(0).toUpperCase() || 'U')}
                  </Avatar>
                </Badge>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <Typography variant="body2" fontWeight={conv.unreadCount ? 700 : 500} sx={{ color: 'white' }} noWrap>
                    @{conv.other?.username || 'Unknown'}
                  </Typography>
                }
                secondary={
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)' }} noWrap>
                    {conv.lastMessage?.text || ''}
                  </Typography>
                }
              />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );

  // ── Chat panel ─────────────────────────────────────────────────────────────
  const chatRecipient = activeConv?.other?.username || newWithUsername;
  const chatPanel = (
    <Box
      sx={{
        flex: 1,
        display: { xs: mobileView === 'chat' ? 'flex' : 'none', md: 'flex' },
        flexDirection: 'column',
        minHeight: { xs: 'calc(100vh - 64px)', md: 'auto' },
      }}
    >
      {!chatRecipient ? (
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.25)' }}>
            Select a conversation or search for a user
          </Typography>
        </Box>
      ) : (
        <>
          {/* Chat header */}
          <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid rgba(147,51,234,0.15)', display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <IconButton size="small" sx={{ display: { md: 'none' }, color: 'rgba(255,255,255,0.6)' }} onClick={() => setMobileView('list')}>
              <ArrowBackIcon fontSize="small" />
            </IconButton>
            <Avatar
              src={activeConv?.other?.profilePicture ? `${BASE_URL}${activeConv.other.profilePicture}` : ''}
              sx={{ width: 34, height: 34, bgcolor: '#7c3aed', fontSize: '0.85rem', cursor: 'pointer' }}
              onClick={() => navigate(`/user/${chatRecipient}`)}
            >
              {activeConv?.other?.username?.charAt(0).toUpperCase() || chatRecipient?.charAt(0).toUpperCase() || 'U'}
            </Avatar>
            <Typography
              variant="body1"
              fontWeight={700}
              sx={{ color: 'white', cursor: 'pointer', '&:hover': { color: '#a855f7' } }}
              onClick={() => navigate(`/user/${chatRecipient}`)}
            >
              @{chatRecipient}
            </Typography>
          </Box>

          {/* Messages */}
          <Box sx={{ flex: 1, overflowY: 'auto', px: 2, py: 1.5 }}>
            {loadingMsgs ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={24} sx={{ color: '#a855f7' }} />
              </Box>
            ) : (
              messages.map((msg) => (
                <MessageBubble key={msg.id} msg={msg} onDelete={handleDeleteMessage} />
              ))
            )}
            <div ref={messagesEndRef} />
          </Box>

          {/* Input area */}
          <Box sx={{ px: 2, py: 1.5, borderTop: '1px solid rgba(147,51,234,0.15)' }}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
              {/* Emoji button — position:relative so picker anchors here */}
              <Box sx={{ position: 'relative', flexShrink: 0 }}>
                <EmojiPicker
                  open={emojiOpen}
                  onSelect={handleEmojiSend}
                  onClose={() => setEmojiOpen(false)}
                  anchorRef={emojiBtnRef}
                />
                <Tooltip title="Send emoji">
                  <IconButton
                    ref={emojiBtnRef}
                    size="small"
                    onClick={() => setEmojiOpen((v) => !v)}
                    sx={{ color: emojiOpen ? '#a855f7' : 'rgba(255,255,255,0.4)', mb: 0.25 }}
                  >
                    <EmojiEmotionsIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              <TextField
                placeholder="Type a message..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                multiline
                maxRows={4}
                fullWidth
                size="small"
                inputProps={{ maxLength: 1000 }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    color: 'white', fontSize: '0.88rem',
                    '& fieldset': { borderColor: 'rgba(147,51,234,0.25)' },
                    '&:hover fieldset': { borderColor: 'rgba(147,51,234,0.5)' },
                    '&.Mui-focused fieldset': { borderColor: '#a855f7' },
                  },
                  '& .MuiInputBase-input::placeholder': { color: 'rgba(255,255,255,0.3)' },
                }}
              />
              <IconButton
                onClick={handleSend}
                disabled={!text.trim() || sending}
                sx={{ color: text.trim() ? '#a855f7' : 'rgba(255,255,255,0.2)', mb: 0.25 }}
              >
                {sending ? <CircularProgress size={18} sx={{ color: '#a855f7' }} /> : <SendIcon fontSize="small" />}
              </IconButton>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );

  return (
    <Box sx={{ minHeight: 'calc(100vh - 64px)', background: 'linear-gradient(135deg, #0f0624 0%, #0d1b2a 100%)', display: 'flex' }}>
      {sidebar}
      {chatPanel}
    </Box>
  );
};

export default Messages;
