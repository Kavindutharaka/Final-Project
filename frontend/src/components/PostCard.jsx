import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  CardHeader,
  CardMedia,
  CardContent,
  CardActions,
  Avatar,
  Typography,
  IconButton,
  Box,
  Divider,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { toast } from 'react-toastify';
import ReactionPicker from './ReactionPicker';
import CommentSection from './CommentSection';
import { feedService } from '../services/api';
import { formatDistanceToNow } from '../utils/timeFormat';

const PostCard = ({ post, currentUserId, onDeleted }) => {
  const navigate = useNavigate();
  const [reactionCount, setReactionCount] = useState(post.reactionCount || 0);
  const [reactionSummary, setReactionSummary] = useState(post.reactionSummary || { total: 0, topTypes: [] });
  const [userReaction, setUserReaction] = useState(post.userReaction || null);
  const [commentCount, setCommentCount] = useState(post.commentCount || 0);
  const [downloading, setDownloading] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);

  const isOwner = currentUserId && post.user?.id?.toString() === currentUserId.toString();
  const displayName = post.user?.displayName || 'User';
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const isAuthenticated = !!currentUserId;

  const handleUserClick = () => {
    if (post.user?.username) navigate(`/user/${post.user.username}`);
  };

  // ── Reactions ──────────────────────────────────────────────────────────────
  const handleReact = async (type) => {
    const prev = { reactionCount, reactionSummary, userReaction };
    // Optimistic update
    const newCount = type === null
      ? Math.max(0, reactionCount - 1)
      : userReaction === null
        ? reactionCount + 1
        : reactionCount; // changing type: count unchanged

    setUserReaction(type);
    setReactionCount(newCount);

    try {
      const res = await feedService.reactToPost(post.id, type);
      const { reactionCount: rc, reactionSummary: rs } = res.data.data;
      setReactionCount(rc);
      setReactionSummary(rs);
    } catch {
      // Rollback on error
      setUserReaction(prev.userReaction);
      setReactionCount(prev.reactionCount);
      setReactionSummary(prev.reactionSummary);
    }
  };

  // ── Download ───────────────────────────────────────────────────────────────
  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await feedService.downloadPostImage(post.imageUrl, `anime-${post.id}.jpg`);
      toast.success('Downloaded!');
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    setMenuAnchor(null);
    try {
      await feedService.deletePost(post.id);
      toast.success('Post deleted');
      if (onDeleted) onDeleted(post.id);
    } catch {
      // error toast from interceptor
    }
  };

  return (
    <Card
      sx={{
        background: 'linear-gradient(135deg, rgba(26,5,51,0.9) 0%, rgba(13,27,42,0.9) 100%)',
        border: '1px solid rgba(147,51,234,0.2)',
        borderRadius: 3,
        color: 'white',
        overflow: 'visible',
        position: 'relative',
        backdropFilter: 'blur(10px)',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        '&:hover': {
          borderColor: 'rgba(147,51,234,0.4)',
          boxShadow: '0 4px 24px rgba(147,51,234,0.15)',
        },
      }}
    >
      {/* Header: avatar + name + time */}
      <CardHeader
        avatar={
          <Avatar
            src={post.user?.profilePicture}
            onClick={handleUserClick}
            sx={{ bgcolor: '#7c3aed', width: 40, height: 40, fontWeight: 700, cursor: post.user?.username ? 'pointer' : 'default' }}
          >
            {!post.user?.profilePicture && avatarInitial}
          </Avatar>
        }
        title={
          <Typography
            variant="subtitle2"
            fontWeight={700}
            onClick={handleUserClick}
            sx={{ color: 'white', cursor: post.user?.username ? 'pointer' : 'default', '&:hover': { color: post.user?.username ? '#a855f7' : 'white' }, display: 'inline' }}
          >
            {displayName}
          </Typography>
        }
        subheader={
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>
            {formatDistanceToNow(post.createdAt)}
          </Typography>
        }
        action={
          isOwner && (
            <>
              <IconButton
                size="small"
                onClick={(e) => setMenuAnchor(e.currentTarget)}
                sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: 'white' } }}
              >
                <MoreVertIcon fontSize="small" />
              </IconButton>
              <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={() => setMenuAnchor(null)}
                PaperProps={{
                  sx: {
                    background: 'rgba(30,10,60,0.98)',
                    border: '1px solid rgba(147,51,234,0.3)',
                    color: 'white',
                    minWidth: 140,
                  },
                }}
              >
                <MenuItem onClick={handleDelete} sx={{ color: '#f87171', gap: 1 }}>
                  <ListItemIcon sx={{ color: '#f87171', minWidth: 'auto' }}>
                    <DeleteOutlineIcon fontSize="small" />
                  </ListItemIcon>
                  Delete Post
                </MenuItem>
              </Menu>
            </>
          )
        }
        sx={{ pb: 1 }}
      />

      {/* Anime image */}
      <CardMedia
        component="img"
        image={`${process.env.REACT_APP_API_URL || 'http://localhost:3000'}${post.imageUrl}`}
        alt="Anime artwork"
        sx={{
          width: '100%',
          maxHeight: 500,
          objectFit: 'contain',
          background: 'rgba(0,0,0,0.4)',
          borderRadius: 0,
        }}
        onError={(e) => { e.target.style.display = 'none'; }}
      />

      {/* Caption */}
      {post.caption && (
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>
            {post.caption}
          </Typography>
        </CardContent>
      )}

      {/* Actions: reactions + download */}
      <CardActions
        sx={{ px: 2, pb: 1, pt: post.caption ? 0 : 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <ReactionPicker
          userReaction={userReaction}
          reactionCount={reactionCount}
          reactionSummary={reactionSummary}
          onReact={handleReact}
          disabled={!isAuthenticated}
        />

        <Tooltip title="Download anime image" placement="top">
          <IconButton
            onClick={handleDownload}
            disabled={downloading}
            size="small"
            sx={{
              color: 'rgba(255,255,255,0.5)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 2,
              px: 1,
              gap: 0.5,
              '&:hover': { color: 'white', borderColor: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.06)' },
            }}
          >
            <DownloadIcon sx={{ fontSize: 18 }} />
            <Typography variant="caption" sx={{ fontSize: '0.78rem' }}>Download</Typography>
          </IconButton>
        </Tooltip>
      </CardActions>

      {/* Comment section */}
      <Box sx={{ px: 2, pb: 2 }}>
        <CommentSection
          postId={post.id}
          initialCommentCount={commentCount}
          isAuthenticated={isAuthenticated}
        />
      </Box>
    </Card>
  );
};

export default PostCard;
