import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
  CircularProgress,
  Pagination,
  Alert,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PostCard from '../components/PostCard';
import { feedService } from '../services/api';
import { useAuth } from '../context/AuthContext';

const POSTS_PER_PAGE = 10;

const AniVerse = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchFeed = useCallback(async (currentPage, currentSort) => {
    setLoading(true);
    setError(null);
    try {
      const res = await feedService.getFeed(currentPage, POSTS_PER_PAGE, currentSort);
      const { posts: fetched, pages } = res.data.data;
      setPosts(fetched);
      setTotalPages(pages || 1);
    } catch (err) {
      setError('Failed to load AniVerse feed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed(page, sort);
  }, [page, sort, fetchFeed]);

  const handleSortChange = (_, newSort) => {
    if (!newSort || newSort === sort) return;
    setSort(newSort);
    setPage(1);
  };

  const handlePageChange = (_, newPage) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePostDeleted = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f0624 0%, #0d1b2a 50%, #1a0533 100%)',
        pt: 4,
        pb: 8,
      }}
    >
      <Container maxWidth="sm">
        {/* Header */}
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, mb: 1 }}>
            <AutoAwesomeIcon
              sx={{
                fontSize: 36,
                background: 'linear-gradient(135deg, #a855f7, #ec4899)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            />
            <Typography
              variant="h4"
              fontWeight={800}
              sx={{
                background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '-0.5px',
              }}
            >
              AniVerse
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Anime artworks shared by the community
          </Typography>
        </Box>

        {/* Sort tabs */}
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <ToggleButtonGroup
            value={sort}
            exclusive
            onChange={handleSortChange}
            size="small"
            sx={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(147,51,234,0.25)',
              borderRadius: 2,
              '& .MuiToggleButton-root': {
                color: 'rgba(255,255,255,0.5)',
                border: 'none',
                px: 2.5,
                py: 0.75,
                fontSize: '0.82rem',
                textTransform: 'none',
                gap: 0.5,
                '&.Mui-selected': {
                  background: 'linear-gradient(135deg, rgba(124,58,237,0.4), rgba(219,39,119,0.3))',
                  color: 'white',
                },
                '&:hover': { background: 'rgba(168,85,247,0.12)' },
              },
            }}
          >
            <ToggleButton value="newest">
              <AccessTimeIcon sx={{ fontSize: 16 }} /> Latest
            </ToggleButton>
            <ToggleButton value="popular">
              <WhatshotIcon sx={{ fontSize: 16 }} /> Popular
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {/* Error */}
        {error && (
          <Alert severity="error" sx={{ mb: 3, background: 'rgba(239,68,68,0.1)', color: '#fca5a5', borderColor: 'rgba(239,68,68,0.3)' }}>
            {error}
          </Alert>
        )}

        {/* Loading */}
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress sx={{ color: '#a855f7' }} />
          </Box>
        )}

        {/* Empty state */}
        {!loading && !error && posts.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <AutoAwesomeIcon sx={{ fontSize: 64, color: 'rgba(168,85,247,0.25)', mb: 2 }} />
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.3)', mb: 1 }}>
              No posts yet
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.2)' }}>
              Be the first to share your anime artwork!
            </Typography>
          </Box>
        )}

        {/* Feed */}
        {!loading && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={user?.id}
                onDeleted={handlePostDeleted}
              />
            ))}
          </Box>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 5 }}>
            <Pagination
              count={totalPages}
              page={page}
              onChange={handlePageChange}
              showFirstButton
              showLastButton
              sx={{
                '& .MuiPaginationItem-root': {
                  color: 'rgba(255,255,255,0.6)',
                  borderColor: 'rgba(147,51,234,0.3)',
                  '&.Mui-selected': {
                    background: 'linear-gradient(135deg, #7c3aed, #db2777)',
                    color: 'white',
                    borderColor: 'transparent',
                  },
                  '&:hover': { background: 'rgba(168,85,247,0.15)' },
                },
              }}
            />
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default AniVerse;
