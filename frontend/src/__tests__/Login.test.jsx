import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import Login from '../pages/Login';
import { AuthProvider } from '../context/AuthContext';
import theme from '../theme';

// Mock the useAuth hook
const mockLoginWithGoogle = jest.fn();

jest.mock('../context/AuthContext', () => ({
  ...jest.requireActual('../context/AuthContext'),
  useAuth: () => ({
    loginWithGoogle: mockLoginWithGoogle,
    isAuthenticated: false,
    loading: false,
    user: null,
  }),
}));

const renderLogin = () => {
  return render(
    <BrowserRouter>
      <ThemeProvider theme={theme}>
        <Login />
      </ThemeProvider>
    </BrowserRouter>
  );
};

describe('Login Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders login page with title', () => {
    renderLogin();

    expect(screen.getByText('Photo to Anime')).toBeInTheDocument();
    expect(screen.getByText(/Transform your photos/i)).toBeInTheDocument();
  });

  test('renders Google sign-in button', () => {
    renderLogin();

    const googleButton = screen.getByTestId('google-signin-button');
    expect(googleButton).toBeInTheDocument();
    expect(googleButton).toHaveTextContent(/Continue with Google/i);
  });

  test('calls loginWithGoogle when button is clicked', () => {
    renderLogin();

    const googleButton = screen.getByTestId('google-signin-button');
    fireEvent.click(googleButton);

    expect(mockLoginWithGoogle).toHaveBeenCalledTimes(1);
  });

  test('renders feature list', () => {
    renderLogin();

    expect(screen.getByText(/AI-powered anime style conversion/i)).toBeInTheDocument();
    expect(screen.getByText(/High-quality output images/i)).toBeInTheDocument();
    expect(screen.getByText(/Secure personal image library/i)).toBeInTheDocument();
  });

  test('renders terms notice', () => {
    renderLogin();

    expect(screen.getByText(/By signing in, you agree/i)).toBeInTheDocument();
  });
});
