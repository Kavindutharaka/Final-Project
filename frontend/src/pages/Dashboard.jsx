import React, { useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import UploadForm from '../components/UploadForm';
import ConversionResult from '../components/ConversionResult';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
  const { user } = useAuth();
  const [conversionResult, setConversionResult] = useState(null);
  const [isConverting, setIsConverting] = useState(false);

  const handleConversionComplete = (result) => {
    setConversionResult(result);
    setIsConverting(false);
  };

  const handleNewConversion = () => {
    setConversionResult(null);
  };

  return (
    <Box
      sx={{
        minHeight: 'calc(100vh - 64px)',
        pt: 4,
        pb: 6,
      }}
    >
      <Container maxWidth="lg">
        {/* Welcome Header */}
        <Box sx={{ mb: 4, textAlign: 'center' }}>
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
            Welcome back, {user?.name?.split(' ')[0] || 'Artist'}!
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Transform your photos into beautiful anime artwork
          </Typography>
        </Box>

        {/* Stats/Info Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card
              sx={{
                background: 'linear-gradient(135deg, rgba(124, 77, 255, 0.2) 0%, rgba(124, 77, 255, 0.05) 100%)',
                border: '1px solid rgba(124, 77, 255, 0.3)',
              }}
            >
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <CloudUploadIcon sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Easy Upload
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  PNG, JPG up to 10MB
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card
              sx={{
                background: 'linear-gradient(135deg, rgba(255, 64, 129, 0.2) 0%, rgba(255, 64, 129, 0.05) 100%)',
                border: '1px solid rgba(255, 64, 129, 0.3)',
              }}
            >
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <AutoAwesomeIcon sx={{ fontSize: 40, color: 'secondary.main', mb: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  AI Powered
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Advanced style transfer
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card
              sx={{
                background: 'linear-gradient(135deg, rgba(0, 230, 118, 0.2) 0%, rgba(0, 230, 118, 0.05) 100%)',
                border: '1px solid rgba(0, 230, 118, 0.3)',
              }}
            >
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <PhotoLibraryIcon sx={{ fontSize: 40, color: 'success.main', mb: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  Secure Library
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  All images saved privately
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Main Content Area */}
        <Grid container spacing={4}>
          {/* Upload Section */}
          <Grid item xs={12} lg={conversionResult ? 6 : 12}>
            <Card
              sx={{
                p: 3,
                minHeight: conversionResult ? 'auto' : 400,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 600, flexGrow: 1 }}>
                  Upload Image
                </Typography>
                <Chip
                  label="AI Ready"
                  size="small"
                  sx={{
                    background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
                    color: 'white',
                  }}
                />
              </Box>
              <UploadForm
                onConversionStart={() => setIsConverting(true)}
                onConversionComplete={handleConversionComplete}
                disabled={isConverting}
              />
            </Card>
          </Grid>

          {/* Result Section */}
          {conversionResult && (
            <Grid item xs={12} lg={6}>
              <ConversionResult
                result={conversionResult}
                onNewConversion={handleNewConversion}
              />
            </Grid>
          )}
        </Grid>

        {/* Tips Section */}
        <Box sx={{ mt: 4 }}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
              Tips for Best Results
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary">
                  📸 Use high-resolution photos
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary">
                  👤 Face photos work best
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary">
                  💡 Good lighting improves results
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2" color="text.secondary">
                  🎯 Center your subject
                </Typography>
              </Grid>
            </Grid>
          </Card>
        </Box>

        {/* TODO: Add real-time conversion queue status */}
        {/* TODO: Add recent conversions quick preview */}
        {/* TODO: Add style selection options */}
      </Container>
    </Box>
  );
};

export default Dashboard;
