# Photo to Anime Converter - Frontend

A React-based frontend for the Photo to Anime Converter application. Transform your photos into stunning anime-style artwork using AI.

## Features

- **Google OAuth Authentication** - Secure sign-in with Google
- **Image Upload** - Drag & drop or click to upload PNG/JPG images (up to 10MB)
- **AI Conversion** - Real-time progress tracking during anime style conversion
- **Image Library** - View, compare, and download your converted images
- **Responsive Design** - Works on desktop and mobile devices
- **Anime-themed UI** - Vibrant purple and pink color scheme with smooth animations

## Tech Stack

- **React 18** - UI framework
- **Material-UI (MUI)** - Component library
- **React Router v6** - Client-side routing
- **Axios** - HTTP client with interceptors
- **React Context** - State management for auth
- **React Toastify** - Toast notifications

## Project Structure

```
frontend/
├── public/
│   └── index.html
├── src/
│   ├── __tests__/           # Test files
│   │   ├── Login.test.jsx
│   │   ├── UploadForm.test.jsx
│   │   └── setupTests.js
│   ├── components/          # Reusable components
│   │   ├── ConversionResult.jsx
│   │   ├── ImageCard.jsx
│   │   ├── Navbar.jsx
│   │   ├── ProtectedRoute.jsx
│   │   └── UploadForm.jsx
│   ├── context/             # React Context
│   │   └── AuthContext.js
│   ├── hooks/               # Custom hooks
│   │   ├── index.js
│   │   ├── useImageUpload.js
│   │   └── useLibrary.js
│   ├── pages/               # Page components
│   │   ├── AuthCallback.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Library.jsx
│   │   └── Login.jsx
│   ├── services/            # API services
│   │   └── api.js
│   ├── App.js               # Main app component
│   ├── index.css            # Global styles
│   ├── index.js             # Entry point
│   └── theme.js             # MUI theme config
├── .env.example
├── .gitignore
├── Dockerfile
├── nginx.conf
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Backend API running on http://localhost:3000

### Installation

1. Clone the repository
2. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Create environment file:
   ```bash
   cp .env.example .env
   ```
5. Start the development server:
   ```bash
   npm start
   ```

The app will open at http://localhost:3001 (or next available port).

## Available Scripts

- `npm start` - Run development server
- `npm test` - Run tests with Jest
- `npm run build` - Build for production
- `npm run eject` - Eject from Create React App (irreversible)

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `REACT_APP_API_URL` | Backend API base URL | `http://localhost:3000` |
| `REACT_APP_ENV` | Environment name | `development` |

## Docker Deployment

### Build the Docker image:

```bash
docker build -t photo-to-anime-frontend .
```

### Run the container:

```bash
docker run -p 80:80 photo-to-anime-frontend
```

### Using Docker Compose (with backend):

```yaml
version: '3.8'
services:
  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    environment:
      - REACT_APP_API_URL=http://backend:3000

  backend:
    build: ./backend
    ports:
      - "3000:3000"
    # ... backend config
```

## API Endpoints Used

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/google` | GET | Initiate Google OAuth |
| `/auth/verify` | GET | Verify JWT token |
| `/upload` | POST | Upload image for conversion |
| `/library` | GET | Get user's image library |
| `/library/:id` | DELETE | Delete an image |

## Authentication Flow

1. User clicks "Continue with Google" on Login page
2. Redirected to backend `/auth/google` endpoint
3. Google OAuth flow completes
4. Backend redirects to `/auth/callback?token=JWT&user=userData`
5. Frontend stores JWT in localStorage
6. All API requests include `Authorization: Bearer <token>` header

## TODO / Future Enhancements

- [ ] Real-time conversion updates via WebSocket
- [ ] Multiple anime style options
- [ ] Image quality/resolution settings
- [ ] Infinite scroll in library
- [ ] Image comparison slider
- [ ] Batch upload support
- [ ] Social sharing features
- [ ] User profile page
- [ ] Dark/light theme toggle

## Testing

Run the test suite:

```bash
npm test
```

Run tests with coverage:

```bash
npm test -- --coverage
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## License

This project is part of an ESU Final Project.
