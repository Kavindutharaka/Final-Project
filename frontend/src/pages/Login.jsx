import React from 'react';
import {
  Box,
  Button,
  Container,
  Typography,
  Paper,
  Divider,
} from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { loginWithGoogle } = useAuth();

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
      {/* Animated background elements */}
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
            p: 5,
            textAlign: 'center',
            background: 'rgba(22, 33, 62, 0.9)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(124, 77, 255, 0.3)',
            borderRadius: 4,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Logo/Icon */}
          <Box
            sx={{
              mb: 3,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 32px rgba(124, 77, 255, 0.4)',
                animation: 'pulse 2s ease-in-out infinite',
              }}
            >
              <AutoAwesomeIcon sx={{ fontSize: 40, color: 'white' }} />
            </Box>
          </Box>

          {/* Title */}
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontWeight: 700,
              mb: 1,
              background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Photo to Anime
          </Typography>
          <Typography
            variant="h6"
            sx={{
              color: 'text.secondary',
              mb: 4,
              fontWeight: 400,
            }}
          >
            Transform your photos into stunning anime artwork
          </Typography>

          <Divider sx={{ mb: 4, borderColor: 'rgba(124, 77, 255, 0.2)' }} />

          {/* Features preview */}
          <Box sx={{ mb: 4, textAlign: 'left' }}>
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mb: 2 }}
            >
              ✨ AI-powered anime style conversion
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mb: 2 }}
            >
              🎨 High-quality output images
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mb: 2 }}
            >
              📚 Secure personal image library
            </Typography>
          </Box>

          {/* Google Sign-in Button */}
          <Button
            variant="contained"
            size="large"
            startIcon={<GoogleIcon />}
            onClick={loginWithGoogle}
            fullWidth
            sx={{
              py: 1.5,
              fontSize: '1.1rem',
              background: 'linear-gradient(45deg, #7c4dff 30%, #ff4081 90%)',
              boxShadow: '0 4px 20px rgba(124, 77, 255, 0.4)',
              '&:hover': {
                background: 'linear-gradient(45deg, #651fff 30%, #f50057 90%)',
                boxShadow: '0 6px 25px rgba(124, 77, 255, 0.6)',
                transform: 'translateY(-2px)',
              },
              transition: 'all 0.3s ease',
            }}
            data-testid="google-signin-button"
          >
            Continue with Google
          </Button>

          {/* Terms notice */}
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              mt: 3,
              color: 'text.secondary',
              opacity: 0.7,
            }}
          >
            By signing in, you agree to our Terms of Service and Privacy Policy
          </Typography>
        </Paper>

        {/* Footer */}
        <Typography
          variant="body2"
          sx={{
            textAlign: 'center',
            mt: 3,
            color: 'text.secondary',
            opacity: 0.6,
          }}
        >
          © 2026 Photo to Anime Converter. Powered by AI.
        </Typography>
      </Container>
    </Box>
  );
};

export default Login;
