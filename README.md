# AI-Powered Knowledge Assistant

A full-stack RAG (Retrieval-Augmented Generation) application that enables users to ask natural-language questions against company documents, with JWT authentication, per-user conversation history, and an Admin Document Management Dashboard.

## Features

- **RAG-Powered Chat Interface**
  - Ask questions and receive grounded answers powered by Google Gemini and ChromaDB vector search.
  - Displays source document citations (filename and chunk index) with every response.
  - Supports Markdown rendering, answer copying, thinking indicators, and error retry.
  - Full conversation history sidebar grouped by **Today**, **Yesterday**, and **Earlier**, with search, new chat, clear chat, and confirmation modal for deleting conversations.
- **Authentication & Authorization**
  - Register and Login flows backed by `bcryptjs` password hashing and JWT authentication.
  - Protected routes for authenticated users and admin-only access for document management.
  - Multi-user isolation: each user only views, continues, and deletes their own conversations.
- **Admin Document Management Dashboard** (`/admin/documents`)
  - Upload **PDF**, **DOCX**, and **TXT** documents (up to 10 MB) with drag-and-drop and client/server validation.
  - Automatically extracts text, splits it into overlapping chunks, generates Gemini embeddings, and stores vectors in ChromaDB.
  - Document statistics (Total, Completed, Processing, Failed), filename search, file-type and status filters, and truncated filename tooltips.
  - Replace existing documents (updating content and ChromaDB embeddings while retaining the MongoDB record) with confirmation dialog.
  - Delete documents (removing both the MongoDB record and associated ChromaDB embeddings) with confirmation dialog.
- **Resume Analysis Endpoint**
  - `POST /api/ai/analyze` returns structured JSON feedback (ATS score, summary, strengths, weaknesses, and suggestions) using Gemini.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, `react-markdown`
- **Backend:** Node.js, Express 5, TypeScript (`tsx`), Mongoose, Multer, JWT, `bcryptjs`
- **AI & Vector Store:** Google Gemini (`@google/genai`), ChromaDB
- **Database:** MongoDB Atlas
- **Document Parsing:** `pdf-parse`, `mammoth`

## Project Structure

```text
ai-powered-knowledge-assistant/
├── backend/
│   ├── src/
│   │   ├── config/db.ts
│   │   ├── middleware/auth.middleware.ts
│   │   ├── model/
│   │   │   ├── conversation.model.ts
│   │   │   ├── document.model.ts
│   │   │   └── user.model.ts
│   │   ├── routes/
│   │   │   ├── ai.routes.ts
│   │   │   ├── auth.routes.ts
│   │   │   └── document.routes.ts
│   │   ├── services/
│   │   │   ├── chunking.service.ts
│   │   │   ├── documentProcessing.service.ts
│   │   │   ├── embedding.service.ts
│   │   │   ├── rag.service.ts
│   │   │   └── vectorStore.service.ts
│   │   └── server.ts
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppLogo.tsx
│   │   │   ├── DocumentModals.tsx
│   │   │   └── Toast.tsx
│   │   ├── context/
│   │   │   ├── auth-context.ts
│   │   │   └── AuthContext.tsx
│   │   ├── pages/
│   │   │   ├── AdminDocumentsPage.tsx
│   │   │   ├── ChatPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   └── RegisterPage.tsx
│   │   ├── services/documentApi.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
└── .gitignore
```

## Prerequisites

- **Node.js** (v18+ recommended)
- **MongoDB** (Atlas or local instance)
- **ChromaDB** running locally at `http://localhost:8000`
- **Google Gemini API Key**

## Environment Variables

Create a `.env` file inside `backend/`:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

*(Optional)* For the frontend, you can configure `VITE_API_URL` if the backend runs on a different URL than `http://localhost:5000`.

## Running Locally

### 1. Start ChromaDB

Ensure ChromaDB is running on `http://localhost:8000` (persisting to `chroma_data/` if configured locally).

### 2. Start the Backend

```bash
cd backend
npm install
npm run dev
```

The API server runs on `http://localhost:5000`.

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The web app runs on `http://localhost:5173`.

### Production Build & Lint (Frontend)

```bash
cd frontend
npm run lint
npm run build
```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Login and receive a JWT token
- `GET /api/auth/admin-test` — Verify admin role access (JWT + Admin required)

### AI & Conversations (`/api/ai`)
- `POST /api/ai/ask` — Ask a question using RAG (JWT required)
- `GET /api/ai/conversations` — List logged-in user's conversations (JWT required)
- `GET /api/ai/conversations/:id` — Fetch a specific conversation (JWT required)
- `DELETE /api/ai/conversations/:id` — Delete a specific conversation (JWT required)
- `POST /api/ai/analyze` — Analyze resume text and return structured JSON feedback

### Document Management (`/api/documents`, Admin Only)
- `GET /api/documents` — Fetch all uploaded documents
- `POST /api/documents/upload` — Upload and process a new document (`FormData` field: `document`)
- `PUT /api/documents/:id` — Replace an existing document (`FormData` field: `document`)
- `DELETE /api/documents/:id` — Delete a document and its ChromaDB embeddings

## Security Note

This learning project stores JWTs in `localStorage` for simplicity. For production deployments, prefer `HttpOnly`, `Secure`, `SameSite` cookies for session management.
