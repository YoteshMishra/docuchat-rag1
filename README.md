# DocuChat — Chat With Your Documents

DocuChat is a document question-answering application that allows users to register, upload PDF documents, and ask questions grounded in their uploaded content.

The application uses a Retrieval-Augmented Generation (RAG) pipeline. It extracts text from PDFs, splits the text into chunks, generates embeddings, retrieves relevant content, and uses a local language model to generate answers with source references.

## Features

- User registration and login with password hashing and JWT authentication.
- PDF uploads with a 10 MB file-size limit.
- PDF text extraction with page-level information.
- Text chunking with overlapping content.
- Local embedding generation using Hugging Face Transformers.
- Vector similarity search using PostgreSQL and pgvector.
- Answer generation using a locally running Ollama model.
- Source references identifying the document, page and chunk.
- Document versioning, with only the active version used for retrieval.
- User-scoped document retrieval and deletion.
- Document deletion removes associated database records and attempts to remove the stored PDF.

## Technology stack

| Area | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL |
| Vector search | pgvector |
| ORM | Prisma |
| PDF extraction | PDF.js (`pdfjs-dist`) |
| Embeddings | Hugging Face Transformers — `all-MiniLM-L6-v2` |
| Language model | Ollama — `llama3.2:1b` |
| Authentication | JWT and bcrypt |

## Project structure

```text
docuchat/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── middleware/
│   │   │   ├── routes/
│   │   │   └── services/
│   │   ├── uploads/
│   │   └── package.json
│   │
│   └── web/
│       ├── app/
│       ├── public/
│       └── package.json
│
└── README.md
```

## Prerequisites

Install the following before running the application:

- Node.js 20 or later and npm.
- PostgreSQL with the pgvector extension installed.
- Ollama.
- The Ollama model `llama3.2:1b`.

The embedding model is downloaded and loaded locally by the Transformers library when required.

## Configuration

### 1. Backend environment variables

Create `apps/api/.env` using the following structure:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=your_postgres_user
DB_PASSWORD=your_postgres_password
DB_NAME=docuchat

JWT_SECRET=replace_with_a_long_random_secret
```

Use your own PostgreSQL credentials and a strong random JWT secret.

Do not commit `.env` files or credentials to source control.

### 2. Database

Create a PostgreSQL database named `docuchat`.

Ensure pgvector is installed and available to the database. Apply the project's Prisma migrations from the API directory:

```powershell
cd apps/api
npx prisma migrate deploy
```

If the migration has not yet been applied in a development database, use the migration workflow appropriate for that environment.

## Running the application

### Prerequisites
- PostgreSQL with pgvector extension configured.
- Ollama installed with the `llama3.2:1b` model available.
- Backend and frontend environment variables configured.
- Dependencies installed in both applications and the project root.

### Start all services

Make sure PostgreSQL and Ollama are running.

From the project root, execute:

```bash
npm run dev


### Start services individually

### 1. Install dependencies

Open a terminal in the project root and install the frontend and backend dependencies:

```powershell
cd apps/api
npm install
```

Open another terminal:

```powershell
cd apps/web
npm install
```

### 2. Start PostgreSQL and Ollama

Make sure PostgreSQL is running.

Start Ollama and ensure the model is available:

```powershell
ollama pull llama3.2:1b
```

Ollama should be accessible locally at its default service address.

### 3. Start the backend

In a terminal:

```powershell
cd apps/api
npm run dev
```

The API runs on port `5000`.

### 4. Start the frontend

In another terminal:

```powershell
cd apps/web
npm run dev
```

Open:

http://localhost:3000

Register an account, upload a PDF, and ask questions about its contents.

## How the RAG pipeline works

1. **Upload:** The authenticated user uploads a PDF. The backend validates the file type and size and stores it locally.
2. **Extraction:** PDF.js extracts text while retaining page information.
3. **Chunking:** Extracted text is divided into overlapping chunks. Section information is retained where recognized.
4. **Embedding:** The local `all-MiniLM-L6-v2` model converts chunks into 384-dimensional vectors.
5. **Storage:** Document metadata, versions and chunks are stored in PostgreSQL. Embeddings are stored using pgvector.
6. **Retrieval:** The question is embedded and compared against stored vectors. Retrieval is restricted to the authenticated user and active document versions.
7. **Generation:** Relevant chunks are provided to the local Ollama model with instructions to answer using the supplied document context.
8. **Sources:** The response includes references to the source document, page and chunk.

## Important engineering decisions

### Local AI processing

The embedding model and language model run locally. This avoids sending document content to an external hosted LLM API during the implemented RAG workflow.

### User isolation

Retrieval queries are scoped to the authenticated user's ID. A user's document chunks should not be available to another user's searches.

### Version management

Uploading a newer version of a document creates a new version. After successful processing, the new version becomes active and the previous active version is marked superseded. Retrieval searches only active versions.

A failed new version should not replace the previous active version.

### Source-grounded answers

The model is instructed to use retrieved document content and avoid unsupported claims. Responses include source references so users can inspect where information came from.

### Document deletion

Deleting a document removes its associated database records through the configured relational cascade and attempts to remove its stored PDF file.

## Scope and trade-offs

This is a focused first version intended to demonstrate the core document-chat workflow.

The implementation prioritizes:

- A working end-to-end RAG pipeline.
- Local model execution.
- Basic account authentication.
- User-level document isolation.
- Document version handling.
- Source references.
- A straightforward PDF upload and chat interface.

The first version does not attempt to provide:

- OCR for scanned PDFs.
- Advanced table and layout reconstruction.
- Support for Word, Excel or other document formats.
- Cloud object storage.
- Distributed background processing.
- Production-grade rate limiting and monitoring.
- Advanced semantic reranking or hybrid search.
- A comprehensive automated test suite.

These features can be added as the application evolves.

## Known risks and limitations

- PDF text extraction quality depends on the structure and quality of the source PDF. Scanned documents require OCR.
- Complex tables and multi-column layouts may not retain their original structure after extraction.
- A small local language model may produce less reliable answers for complex questions.
- Retrieval quality depends on chunking, embeddings and the relevance of retrieved content.
- The initial implementation uses a fixed retrieval count rather than a fully calibrated relevance threshold.
- Concurrent uploads of the same document may require additional transaction or locking safeguards.
- File cleanup should be strengthened with retries or a reconciliation process if file deletion fails after database deletion.
- Production deployment would require additional security, monitoring, storage and operational controls.

## Verification performed

During development, the following checks were performed:

- Backend TypeScript production build.
- Frontend Next.js production build.
- User registration and login.
- PDF upload and text extraction.
- Document question answering with source references.
- User-level retrieval isolation.
- Document deletion verification.
- Document versioning and active-version retrieval verification.
- Employer extraction from a resume, including job titles, employment dates and source references.

## Future improvements

- OCR and improved extraction for scanned PDFs.
- Better handling of tables and document layouts.
- Retrieval evaluation and relevance thresholds.
- Hybrid search and reranking.
- Background document-processing jobs.
- Automated integration and security tests.
- More robust file-deletion recovery.
- Production deployment with secure object storage and monitoring.

## License

This project was created as a take-home assignment. Add a license if and when redistribution terms are defined.