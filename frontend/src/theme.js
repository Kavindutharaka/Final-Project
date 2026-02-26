import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#7c4dff',
      light: '#b47cff',
      dark: '#3f1dcb',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#ff4081',
      light: '#ff79b0',
      dark: '#c60055',
      contrastText: '#ffffff',
    },
    background: {
      default: '#1a1a2e',
      paper: '#16213e',
    },
    text: {
      primary: '#ffffff',
      secondary: 'rgba(255, 255, 255, 0.7)',
    },
    success: {
      main: '#00e676',
    },
    error: {
      main: '#ff5252',
    },
    warning: {
      main: '#ffab40',
    },
    info: {
      main: '#40c4ff',
    },
  },
  typography: {
    fontFamily: '"Poppins", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontWeight: 700,
      fontSize: '3rem',
      background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    },
    h2: {
      fontWeight: 600,
      fontSize: '2.5rem',
    },
    h3: {
      fontWeight: 600,
      fontSize: '2rem',
    },
    h4: {
      fontWeight: 500,
      fontSize: '1.5rem',
    },
    h5: {
      fontWeight: 500,
      fontSize: '1.25rem',
    },
    h6: {
      fontWeight: 500,
      fontSize: '1rem',
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 25,
          padding: '10px 24px',
          fontSize: '1rem',
        },
        containedPrimary: {
          background: 'linear-gradient(45deg, #7c4dff 30%, #b47cff 90%)',
          boxShadow: '0 3px 15px rgba(124, 77, 255, 0.4)',
          '&:hover': {
            background: 'linear-gradient(45deg, #651fff 30%, #7c4dff 90%)',
            boxShadow: '0 5px 20px rgba(124, 77, 255, 0.6)',
          },
        },
        containedSecondary: {
          background: 'linear-gradient(45deg, #ff4081 30%, #ff79b0 90%)',
          boxShadow: '0 3px 15px rgba(255, 64, 129, 0.4)',
          '&:hover': {
            background: 'linear-gradient(45deg, #f50057 30%, #ff4081 90%)',
            boxShadow: '0 5px 20px rgba(255, 64, 129, 0.6)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'rgba(22, 33, 62, 0.8)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(124, 77, 255, 0.2)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'rgba(22, 33, 62, 0.9)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 4px 30px rgba(0, 0, 0, 0.3)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            '& fieldset': {
              borderColor: 'rgba(124, 77, 255, 0.3)',
            },
            '&:hover fieldset': {
              borderColor: 'rgba(124, 77, 255, 0.5)',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#7c4dff',
            },
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: 5,
          height: 8,
          backgroundColor: 'rgba(124, 77, 255, 0.2)',
        },
        bar: {
          borderRadius: 5,
          background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
        },
      },
    },
  },
});

export default theme;
