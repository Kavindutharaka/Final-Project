import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Avatar,
  Typography,
  Button,
  Chip,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import MessageIcon from '@mui/icons-material/Message';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FavoriteIcon from '@mui/icons-material/Favorite';
import GridOnIcon from '@mui/icons-material/GridOn';
import PostGrid from '../components/PostGrid';
import { profileService } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
const POSTS_PER_PAGE = 12;

const PublicProfile = () => {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user: me } = useAuth();

  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({ posts: 0, totalLikes: 0 });
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [error, setError] = useState(null);

  const isOwn = me?.username === username;

  // Load profile info
  useEffect(() => {
    const load = async () => {
      setLoadingProfile(true);
      setError(null);
      try {
        const res = await profileService.getProfile(username);
        setProfile(res.data.data.user);
        setStats(res.data.data.stats);
      } catch (err) {
        setError(err?.response?.status === 404 ? 'User not found' : 'Failed to load profile');
      } finally {
        setLoadingProfile(false);
      }
    };
    load();
  }, [username]);

  // Load first page of posts once profile is loaded
  const loadPosts = useCallback(async (pageNum, append = false) => {
    setLoadingPosts(true);
    try {
      const res = await profileService.getProfilePosts(username, pageNum, POSTS_PER_PAGE);
      const { posts: fetched, hasMore: more } = res.data.data;
      setPosts((prev) => (append ? [...prev, ...fetched] : fetched));
      setHasMore(more);
    } catch {
      // silently fail for posts
    } finally {
      setLoadingPosts(false);
    }
  }, [username]);

  useEffect(() => {
    if (profile) {
      setPosts([]);
      setPage(1);
      loadPosts(1, false);
    }
  }, [profile, loadPosts]);

  const handleLoadMore = async () => {
    const next = page + 1;
    await loadPosts(next, true);
    setPage(next);
  };

  const handleMessage = () => {
    navigate(`/messages?with=${username}`);
  };

  const handlePostDeleted = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setStats((s) => ({ ...s, posts: Math.max(0, s.posts - 1) }));
  };

  if (loadingProfile) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
        <CircularProgress sx={{ color: '#a855f7' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 8 }}>
        <Alert severity="error" sx={{ background: 'rgba(239,68,68,0.1)', color: '#fca5a5' }}>
          {error}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f0624 0%, #0d1b2a 100%)' }}>
      {/* Cover image */}
      <Box
        sx={{
          width: '100%',
          height: { xs: 160, md: 240 },
          background: profile?.coverImage
            ? `url(${BASE_URL}${profile.coverImage}) center/cover no-repeat`
            : 'linear-gradient(135deg, #3b0764 0%, #1e3a5f 100%)',
          position: 'relative',
        }}
      />

      <Container maxWidth="md">
        {/* Avatar + actions row */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
            mt: -5,
            mb: 2,
            px: { xs: 0, sm: 1 },
          }}
        >
          <Avatar
            src={profile?.profilePicture ? `${BASE_URL}${profile.profilePicture}` : profile?.profilePicture}
            sx={{
              width: 96,
              height: 96,
              border: '4px solid #0f0624',
              fontSize: '2.5rem',
              bgcolor: '#7c3aed',
              flexShrink: 0,
            }}
          >
            {!profile?.profilePicture && (profile?.username?.charAt(0).toUpperCase() || 'U')}
          </Avatar>

          <Box sx={{ display: 'flex', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
            {isOwn ? (
              <Button
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={() => navigate('/profile')}
                size="small"
                sx={{
                  color: 'rgba(255,255,255,0.8)',
                  borderColor: 'rgba(255,255,255,0.25)',
                  '&:hover': { borderColor: '#a855f7', color: '#a855f7' },
                }}
              >
                Edit Profile
              </Button>
            ) : (
              <Button
                variant="contained"
                startIcon={<MessageIcon />}
                onClick={handleMessage}
                size="small"
                sx={{
                  background: 'linear-gradient(135deg, #7c3aed, #db2777)',
                  '&:hover': { background: 'linear-gradient(135deg, #6d28d9, #be185d)' },
                  fontWeight: 700,
                }}
              >
                Message
              </Button>
            )}
          </Box>
        </Box>

        {/* Name + username + bio */}
        <Box sx={{ px: { xs: 0, sm: 1 }, mb: 3 }}>
          <Typography variant="h5" fontWeight={800} sx={{ color: 'white', lineHeight: 1.2 }}>
            {profile?.displayName || profile?.username}
          </Typography>
          <Typography variant="body2" sx={{ color: '#a855f7', fontWeight: 600, mb: 0.75 }}>
            @{profile?.username}
          </Typography>
          {profile?.bio && (
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.65)', maxWidth: 480 }}>
              {profile.bio}
            </Typography>
          )}

          {/* Stats */}
          <Box sx={{ display: 'flex', gap: 3, mt: 2, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <GridOnIcon sx={{ fontSize: 18, color: 'rgba(255,255,255,0.5)' }} />
              <Typography variant="body2" fontWeight={700} sx={{ color: 'white' }}>{stats.posts}</Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)' }}>posts</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <FavoriteIcon sx={{ fontSize: 18, color: '#ec4899' }} />
              <Typography variant="body2" fontWeight={700} sx={{ color: 'white' }}>{stats.totalLikes}</Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)' }}>total likes</Typography>
            </Box>
          </Box>
        </Box>

        <Divider sx={{ borderColor: 'rgba(147,51,234,0.2)', mb: 0.5 }} />

        {/* Posts grid header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5, mb: 1 }}>
          <AutoAwesomeIcon sx={{ fontSize: 16, color: '#a855f7' }} />
          <Typography variant="body2" fontWeight={700} sx={{ color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.72rem' }}>
            Posts
          </Typography>
        </Box>

        {/* TikTok grid */}
        <PostGrid
          posts={posts}
          loading={loadingPosts && posts.length === 0}
          currentUserId={me?.id}
          onPostDeleted={handlePostDeleted}
        />

        {/* Load more */}
        {hasMore && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 4 }}>
            <Button
              onClick={handleLoadMore}
              disabled={loadingPosts}
              variant="outlined"
              startIcon={loadingPosts ? <CircularProgress size={14} sx={{ color: '#a855f7' }} /> : null}
              sx={{
                color: '#a855f7',
                borderColor: 'rgba(168,85,247,0.4)',
                '&:hover': { borderColor: '#a855f7', background: 'rgba(168,85,247,0.08)' },
              }}
            >
              {loadingPosts ? 'Loading...' : 'Load More'}
            </Button>
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default PublicProfile;
