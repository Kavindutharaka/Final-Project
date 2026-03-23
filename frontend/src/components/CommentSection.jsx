import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  TextField,
  IconButton,
  Avatar,
  CircularProgress,
  Divider,
  Collapse,
  Button,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { formatDistanceToNow } from '../utils/timeFormat';
import { feedService } from '../services/api';
import { toast } from 'react-toastify';

const COMMENTS_PER_PAGE = 5;

const CommentItem = ({ comment, onDelete }) => {
  const navigate = useNavigate();
  const initials = (comment.user?.displayName || 'U').charAt(0).toUpperCase();
  const handleUserClick = () => {
    if (comment.user?.username) navigate(`/user/${comment.user.username}`);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.25,
        py: 1,
        alignItems: 'flex-start',
        '&:hover .delete-btn': { opacity: 1 },
      }}
    >
      <Avatar
        src={comment.user?.profilePicture}
        onClick={handleUserClick}
        sx={{ width: 30, height: 30, fontSize: '0.75rem', bgcolor: '#7c3aed', flexShrink: 0, mt: 0.25, cursor: comment.user?.username ? 'pointer' : 'default' }}
      >
        {!comment.user?.profilePicture && initials}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flexWrap: 'wrap' }}>
          <Typography
            variant="caption"
            fontWeight={700}
            onClick={handleUserClick}
            sx={{ color: 'rgba(255,255,255,0.9)', cursor: comment.user?.username ? 'pointer' : 'default', '&:hover': { color: comment.user?.username ? '#a855f7' : 'rgba(255,255,255,0.9)' } }}
          >
            {comment.user?.displayName || 'User'}
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.7rem' }}>
            {formatDistanceToNow(comment.createdAt)}
          </Typography>
        </Box>
        <Typography
          variant="body2"
          sx={{ color: 'rgba(255,255,255,0.75)', mt: 0.25, wordBreak: 'break-word', lineHeight: 1.4, fontSize: '0.85rem' }}
        >
          {comment.text}
        </Typography>
      </Box>
      {comment.isOwn && (
        <IconButton
          className="delete-btn"
          size="small"
          onClick={() => onDelete(comment.id)}
          sx={{ opacity: 0, transition: 'opacity 0.2s', color: 'rgba(255,100,100,0.7)', p: 0.25 }}
        >
          <DeleteOutlineIcon sx={{ fontSize: 16 }} />
        </IconButton>
      )}
    </Box>
  );
};

const CommentSection = ({ postId, initialCommentCount, isAuthenticated }) => {
  const [comments, setComments] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(initialCommentCount || 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const loadComments = useCallback(async (pageNum, append = false) => {
    if (pageNum === 1) setLoadingInitial(true);
    else setLoadingMore(true);
    try {
      const res = await feedService.getComments(postId, pageNum, COMMENTS_PER_PAGE);
      const { comments: fetched, hasMore: more, total: t } = res.data.data;
      setComments((prev) => (append ? [...prev, ...fetched] : fetched));
      setHasMore(more);
      setTotal(t);
    } catch {
      toast.error('Failed to load comments');
    } finally {
      setLoadingInitial(false);
      setLoadingMore(false);
    }
  }, [postId]);

  // Load first page when section is expanded
  useEffect(() => {
    if (expanded && comments.length === 0) {
      loadComments(1, false);
    }
  }, [expanded, comments.length, loadComments]);

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    await loadComments(nextPage, true);
    setPage(nextPage);
  };

  const handleSubmit = async () => {
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await feedService.addComment(postId, text.trim());
      const { comment, commentCount } = res.data.data;
      setComments((prev) => [...prev, comment]);
      setTotal(commentCount);
      setText('');
      if (!expanded) setExpanded(true);
    } catch {
      // error toast handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    try {
      const res = await feedService.deleteComment(postId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setTotal(res.data.data.commentCount);
    } catch {
      // error toast handled by interceptor
    }
  };

  const remainingCount = total - comments.length;

  return (
    <Box sx={{ mt: 1 }}>
      <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)', mb: 1 }} />

      {/* Toggle + count header */}
      {total > 0 && (
        <Button
          size="small"
          onClick={() => setExpanded((v) => !v)}
          sx={{
            color: 'rgba(255,255,255,0.5)',
            fontSize: '0.75rem',
            p: 0,
            mb: 0.5,
            textTransform: 'none',
            '&:hover': { color: '#a855f7', background: 'transparent' },
          }}
        >
          {expanded ? 'Hide comments' : `View ${total} comment${total !== 1 ? 's' : ''}`}
        </Button>
      )}

      {/* Comment list */}
      <Collapse in={expanded}>
        {loadingInitial ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1.5 }}>
            <CircularProgress size={20} sx={{ color: '#a855f7' }} />
          </Box>
        ) : (
          <>
            {comments.map((c) => (
              <CommentItem key={c.id} comment={c} onDelete={handleDelete} />
            ))}

            {/* See more comments */}
            {hasMore && remainingCount > 0 && (
              <Button
                size="small"
                onClick={handleLoadMore}
                disabled={loadingMore}
                startIcon={loadingMore ? <CircularProgress size={12} sx={{ color: '#a855f7' }} /> : null}
                sx={{
                  color: '#a855f7',
                  fontSize: '0.75rem',
                  textTransform: 'none',
                  p: 0,
                  mt: 0.5,
                  '&:hover': { background: 'transparent', textDecoration: 'underline' },
                }}
              >
                {loadingMore ? 'Loading...' : `See ${Math.min(remainingCount, COMMENTS_PER_PAGE)} more comment${remainingCount !== 1 ? 's' : ''}`}
              </Button>
            )}
          </>
        )}
      </Collapse>

      {/* Comment input */}
      {isAuthenticated ? (
        <Box sx={{ display: 'flex', gap: 1, mt: 1, alignItems: 'flex-end' }}>
          <TextField
            placeholder="Write a comment..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            size="small"
            fullWidth
            multiline
            maxRows={3}
            inputProps={{ maxLength: 500 }}
            disabled={submitting}
            sx={{
              '& .MuiOutlinedInput-root': {
                color: 'white',
                fontSize: '0.85rem',
                '& fieldset': { borderColor: 'rgba(147,51,234,0.25)' },
                '&:hover fieldset': { borderColor: 'rgba(147,51,234,0.5)' },
                '&.Mui-focused fieldset': { borderColor: '#a855f7' },
              },
              '& .MuiInputBase-input::placeholder': { color: 'rgba(255,255,255,0.3)' },
            }}
          />
          <IconButton
            onClick={handleSubmit}
            disabled={!text.trim() || submitting}
            sx={{
              color: text.trim() ? '#a855f7' : 'rgba(255,255,255,0.2)',
              mb: 0.25,
              transition: 'color 0.2s',
            }}
          >
            {submitting ? <CircularProgress size={18} sx={{ color: '#a855f7' }} /> : <SendIcon fontSize="small" />}
          </IconButton>
        </Box>
      ) : (
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.3)', mt: 1, display: 'block' }}>
          Sign in to comment
        </Typography>
      )}
    </Box>
  );
};

export default CommentSection;
