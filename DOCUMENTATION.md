# Photo to Anime Converter — Technical Documentation

---

## Table of Contents

1. [Software Engineering Practices](#1-software-engineering-practices)
   - [Security](#security)
   - [Performance](#performance)
   - [User-Friendliness](#user-friendliness)
2. [Available API Endpoints](#2-available-api-endpoints)
   - [Authentication Routes](#authentication-routes)
   - [Image Routes](#image-routes)
   - [Library Routes](#library-routes)
   - [Status Route](#status-route)
3. [MongoDB Schemas](#3-mongodb-schemas)
   - [User Schema](#user-schema)
   - [Image Schema](#image-schema)

---

## 1. Software Engineering Practices

### Security

#### 1.1 Password Hashing (bcrypt)
**Where:** `src/models/User.js` — `userSchema.pre('save')` hook (line 111)

Passwords are never stored as plain text. Before a user document is saved, the password is salted and hashed using bcrypt with a cost factor of **12 rounds**.

```js
const salt = await bcrypt.genSalt(12);
this.password = await bcrypt.hash(this.password, salt);
```

The schema also sets `select: false` on the `password` field (line 17), so it is **never returned in query results** unless explicitly requested with `.select('+password')`.

---

#### 1.2 JWT Authentication (Stateless Sessions)
**Where:** `src/middleware/auth.js` — `generateToken()` and `authenticate` middleware

All protected routes require a Bearer JWT token in the `Authorization` header. The middleware verifies the token signature, checks that the user still exists and is active, then attaches `req.user` for downstream handlers. Token expiry is configurable via `config.jwtExpiresIn`.

---

#### 1.3 Google OAuth 2.0 (SSO)
**Where:** `src/config/passport.js`, `src/controllers/authController.js`

Users can sign in with their Google account using Passport.js Google Strategy. The backend validates the Google access token, creates or updates the user, and returns a JWT. Sessions are **not used** — the system is fully stateless.

---

#### 1.4 Helmet (HTTP Security Headers)
**Where:** `src/server.js` — `app.use(helmet(...))` (line 23)

Helmet sets a suite of HTTP security headers on every response:
- `Content-Security-Policy` — restricts script/style sources to `'self'`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Strict-Transport-Security` (HSTS)
- `Cross-Origin-Resource-Policy: cross-origin` (allows image loading from frontend)

---

#### 1.5 CORS — Origin Whitelist
**Where:** `src/server.js` — `corsOptions` (line 36)

CORS is configured to only allow requests from the frontend URL (`config.frontendUrl`). In development, `localhost:3000` and `localhost:3001` are also added. All other origins are blocked with a logged warning. Only the methods `GET, POST, PUT, DELETE, OPTIONS` and headers `Content-Type, Authorization` are permitted.

---

#### 1.6 Rate Limiting
**Where:** `src/middleware/rateLimiter.js`

Three distinct rate limiters protect different surfaces:

| Limiter | Limit | Applied To |
|---|---|---|
| `apiLimiter` | Config default | All `/api/*` routes (`server.js` line 87) |
| `authLimiter` | 10 req / 15 min | Auth endpoints (`authRoutes.js`) |
| `uploadLimiter` | 30 req / 1 hour | `POST /api/upload` |
| `imageLimiter` | 100 req / 1 min | `GET /api/image/:id` |

The key generator uses the authenticated user's ID when available, falling back to IP address for unauthenticated requests.

---

#### 1.7 Input Validation (express-validator)
**Where:** `src/middleware/validation.js`

All incoming request data is validated before reaching any controller. Rule sets include:
- `userRegistration` — email format, password strength (min 8 chars, must have uppercase, lowercase, digit)
- `userLogin` — email normalisation, non-empty password
- `uploadMetadata` — title ≤ 200 chars, description ≤ 1000 chars, tags array ≤ 10 items each ≤ 50 chars, style enum
- `libraryQuery` — page/limit integers, status/sortBy/sortOrder enums
- `imageId` — must be a valid UUID v4
- `updateImage` — same metadata rules plus `isPublic` boolean

Validation errors are returned as structured JSON: `{ field, message, value }` per error.

---

#### 1.8 File Upload Validation (multer)
**Where:** `src/middleware/upload.js` — `fileFilter()` (line 11) and `validateImageDimensions()` (line 106)

Uploaded files are checked at two levels:
1. **MIME type + extension** — only `image/jpeg`, `image/png` with `.jpg`/`.jpeg`/`.png` extensions accepted
2. **Dimensions** — must be between 100×100px and 4096×4096px (checked via sharp)

Files are held in memory (`multer.memoryStorage()`) and never written to disk.

---

#### 1.9 AES-256-CBC Encryption at Rest
**Where:** `src/services/encryptionService.js`, `src/services/gridfsService.js`

Every image stored in GridFS is encrypted with AES-256-CBC before storage:
- A **random 16-byte IV** is generated per file (`crypto.randomBytes(16)`)
- The encryption key is derived from the `ENCRYPTION_KEY` environment variable via SHA-256 to guarantee 32 bytes
- The IV is stored alongside the file record in the Image schema (separate `iv` fields for `animeImage` and `thumbnail`)
- On retrieval, the correct per-file IV is used for decryption

---

#### 1.10 UUID as Public Access Token (Capability-based Access Control)
**Where:** `src/models/Image.js` line 12, `src/routes/imageRoutes.js` line 35

Image files are served at `GET /api/image/:id` without JWT authentication. The `:id` is a **UUIDv4 public ID** — unguessable (122 bits of randomness) — which acts as an implicit access token. Ownership is enforced in all other endpoints (update, delete, metadata) via JWT.

---

#### 1.11 Soft Delete (Data Retention)
**Where:** `src/models/Image.js` — `softDelete()` method (line 251), `isDeleted` field (line 142)

Images are never hard-deleted by default. Setting `isDeleted = true` records a `deletedAt` timestamp and excludes the record from all queries. This prevents accidental data loss and allows potential recovery.

---

#### 1.12 Password Not Returned in API Responses
**Where:** `src/models/User.js` — `toJSON` transform (line 88)

The User schema's `toJSON` transform deletes the `password` and `__v` fields before any serialisation, so they can never leak into API responses.

---

### Performance

#### 2.1 MongoDB Compound Indexes
**Where:** `src/models/Image.js` (lines 190–192), `src/models/User.js` (lines 99–100)

Indexes are declared for the most common query patterns:

**Image:**
```js
imageSchema.index({ userId: 1, createdAt: -1 });   // library pagination
imageSchema.index({ userId: 1, status: 1 });        // status filtering
imageSchema.index({ userId: 1, isDeleted: 1, createdAt: -1 }); // library (active only)
```
**User:**
```js
userSchema.index({ createdAt: -1 });
userSchema.index({ email: 1, authProvider: 1 });    // login lookup
```
Individual fields `publicId`, `googleId`, `email`, `status`, `isDeleted` also have single-field indexes.

---

#### 2.2 Pagination
**Where:** `src/controllers/libraryController.js` — `getLibrary()`

The library endpoint uses server-side pagination (`skip` + `limit`) to avoid sending all images to the client at once. The default page size is 12; the maximum allowed by validation is 50.

---

#### 2.3 In-Memory File Handling
**Where:** `src/middleware/upload.js` — `memoryStorage` (line 48)

`multer.memoryStorage()` keeps uploaded files in RAM during the request lifecycle instead of writing to disk, eliminating disk I/O latency for the upload-to-GridFS pipeline.

---

#### 2.4 Direct GridFS Collection Operations (Bypassing Stream Overhead)
**Where:** `src/services/gridfsService.js` — `uploadFile()` (line 48), `downloadFile()` (line 131)

Instead of using the higher-level `GridFSBucketWriteStream`/`GridFSBucketReadStream` (which had a blocking bug in MongoDB driver v6), the service directly inserts chunks into `images.chunks` and metadata into `images.files`. This avoids the stream lifecycle overhead and the auto-index creation hang.

---

#### 2.5 Image Thumbnail Generation
**Where:** `src/services/imageService.js` — thumbnail generation step

A 300×300 thumbnail is generated from the anime output using sharp and stored separately. The library page loads thumbnails instead of full-resolution images, significantly reducing bandwidth and load time.

---

#### 2.6 Request Logging with Duration Tracking
**Where:** `src/server.js` — request logging middleware (line 70)

Every request logs its HTTP method, path, status code, and duration in milliseconds on the `res.finish` event. Health check endpoints (`/api/health`) are excluded from logging to reduce noise.

---

#### 2.7 Graceful Shutdown
**Where:** `src/server.js` — `gracefulShutdown()` (line 141)

On `SIGTERM`/`SIGINT`, the server stops accepting new connections, waits for in-flight requests to finish, then closes the MongoDB connection before exiting. A 30-second hard-exit timeout prevents hanging.

---

#### 2.8 Blob URL for Authenticated Image Display (Frontend)
**Where:** `frontend/src/components/ConversionResult.jsx` — `useEffect` for `animeBlobUrl`

Instead of forcing `<img src>` tags through an authenticated proxy, the frontend fetches the anime image binary via axios (which sends the JWT header), creates a `blob:` URL using `URL.createObjectURL()`, and revokes it on unmount to free memory. This avoids duplicate HTTP calls and keeps images from being cached unauthenticated.

---

### User-Friendliness

#### 3.1 Real-Time Upload Progress Feedback
**Where:** `frontend/src/components/UploadForm.jsx` — `onUploadProgress` axios config

A progress bar shows upload percentage in real time as the file is transmitted to the server.

---

#### 3.2 Toast Notifications
**Where:** `frontend/src/pages/Library.jsx`, `frontend/src/components/UploadForm.jsx`, `frontend/src/components/ImageCard.jsx`

`react-toastify` is used throughout to give users immediate, non-blocking feedback for actions like refresh, delete success/failure, download success/failure, and upload errors.

---

#### 3.3 Loading Skeletons
**Where:** `frontend/src/pages/Library.jsx` — `renderSkeletons()` (line 102)

While the library is loading, 6 skeleton card placeholders are shown instead of a blank page or spinner, giving a sense of the content layout.

---

#### 3.4 Empty State with Call-to-Action
**Where:** `frontend/src/pages/Library.jsx` — `renderEmptyState()` (line 118)

When a user has no images, a friendly message with a "Go to Dashboard" button is shown instead of just blank space.

---

#### 3.5 Image View Modes (Original / Anime / Compare)
**Where:** `frontend/src/components/ImageCard.jsx` — `viewMode` state (line 26)

Each image card offers three view modes:
- **O** — Show original photo
- **A** — Show anime-converted version
- **Compare** — Side-by-side split view (left: original, right: anime)

---

#### 3.6 Full-Size Preview Dialog
**Where:** `frontend/src/components/ImageCard.jsx` — `Dialog` (line 276)

Clicking any image card opens a full-size modal showing both original and anime versions side by side, with download buttons for each.

---

#### 3.7 Delete Confirmation Dialog
**Where:** `frontend/src/components/ImageCard.jsx` — `deleteConfirmOpen` Dialog (line 360)

Deletions require confirmation in a modal ("This action cannot be undone"), preventing accidental removal.

---

#### 3.8 Structured Error Responses
**Where:** `src/middleware/errorHandler.js`

All API errors return a consistent JSON shape:
```json
{
  "success": false,
  "error": "Error Type",
  "message": "Human-readable description",
  "details": [ ... ]
}
```
The frontend can display specific messages to users rather than generic failures.

---

#### 3.9 Pagination Controls
**Where:** `frontend/src/pages/Library.jsx` — `Pagination` component (line 273)

MUI Pagination with first/last buttons, styled with the app's purple/pink gradient, with smooth scroll-to-top on page change.

---

#### 3.10 Client-Side Search and Sort
**Where:** `frontend/src/pages/Library.jsx` — `filteredImages` (line 86)

Users can filter images by filename (case-insensitive substring) and sort by newest/oldest without triggering a new API request.

---

## 2. Available API Endpoints

**Base URL:** `http://localhost:5000/api`
**Auth Header:** `Authorization: Bearer <jwt_token>` (for private routes)

---

### Authentication Routes

#### `GET /api/auth/google`
**Access:** Public
**Rate Limit:** None
Redirects the browser to Google's OAuth consent page. Scopes requested: `profile`, `email`.

---

#### `GET /api/auth/google/callback`
**Access:** Public
Google redirects here after the user grants consent. Creates or updates the user in MongoDB, generates a JWT, then redirects to:
- Success: `{FRONTEND_URL}/auth/success?token=<jwt>`
- Failure: `{FRONTEND_URL}/auth/error?message=<reason>`

---

#### `POST /api/auth/google`
**Access:** Public | **Rate Limit:** `authLimiter` (10 req/15 min)
**Body:**
```json
{
  "googleId": "string",
  "email": "string",
  "displayName": "string",
  "firstName": "string",
  "lastName": "string",
  "profilePicture": "string (URL)"
}
```
Used by the frontend to exchange a Google credential for a JWT. Finds or creates a user document.
**Response:** `{ success, data: { token, user } }`

---

#### `POST /api/auth/register`
**Access:** Public | **Rate Limit:** `authLimiter`
**Body:**
```json
{
  "email": "string (required)",
  "password": "string (required, min 8 chars, must have upper/lower/digit)",
  "displayName": "string (optional, 2–100 chars)"
}
```
Creates a new local-auth user. Password is bcrypt-hashed automatically.
**Response 201:** `{ success, data: { token, user } }`
**Error 409:** User already exists

---

#### `POST /api/auth/login`
**Access:** Public | **Rate Limit:** `authLimiter`
**Body:**
```json
{
  "email": "string (required)",
  "password": "string (required)"
}
```
Verifies credentials against the stored bcrypt hash. Returns a JWT.
**Response 200:** `{ success, data: { token, user } }`
**Error 401:** Invalid credentials | **Error 403:** Account deactivated

---

#### `GET /api/auth/me`
**Access:** Private
Returns the current user's full profile including storage usage and image count.
**Response 200:** `{ success, data: { user: { id, email, displayName, firstName, lastName, profilePicture, role, authProvider, isEmailVerified, imageCount, storageUsed, createdAt, lastLogin } } }`

---

#### `PUT /api/auth/me`
**Access:** Private
**Body:**
```json
{
  "displayName": "string (optional)",
  "firstName": "string (optional)",
  "lastName": "string (optional)"
}
```
Updates the user's profile fields.
**Response 200:** `{ success, message, data: { user } }`

---

#### `POST /api/auth/refresh`
**Access:** Private
Issues a new JWT for an active user (e.g., to extend session without re-login).
**Response 200:** `{ success, data: { token } }`

---

#### `POST /api/auth/logout`
**Access:** Private
Logs the logout event server-side. Token invalidation is client-side (remove from storage).
**Response 200:** `{ success, message }`

---

### Image Routes

#### `POST /api/upload`
**Access:** Private | **Rate Limit:** `uploadLimiter` (30/hour)
**Content-Type:** `multipart/form-data`
**Fields:**
- `image` — image file (JPEG/PNG, max configured size, 100×100 to 4096×4096 px)
- `title` — string, optional, max 200 chars
- `description` — string, optional, max 1000 chars
- `tags` — array of strings, optional, max 10 items, each max 50 chars
- `style` — `"default"` | `"portrait"` | `"landscape"` | `"artistic"` (optional)

Pipeline:
1. Validate file type and dimensions
2. Upload original to GridFS (AES-256-CBC encrypted)
3. Send to Python AnimeGANv3 service
4. Upload anime result to GridFS (encrypted with its own IV)
5. Generate 300×300 thumbnail (encrypted with its own IV)
6. Save Image document to MongoDB

**Response 201:**
```json
{
  "success": true,
  "message": "Image uploaded and processed successfully",
  "originalUrl": "/api/image/<publicId>?type=original",
  "animeUrl": "/api/image/<publicId>?type=anime",
  "originalFilename": "photo.jpg",
  "data": { "image": { ... } }
}
```

---

#### `GET /api/image/:id`
**Access:** Public (UUID is the access token) | **Rate Limit:** `imageLimiter` (100/min)
**Path Param:** `id` — UUIDv4 public ID
**Query Param:** `type` — `"original"` | `"anime"` | `"thumbnail"` (default: `"anime"`)

Retrieves and decrypts the binary image file from GridFS and streams it with the correct `Content-Type` header.
**Response 200:** Binary image stream
**Error 404:** Image not found

---

#### `GET /api/image/:id/info`
**Access:** Private
Returns JSON metadata for the image (no binary data).
**Response 200:** `{ success, data: { image: { publicId, status, processingTime, originalImage, animeImage, thumbnail, metadata, conversionSettings, isPublic, createdAt, updatedAt } } }`

---

#### `PUT /api/image/:id`
**Access:** Private (owner only)
**Body:**
```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "tags": ["string"] ,
  "isPublic": true
}
```
Updates the image metadata. Owner verified by comparing `image.userId` with `req.user.id`.
**Response 200:** `{ success, message, data: { image } }`

---

#### `DELETE /api/image/:id`
**Access:** Private (owner only)
**Query Param:** `permanent=true` — hard-deletes from GridFS and MongoDB; default is soft delete

Soft delete: sets `isDeleted = true` and `deletedAt`, does not touch GridFS.
Hard delete: removes GridFS files for original, anime, and thumbnail, then removes the Image document.
**Response 200:** `{ success, message }`

---

#### `POST /api/image/:id/retry`
**Access:** Private (owner only) | **Rate Limit:** `uploadLimiter`
Re-runs the Python AnimeGAN conversion for a previously failed image. Reuses the existing original image from GridFS.
**Response 200:** `{ success, message, data: { image } }`

---

### Library Routes

#### `GET /api/library`
**Access:** Private
**Query Params:**
- `page` — integer ≥ 1 (default: 1)
- `limit` — integer 1–50 (default: 12)
- `status` — `"pending"` | `"processing"` | `"completed"` | `"failed"`
- `sortBy` — `"createdAt"` | `"updatedAt"` | `"status"` (default: `"createdAt"`)
- `sortOrder` — `"asc"` | `"desc"` (default: `"desc"`)
- `search` — string (searches metadata title/tags)

Returns paginated image library for the authenticated user.
**Response 200:**
```json
{
  "success": true,
  "data": {
    "images": [
      {
        "id": "<publicId>",
        "originalUrl": "http://host/api/image/<publicId>?type=original",
        "animeUrl": "http://host/api/image/<publicId>?type=anime",
        "thumbnailUrl": "http://host/api/image/<publicId>?type=thumbnail",
        "originalFilename": "photo.jpg",
        "status": "completed",
        "processingTime": 4200,
        "createdAt": "2025-01-01T00:00:00Z",
        "metadata": { "title": "", "tags": [] }
      }
    ],
    "total": 42,
    "pages": 4,
    "pagination": { "page": 1, "limit": 12, "totalPages": 4, "totalImages": 42, "hasNext": true, "hasPrev": false }
  }
}
```

---

#### `GET /api/library/stats`
**Access:** Private
Returns aggregate statistics for the user's library:
**Response 200:** `{ success, data: { stats: { total, completed, processing, pending, failed, storageUsed } } }`

---

#### `GET /api/library/recent`
**Access:** Private
**Query Param:** `limit` — integer 1–20 (default: 10)
Returns the most recently processed images.

---

#### `GET /api/library/search`
**Access:** Private
**Query Params:** `q`, `tags`, `status`, `dateFrom`, `dateTo`, `limit`, `page`
Full-text and filter search across the user's image library.

---

#### `GET /api/library/export`
**Access:** Private
Returns all library metadata as a downloadable JSON file (`Content-Disposition: attachment`). Does not include binary image data.

---

#### `DELETE /api/library/bulk`
**Access:** Private
**Body:**
```json
{
  "imageIds": ["<publicId>", "..."],
  "permanent": false
}
```
Deletes multiple images in a single request. Uses the same soft/hard delete logic as the single-image delete.
**Response 200:** `{ success, message, data: { deleted, failed } }`

---

#### `DELETE /api/library/:id`
**Access:** Private
Deletes a single image identified by its UUID public ID. Delegates to `imageController.deleteImage`.
**Response 200:** `{ success, message }`

---

### Status Route

#### `GET /api/status`
**Access:** Public
Returns server health, uptime, environment, and version.
**Response 200:** `{ success, status: "ok", uptime, environment, version }`

#### `GET /api/health`
**Access:** Public
Lightweight health check (excluded from rate limiting and logging).
**Response 200:** `{ success, status: "ok" }`

---

## 3. MongoDB Schemas

### User Schema

**File:** `src/models/User.js`
**Collection:** `users`

| Field | Type | Required | Constraints | Notes |
|---|---|---|---|---|
| `email` | String | Yes | unique, lowercase, trim, regex email | Indexed |
| `password` | String | No | min 8 chars, `select: false` | Bcrypt-hashed; absent for Google users |
| `googleId` | String | No | unique, sparse | Only for Google OAuth users |
| `displayName` | String | No | trim, max 100 chars | |
| `firstName` | String | No | trim, max 50 chars | |
| `lastName` | String | No | trim, max 50 chars | |
| `profilePicture` | String | No | default `""` | URL from Google |
| `authProvider` | String | No | enum: `local`, `google` | default `"local"` |
| `isEmailVerified` | Boolean | No | default `false` | `true` for Google users |
| `isActive` | Boolean | No | default `true` | `false` = deactivated account |
| `role` | String | No | enum: `user`, `admin` | default `"user"` |
| `lastLogin` | Date | No | | Updated on each login |
| `imageCount` | Number | No | default `0` | Incremented per upload |
| `storageUsed` | Number | No | default `0` | Bytes used in GridFS |
| `createdAt` | Date | Auto | | Mongoose `timestamps: true` |
| `updatedAt` | Date | Auto | | Mongoose `timestamps: true` |

**Indexes:**
- `email` (unique)
- `googleId` (unique, sparse)
- `{ createdAt: -1 }`
- `{ email: 1, authProvider: 1 }`

**Virtuals:**
- `fullName` — returns `firstName + lastName`, or `displayName`, or email prefix

**Pre-save Hook:**
- Bcrypt-hashes `password` with 12 salt rounds if modified

**Instance Methods:**
- `comparePassword(candidate)` — bcrypt compare
- `canUpload(fileSize)` — checks 100MB storage cap
- `updateStorageUsage(bytes)` — increments `storageUsed` and adjusts `imageCount`

**Static Methods:**
- `findByEmail(email)` — case-insensitive email lookup

**toJSON Transform:**
- Removes `password` and `__v` from all serialised output

---

### Image Schema

**File:** `src/models/Image.js`
**Collection:** `images`

#### Top-Level Fields

| Field | Type | Required | Constraints | Notes |
|---|---|---|---|---|
| `userId` | ObjectId (ref: User) | Yes | indexed | Owner reference |
| `publicId` | String | Auto | unique, indexed | UUIDv4 — used in public URLs |
| `status` | String | No | enum: `pending`, `processing`, `completed`, `failed` | default `"pending"`, indexed |
| `processingError` | String | No | | Populated on `failed` status |
| `processingTime` | Number | No | | Milliseconds for conversion |
| `isPublic` | Boolean | No | default `false` | Future: public gallery sharing |
| `isDeleted` | Boolean | No | default `false`, indexed | Soft delete flag |
| `deletedAt` | Date | No | | Set by pre-save hook when `isDeleted → true` |
| `createdAt` | Date | Auto | | Mongoose `timestamps: true` |
| `updatedAt` | Date | Auto | | Mongoose `timestamps: true` |

#### `originalImage` Sub-document

| Field | Type | Required | Notes |
|---|---|---|---|
| `fileId` | ObjectId | No (set after upload) | GridFS `images.files._id` |
| `filename` | String | Yes | Generated filename |
| `contentType` | String | Yes | e.g. `image/jpeg` |
| `size` | Number | Yes | File size in bytes (encrypted) |
| `width` | Number | No | Pixel width |
| `height` | Number | No | Pixel height |
| `checksum` | String | No | MD5 hash of original buffer |

#### `animeImage` Sub-document

| Field | Type | Notes |
|---|---|---|
| `fileId` | ObjectId | GridFS `images.files._id` |
| `filename` | String | Generated filename |
| `contentType` | String | e.g. `image/jpeg` |
| `size` | Number | Encrypted file size in bytes |
| `width` | Number | Pixel width |
| `height` | Number | Pixel height |
| `iv` | String | AES-256-CBC IV (hex) **unique per file** |

#### `thumbnail` Sub-document

| Field | Type | Notes |
|---|---|---|
| `fileId` | ObjectId | GridFS `images.files._id` |
| `filename` | String | |
| `contentType` | String | |
| `size` | Number | |
| `iv` | String | AES-256-CBC IV (hex) **unique per file** |

#### `metadata` Sub-document

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `title` | String | max 200 chars, default `""` | User-provided |
| `description` | String | max 1000 chars, default `""` | User-provided |
| `tags` | [String] | each max 50 chars | Up to 10 tags |
| `originalFilename` | String | | Original upload filename (e.g. `photo.jpg`) |
| `exif` | Mixed | | EXIF data if available |

#### `conversionSettings` Sub-document

| Field | Type | Constraints | Default |
|---|---|---|---|
| `style` | String | enum: `default`, `portrait`, `landscape`, `artistic` | `"default"` |

#### `encryption` Sub-document

| Field | Type | Notes |
|---|---|---|
| `isEncrypted` | Boolean | default `true` |
| `algorithm` | String | default `"aes-256-cbc"` |
| `iv` | String | Original image IV (hex). **Note:** anime and thumbnail IVs are stored in their respective sub-documents |

> **Note:** The `toJSON` transform removes `encryption.iv` from API responses to prevent IV exposure.

**Compound Indexes:**
- `{ userId: 1, createdAt: -1 }` — library pagination
- `{ userId: 1, status: 1 }` — status filtering
- `{ userId: 1, isDeleted: 1, createdAt: -1 }` — active images

**Virtuals:**
- `totalSize` — sum of `originalImage.size + animeImage.size + thumbnail.size`
- `isProcessed` — `status === 'completed' && animeImage.fileId` exists

**Pre-save Hook:**
- Sets `deletedAt = new Date()` when `isDeleted` changes to `true`

**Instance Methods:**
- `softDelete()` — sets `isDeleted = true`
- `markAsProcessing()` — sets `status = "processing"`
- `markAsCompleted(animeImageData, processingTime)` — sets `status = "completed"` and stores anime data
- `markAsFailed(error)` — sets `status = "failed"` and stores error message

**Static Methods:**
- `findByUser(userId, options)` — paginated query excluding deleted
- `findByPublicId(publicId, userId?)` — lookup by UUID

---

### GridFS Collections

Images are stored in MongoDB GridFS using two native collections:

**`images.files`** — File metadata
| Field | Notes |
|---|---|
| `_id` | ObjectId (referenced by Image schema) |
| `length` | Encrypted data length in bytes |
| `chunkSize` | 261120 bytes (255 KB) |
| `uploadDate` | Date of upload |
| `filename` | Generated filename |
| `contentType` | MIME type |
| `metadata.encrypted` | Boolean |
| `metadata.encryptionAlgorithm` | `"aes-256-cbc"` or null |
| `metadata.uploadedAt` | Timestamp |

**`images.chunks`** — Binary data chunks
| Field | Notes |
|---|---|
| `files_id` | ObjectId linking to `images.files._id` |
| `n` | Chunk sequence number (0-indexed) |
| `data` | Binary chunk (max 255 KB) |
