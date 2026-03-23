import React, { useState } from 'react';
import {
  Box,
  Dialog,
  DialogContent,
  IconButton,
  CircularProgress,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import PostCard from './PostCard';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

/**
 * TikTok-style uniform grid of post thumbnails.
 * Clicking a thumbnail opens a full PostCard in a modal.
 */
const PostGrid = ({ posts, loading, currentUserId, onPostDeleted }) => {
  const [selectedPost, setSelectedPost] = useState(null);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress sx={{ color: '#a855f7' }} />
      </Box>
    );
  }

  if (!posts || posts.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.3)' }}>
          No posts yet
        </Typography>
      </Box>
    );
  }

  return (
    <>
      {/* 3-column grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '2px',
        }}
      >
        {posts.map((post) => (
          <Box
            key={post.id}
            onClick={() => setSelectedPost(post)}
            sx={{
              position: 'relative',
              paddingTop: '100%', // square
              overflow: 'hidden',
              cursor: 'pointer',
              background: 'rgba(0,0,0,0.4)',
              '&:hover .overlay': { opacity: 1 },
            }}
          >
            <Box
              component="img"
              src={`${BASE_URL}${post.imageUrl}`}
              alt={post.caption || 'Post'}
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transition: 'transform 0.3s',
                '&:hover': { transform: 'scale(1.04)' },
              }}
              onError={(e) => { e.target.style.opacity = '0.3'; }}
            />

            {/* Hover overlay — reactions + comments */}
            <Box
              className="overlay"
              sx={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2.5,
                opacity: 0,
                transition: 'opacity 0.2s',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <FavoriteIcon sx={{ fontSize: 18, color: 'white' }} />
                <Typography variant="caption" sx={{ color: 'white', fontWeight: 700 }}>
                  {post.reactionCount || 0}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ChatBubbleOutlineIcon sx={{ fontSize: 16, color: 'white' }} />
                <Typography variant="caption" sx={{ color: 'white', fontWeight: 700 }}>
                  {post.commentCount || 0}
                </Typography>
              </Box>
            </Box>
          </Box>
        ))}
      </Box>

      {/* Full PostCard modal */}
      <Dialog
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            background: 'transparent',
            boxShadow: 'none',
            overflow: 'visible',
          },
        }}
        BackdropProps={{ sx: { backdropFilter: 'blur(6px)', background: 'rgba(0,0,0,0.7)' } }}
      >
        <DialogContent sx={{ p: 0, overflow: 'visible', position: 'relative' }}>
          <IconButton
            onClick={() => setSelectedPost(null)}
            sx={{
              position: 'absolute',
              top: -44,
              right: 0,
              color: 'white',
              background: 'rgba(255,255,255,0.1)',
              '&:hover': { background: 'rgba(255,255,255,0.2)' },
              zIndex: 10,
            }}
          >
            <CloseIcon />
          </IconButton>
          {selectedPost && (
            <PostCard
              post={selectedPost}
              currentUserId={currentUserId}
              onDeleted={(id) => {
                setSelectedPost(null);
                if (onPostDeleted) onPostDeleted(id);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PostGrid;
