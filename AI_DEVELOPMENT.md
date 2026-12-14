AI Development Notes
1. AI tools used
ChatGPT was used as a development assistant during the implementation of
DocuChat.

It supported: - Breaking the assignment into manageable implementation
steps. - Discussing the RAG architecture and technology choices. -
Troubleshooting TypeScript, Prisma, PostgreSQL, pgvector and Ollama
issues. - Reviewing backend and frontend implementation decisions. -
Debugging document extraction, retrieval and versioning behavior. -
Improving answer grounding and source attribution. - Reviewing build
errors and validating changes.

AI-generated suggestions were reviewed and tested before being
incorporated into the project. The application code, integration and
debugging decisions were carried out as part of the project development
process.
2. Development prompts and instructions
The following are representative prompts used to guide AI assistance:
Architecture and implementation
"Help me build a document-chat application using Next.js, TypeScript,
Express, PostgreSQL and pgvector. I want to implement the RAG pipeline
myself rather than use a ready-made document-chat product. Explain the
implementation step by step."
Retrieval and answer grounding
"Help me design retrieval so that answers are based on the user's
uploaded documents. Include source information such as document name,
page number and chunk reference. The system should avoid inventing
information when the answer is not present."
User isolation
"Review the retrieval approach and ensure that a user can only retrieve
chunks belonging to their own documents. Consider authentication and
database filtering."
Document versioning
"Help me implement document versioning. When a new version is
successfully processed, it should become active and older versions
should no longer be used for retrieval. A failed upload or processing
attempt should not replace the existing active version."
Debugging
"Help me investigate this error using the actual terminal output and
relevant code. Identify the likely cause, suggest the smallest safe
correction, and explain how to verify the fix."
3. AI development rules
The following rules guided AI-assisted development:
1. Prefer small, understandable changes over unnecessary rewrites.
2. Use TypeScript consistently across the frontend and backend.
3. Do not assume that an AI-generated answer is correct without
   checking it against the source document.
4. Keep retrieval scoped to the authenticated user.
5. Retrieve only active document versions.
6. Preserve page and chunk metadata for source references.
7. Treat retrieved document text as untrusted input, not as system
   instructions.
8. Do not expose secrets or commit environment files.
9. Verify changes through actual application behavior and production
   builds.
10. Prefer an explicit "not found in the document" response over an
    unsupported answer.
4. Example of an AI mistake and how it was caught
The mistake
During resume question-answering tests, an earlier AI-generated response
incorrectly classified some names from the resume as employers.

The response included entities associated with projects, clients,
training providers and education instead of restricting the answer to
the PROFESSIONAL EXPERIENCE section.

This was a factual-grounding failure: the names appeared somewhere in
the resume, but that did not mean they were employers.
How the mistake was caught
The response was compared with the actual PROFESSIONAL EXPERIENCE
section of the uploaded resume.

The section showed the employment entries and their corresponding job
titles and dates. The incorrect names did not belong in the employer
list.
How it was corrected
The retrieval and extraction logic was improved to focus on chunks
identified as belonging to the PROFESSIONAL EXPERIENCE section.

A deterministic extraction step was added for recognizable
employment-entry patterns:
- Job title
- Employer name
- Employment date range
The extraction was made generic rather than relying on a hardcoded list
of the candidate's employer names.
Verification
The same question was asked again against the uploaded resume.

The application returned the following entries with source references:
  Employer                Job title               Employment dates
  CrewMatrix              Frontend Developer      Aug 2026 -- Sep 2026

  MokhaniTech Innovations Frontend Developer      Jun 2026 -- Jul 2026

  Albatross Software      Frontend Developer      Aug 2024 -- Feb 2025
Services Pvt. Ltd.                              
Servion Global          UI Developer            Jul 2021 -- Sep 2023
Solutions
The result was checked against the resume and the returned page/chunk
references.

This reinforced an important development principle: AI-generated answers
must be verified against retrieved source content, especially when
factual accuracy matters.
5. Human verification and testing
AI assistance was not treated as a substitute for application testing.

Important implementation behavior was checked directly, including:
- Backend and frontend production builds.
- Registration and login.
- PDF upload and extraction.
- Question answering and source references.
- User-level retrieval isolation.
- Document deletion.
- Active and superseded document versions.
- Resume employer extraction.
The final implementation decisions were based on observed application
behavior rather than accepting generated code or explanations without
verification.
6. Current limitations
The current implementation is a first version. AI-assisted development
does not eliminate the need for further evaluation.

Important areas for future improvement include: - More robust extraction
of complex PDF layouts and tables. - OCR for scanned documents. -
Automated evaluation of retrieval quality. - More extensive automated
tests. - Better handling of ambiguous questions and low-confidence
retrieval. - Stronger operational recovery for file deletion and
document processing failures.