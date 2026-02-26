import React, { useState } from 'react';
import {
  Box,
  Button,
  Container,
  Typography,
  Paper,
  Divider,
  TextField,
  Tab,
  Tabs,
  IconButton,
  InputAdornment,
  CircularProgress,
  Alert,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { loginWithEmail, registerWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState(0); // 0 = Sign In, 1 = Sign Up
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTabChange = (_, newValue) => {
    setTab(newValue);
    setError('');
    setEmail('');
    setPassword('');
    setDisplayName('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 0) {
        const user = await loginWithEmail(email, password);
        toast.success(`Welcome back, ${user.displayName || user.email}!`);
      } else {
        const user = await registerWithEmail(email, password, displayName || email.split('@')[0]);
        toast.success(`Account created! Welcome, ${user.displayName}!`);
      }
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      // If backend returned validation details, show the first detail message
      const msg =
        (data?.details?.length ? data.details[0].message : null) ||
        data?.message ||
        (tab === 0 ? 'Login failed' : 'Registration failed');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      const user = await loginWithGoogle(credentialResponse);
      toast.success(`Welcome, ${user.displayName || user.email}!`);
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.message || 'Google sign in failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Animated background orbs */}
      <Box
        sx={{
          position: 'absolute',
          width: '300px',
          height: '300px',
          background: 'radial-gradient(circle, rgba(124, 77, 255, 0.3) 0%, transparent 70%)',
          top: '10%',
          left: '10%',
          animation: 'float 6s ease-in-out infinite',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: '400px',
          height: '400px',
          background: 'radial-gradient(circle, rgba(255, 64, 129, 0.2) 0%, transparent 70%)',
          bottom: '10%',
          right: '10%',
          animation: 'float 8s ease-in-out infinite reverse',
        }}
      />

      <Container maxWidth="sm">
        <Paper
          elevation={24}
          sx={{
            p: { xs: 3, sm: 5 },
            textAlign: 'center',
            background: 'rgba(22, 33, 62, 0.9)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(124, 77, 255, 0.3)',
            borderRadius: 4,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Logo */}
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'center' }}>
            <Box
              sx={{
                width: 70,
                height: 70,
                borderRadius: '50%',
                background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 32px rgba(124, 77, 255, 0.4)',
                animation: 'pulse 2s ease-in-out infinite',
              }}
            >
              <AutoAwesomeIcon sx={{ fontSize: 36, color: 'white' }} />
            </Box>
          </Box>

          {/* Title */}
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontWeight: 700,
              mb: 0.5,
              background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Photo to Anime
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
            Transform your photos into stunning anime artwork
          </Typography>

          {/* Sign In / Sign Up Tabs */}
          <Tabs
            value={tab}
            onChange={handleTabChange}
            centered
            sx={{
              mb: 3,
              '& .MuiTab-root': { color: 'text.secondary', fontWeight: 600 },
              '& .Mui-selected': { color: '#7c4dff !important' },
              '& .MuiTabs-indicator': { backgroundColor: '#7c4dff' },
            }}
          >
            <Tab label="Sign In" />
            <Tab label="Sign Up" />
          </Tabs>

          {/* Error Alert */}
          {error && (
            <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>
              {error}
            </Alert>
          )}

          {/* Email / Password Form */}
          <Box component="form" onSubmit={handleSubmit} sx={{ mb: 3 }}>
            {tab === 1 && (
              <TextField
                fullWidth
                label="Display Name (optional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                sx={{ mb: 2 }}
                inputProps={{ autoComplete: 'name' }}
              />
            )}
            <TextField
              fullWidth
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              sx={{ mb: 2 }}
              inputProps={{ autoComplete: 'email' }}
            />
            <TextField
              fullWidth
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              sx={{ mb: 3 }}
              helperText={
                tab === 1
                  ? 'Min 8 characters with uppercase, lowercase, and a number'
                  : undefined
              }
              inputProps={{
                autoComplete: tab === 0 ? 'current-password' : 'new-password',
              }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword(!showPassword)}
                      edge="end"
                      sx={{ color: 'text.secondary' }}
                    >
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={loading}
              sx={{
                py: 1.5,
                fontSize: '1rem',
                fontWeight: 600,
                background: 'linear-gradient(45deg, #7c4dff 30%, #ff4081 90%)',
                boxShadow: '0 4px 20px rgba(124, 77, 255, 0.4)',
                '&:hover': {
                  background: 'linear-gradient(45deg, #651fff 30%, #f50057 90%)',
                  boxShadow: '0 6px 25px rgba(124, 77, 255, 0.6)',
                  transform: 'translateY(-2px)',
                },
                '&:disabled': { opacity: 0.7 },
                transition: 'all 0.3s ease',
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : tab === 0 ? (
                'Sign In'
              ) : (
                'Create Account'
              )}
            </Button>
          </Box>

          <Divider sx={{ mb: 3, borderColor: 'rgba(124, 77, 255, 0.2)' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', px: 1 }}>
              OR
            </Typography>
          </Divider>

          {/* Google OAuth Button */}
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setError('Google sign in failed. Please try again.');
                toast.error('Google sign in failed');
              }}
              width="380"
              useOneTap={false}
              theme="filled_black"
              shape="rectangular"
              text={tab === 0 ? 'signin_with' : 'signup_with'}
            />
          </Box>

          {/* Terms */}
          <Typography
            variant="caption"
            sx={{ display: 'block', mt: 3, color: 'text.secondary', opacity: 0.7 }}
          >
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Typography>
        </Paper>

        <Typography
          variant="body2"
          sx={{ textAlign: 'center', mt: 3, color: 'text.secondary', opacity: 0.6 }}
        >
          © 2026 Photo to Anime Converter. Powered by AI.
        </Typography>
      </Container>
    </Box>
  );
};

export default Login;
