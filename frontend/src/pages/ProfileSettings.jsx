import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  TextField,
  Button,
  Avatar,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  Chip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import SaveIcon from '@mui/icons-material/Save';
import { toast } from 'react-toastify';
import { profileService } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

const ProfileSettings = () => {
  const { user, login } = useAuth();

  const [username, setUsername] = useState(user?.username || '');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'invalid'
  const checkTimeout = useRef(null);

  const [profilePicPreview, setProfilePicPreview] = useState(
    user?.profilePicture ? (user.profilePicture.startsWith('/api') ? `${BASE_URL}${user.profilePicture}` : user.profilePicture) : ''
  );
  const [coverPreview, setCoverPreview] = useState(
    user?.coverImage ? (user.coverImage.startsWith('/api') ? `${BASE_URL}${user.coverImage}` : user.coverImage) : ''
  );
  const [uploadingPic, setUploadingPic] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const profilePicRef = useRef(null);
  const coverRef = useRef(null);

  // Live username availability check
  const handleUsernameChange = (val) => {
    setUsername(val);
    clearTimeout(checkTimeout.current);

    if (!val.trim() || val.trim() === user?.username) {
      setUsernameStatus(null);
      return;
    }
    if (val.trim().length < 3 || !/^[a-zA-Z0-9_]+$/.test(val.trim())) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    checkTimeout.current = setTimeout(async () => {
      try {
        const res = await profileService.checkUsername(val.trim());
        setUsernameStatus(res.data.data.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus(null);
      }
    }, 500);
  };

  useEffect(() => () => clearTimeout(checkTimeout.current), []);

  // Profile picture upload
  const handleProfilePicChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setProfilePicPreview(URL.createObjectURL(file));
    setUploadingPic(true);
    try {
      const res = await profileService.uploadProfilePicture(file);
      toast.success('Profile picture updated!');
      // Update auth context so navbar shows new pic
      if (user) {
        const updated = { ...user, profilePicture: res.data.data.profilePicture };
        // Re-login with same token to refresh user context
      }
    } catch {
      toast.error('Failed to upload profile picture');
    } finally {
      setUploadingPic(false);
    }
  };

  // Cover image upload
  const handleCoverChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCoverPreview(URL.createObjectURL(file));
    setUploadingCover(true);
    try {
      await profileService.uploadCoverImage(file);
      toast.success('Cover image updated!');
    } catch {
      toast.error('Failed to upload cover image');
    } finally {
      setUploadingCover(false);
    }
  };

  // Save text profile fields
  const handleSave = async () => {
    if (usernameStatus === 'taken') {
      toast.error('Username is already taken');
      return;
    }
    if (usernameStatus === 'invalid') {
      toast.error('Invalid username format');
      return;
    }
    setSaving(true);
    try {
      const res = await profileService.updateProfile({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        bio: bio.trim(),
      });
      toast.success('Profile saved!');
      // Update stored user so AuthContext has the latest username
      const updatedUser = res.data.data.user;
      const token = document.cookie.match(/authToken=([^;]+)/)?.[1];
      if (token) login(token, { ...user, ...updatedUser });
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to save profile';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const usernameAdornment = () => {
    if (usernameStatus === 'checking') return <CircularProgress size={16} sx={{ color: '#a855f7' }} />;
    if (usernameStatus === 'available') return <CheckCircleIcon sx={{ fontSize: 18, color: '#22c55e' }} />;
    if (usernameStatus === 'taken') return <CancelIcon sx={{ fontSize: 18, color: '#ef4444' }} />;
    if (usernameStatus === 'invalid') return <CancelIcon sx={{ fontSize: 18, color: '#f97316' }} />;
    return null;
  };

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      color: 'white',
      '& fieldset': { borderColor: 'rgba(147,51,234,0.3)' },
      '&:hover fieldset': { borderColor: 'rgba(147,51,234,0.6)' },
      '&.Mui-focused fieldset': { borderColor: '#a855f7' },
    },
    '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.5)' },
    '& .MuiInputLabel-root.Mui-focused': { color: '#a855f7' },
  };

  return (
    <Box sx={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f0624 0%, #0d1b2a 100%)', pt: 4, pb: 8 }}>
      <Container maxWidth="sm">
        <Typography variant="h5" fontWeight={800} sx={{ color: 'white', mb: 4 }}>
          Profile Settings
        </Typography>

        {/* Cover image */}
        <Box
          sx={{
            width: '100%',
            height: 180,
            borderRadius: 2,
            background: coverPreview ? `url(${coverPreview}) center/cover no-repeat` : 'linear-gradient(135deg, #3b0764, #1e3a5f)',
            position: 'relative',
            mb: 2,
            overflow: 'hidden',
            border: '1px solid rgba(147,51,234,0.25)',
            cursor: 'pointer',
          }}
          onClick={() => coverRef.current?.click()}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0,0,0,0.35)',
              opacity: 0,
              transition: 'opacity 0.2s',
              '&:hover': { opacity: 1 },
            }}
          >
            {uploadingCover ? (
              <CircularProgress sx={{ color: 'white' }} />
            ) : (
              <Box sx={{ textAlign: 'center', color: 'white' }}>
                <CameraAltIcon sx={{ fontSize: 32, mb: 0.5 }} />
                <Typography variant="caption">Change Cover</Typography>
              </Box>
            )}
          </Box>
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={handleCoverChange} />
        </Box>

        {/* Profile picture */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
          <Box sx={{ position: 'relative' }}>
            <Avatar
              src={profilePicPreview}
              sx={{ width: 80, height: 80, fontSize: '2rem', bgcolor: '#7c3aed', border: '3px solid rgba(168,85,247,0.4)' }}
            >
              {!profilePicPreview && (username?.charAt(0).toUpperCase() || 'U')}
            </Avatar>
            <IconButton
              onClick={() => profilePicRef.current?.click()}
              size="small"
              sx={{
                position: 'absolute',
                bottom: -4,
                right: -4,
                background: '#7c3aed',
                color: 'white',
                width: 26,
                height: 26,
                '&:hover': { background: '#6d28d9' },
              }}
            >
              {uploadingPic ? <CircularProgress size={12} sx={{ color: 'white' }} /> : <EditIcon sx={{ fontSize: 14 }} />}
            </IconButton>
            <input ref={profilePicRef} type="file" accept="image/*" hidden onChange={handleProfilePicChange} />
          </Box>
          <Box>
            <Typography variant="body1" fontWeight={700} sx={{ color: 'white' }}>
              {displayName || username || 'Your Name'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#a855f7' }}>@{username || 'username'}</Typography>
          </Box>
        </Box>

        {/* Form fields */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <TextField
            label="Username"
            value={username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            fullWidth
            inputProps={{ maxLength: 30 }}
            helperText={
              usernameStatus === 'taken' ? 'Username is taken' :
              usernameStatus === 'invalid' ? '3–30 chars, letters/numbers/underscores only' :
              usernameStatus === 'available' ? 'Username is available' :
              'This is your unique @username shown in AniVerse'
            }
            FormHelperTextProps={{
              sx: {
                color: usernameStatus === 'taken' ? '#ef4444' :
                       usernameStatus === 'available' ? '#22c55e' :
                       usernameStatus === 'invalid' ? '#f97316' :
                       'rgba(255,255,255,0.4)',
              },
            }}
            InputProps={{ endAdornment: usernameAdornment() }}
            sx={fieldSx}
          />

          <TextField
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            fullWidth
            inputProps={{ maxLength: 100 }}
            sx={fieldSx}
          />

          <TextField
            label="Bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            fullWidth
            multiline
            rows={3}
            inputProps={{ maxLength: 200 }}
            helperText={`${bio.length}/200`}
            FormHelperTextProps={{ sx: { color: 'rgba(255,255,255,0.3)', textAlign: 'right' } }}
            sx={fieldSx}
          />

          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving || usernameStatus === 'taken' || usernameStatus === 'invalid'}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
            sx={{
              background: 'linear-gradient(135deg, #7c3aed, #db2777)',
              '&:hover': { background: 'linear-gradient(135deg, #6d28d9, #be185d)' },
              '&:disabled': { opacity: 0.6 },
              fontWeight: 700,
              py: 1.25,
            }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default ProfileSettings;
