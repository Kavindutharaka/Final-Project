import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Typography, CircularProgress } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

const AuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleCallback = async () => {
      const token = searchParams.get('token');
      const userDataParam = searchParams.get('user');
      const errorParam = searchParams.get('error');

      if (errorParam) {
        setError(errorParam);
        toast.error(`Authentication failed: ${errorParam}`);
        setTimeout(() => navigate('/login'), 3000);
        return;
      }

      if (token && userDataParam) {
        try {
          const userData = JSON.parse(decodeURIComponent(userDataParam));
          login(token, userData);
          toast.success(`Welcome, ${userData.name || 'User'}!`);
          navigate('/dashboard');
        } catch (err) {
          console.error('Failed to parse user data:', err);
          setError('Invalid authentication response');
          toast.error('Authentication failed. Please try again.');
          setTimeout(() => navigate('/login'), 3000);
        }
      } else {
        setError('Missing authentication data');
        toast.error('Authentication failed. Please try again.');
        setTimeout(() => navigate('/login'), 3000);
      }
    };

    handleCallback();
  }, [searchParams, login, navigate]);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
      }}
    >
      {error ? (
        <>
          <Typography
            variant="h5"
            sx={{
              color: 'error.main',
              mb: 2,
              fontWeight: 600,
            }}
          >
            Authentication Error
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {error}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Redirecting to login...
          </Typography>
        </>
      ) : (
        <>
          <Box
            sx={{
              position: 'relative',
              display: 'inline-flex',
              mb: 3,
            }}
          >
            <CircularProgress
              size={60}
              thickness={4}
              sx={{
                color: 'primary.main',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                top: -4,
                left: -4,
                right: -4,
                bottom: -4,
                borderRadius: '50%',
                border: '2px solid transparent',
                borderTopColor: 'secondary.main',
                animation: 'spin 1.5s linear infinite reverse',
                '@keyframes spin': {
                  '0%': { transform: 'rotate(0deg)' },
                  '100%': { transform: 'rotate(360deg)' },
                },
              }}
            />
          </Box>
          <Typography
            variant="h5"
            sx={{
              background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              fontWeight: 600,
            }}
          >
            Completing Sign In...
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Please wait while we set up your account
          </Typography>
        </>
      )}
    </Box>
  );
};

export default AuthCallback;
