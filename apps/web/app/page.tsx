
"use client";

import { useEffect, useRef, useState } from "react";

const API_URL = "http://localhost:5000";

type User = {
  id: string;
  name?: string | null;
  email: string;
};

type DocumentItem = {
  id: string;
  title: string;
  uploadedAt: string;
  latestVersion: {
    versionNumber: number;
    status: string;
    sizeBytes: number;
    createdAt: string;
  } | null;
};

type Source = {
  source: string;
  documentId: string;
  title: string;
  pageNumber: number | null;
  chunkIndex: number;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

export default function Home() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedToken = localStorage.getItem("docuchat_token");
    const savedUser = localStorage.getItem("docuchat_user");

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("docuchat_token");
        localStorage.removeItem("docuchat_user");
      }
    }
  }, []);

  useEffect(() => {
    if (token && user) {
      loadDocuments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user]);

  async function loadDocuments() {
    try {
      const response = await fetch(`${API_URL}/api/documents`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        logout();
        return;
      }

      const data = await response.json();
      if (response.ok) {
        setDocuments(data.documents ?? data);
      }
    } catch {
      setError("Unable to connect to the backend.");
    }
  }

  async function handleAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";

      const body =
        authMode === "login"
          ? { email, password }
          : { name, email, password };

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed.");
      }

      localStorage.setItem("docuchat_token", data.token);
      localStorage.setItem("docuchat_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setPassword("");
      setMessages([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("docuchat_token");
    localStorage.removeItem("docuchat_user");
    setToken("");
    setUser(null);
    setDocuments([]);
    setMessages([]);
    setError("");
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setError("Please select a PDF file.");
      e.target.value = "";
      return;
    }

    setError("");
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/api/documents/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload failed.");
      }

      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function deleteDocument(id: string) {
    if (!window.confirm("Delete this document and all its indexed content?")) {
      return;
    }

    setError("");

    try {
      const response = await fetch(`${API_URL}/api/documents/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Delete failed.");
      }

      setDocuments((current) => current.filter((doc) => doc.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function sendMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const currentQuestion = question.trim();
    if (!currentQuestion || loading) return;

    setError("");
    setQuestion("");
    setMessages((current) => [
      ...current,
      { role: "user", content: currentQuestion },
    ]);
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: currentQuestion }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate an answer.");
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources ?? [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed.");
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-white">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold">
              D
            </div>
            <h1 className="text-3xl font-bold">DocuChat</h1>
            <p className="mt-2 text-sm text-slate-400">
              Chat with your documents using AI
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError("");
              }}
              className={`rounded-md py-2 text-sm font-medium ${
                authMode === "login" ? "bg-blue-600" : "text-slate-400"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError("");
              }}
              className={`rounded-md py-2 text-sm font-medium ${
                authMode === "register" ? "bg-blue-600" : "text-slate-400"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === "register" && (
              <div>
                <label className="mb-1 block text-sm text-slate-300">
                  Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Your name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm text-slate-300">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm text-slate-300">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-950 p-3 text-sm text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 font-semibold hover:bg-blue-500 disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Your documents are private to your account.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-bold">
              D
            </div>
            <div>
              <h1 className="text-xl font-bold">DocuChat</h1>
              <p className="text-xs text-slate-400">Your AI document assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-300 sm:block">
              {user.name || user.email}
            </span>
            <button
              onClick={logout}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-4 md:grid-cols-[320px_1fr] md:p-6">
        <aside className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">My documents</h2>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
              {documents.length}
            </span>
          </div>

          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleUpload}
            className="hidden"
          />

          <button
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            className="mb-5 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"
          >
            {uploading ? "Uploading and processing..." : "+ Upload PDF"}
          </button>

          <p className="mb-4 text-xs text-slate-500">
            PDF files only · Maximum 10 MB
          </p>

          <div className="space-y-3">
            {documents.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">
                No documents yet. Upload a PDF to get started.
              </p>
            ) : (
              documents.map((doc) => {
                const latest = doc.latestVersion;
                return (
                  <div
                    key={doc.id}
                    className="rounded-lg border border-slate-800 bg-slate-950 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">
                          {doc.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Version {latest?.versionNumber ?? "—"}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteDocument(doc.id)}
                        title="Delete document"
                        className="shrink-0 rounded px-2 py-1 text-xs text-red-400 hover:bg-red-950"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      Status:{" "}
                      <span
                        className={
                          latest?.status === "ACTIVE"
                            ? "text-green-400"
                            : latest?.status === "FAILED"
                              ? "text-red-400"
                              : "text-amber-400"
                        }
                      >
                        {latest?.status ?? "Unknown"}
                      </span>
                    </p>
                  </div>
                );
              })
            )}
          </div>

          <button
            onClick={loadDocuments}
            className="mt-4 w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-400 hover:bg-slate-800"
          >
            Refresh documents
          </button>
        </aside>

        <section className="flex min-h-[650px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="border-b border-slate-800 p-5">
            <h2 className="text-lg font-semibold">Chat with your documents</h2>
            <p className="mt-1 text-sm text-slate-400">
              Ask questions and get answers grounded in your uploaded PDFs.
            </p>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {messages.length === 0 && (
              <div className="flex min-h-[400px] flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-950 text-3xl">
                  ✦
                </div>
                <h3 className="text-xl font-semibold">
                  What would you like to know?
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-400">
                  Upload a document, then ask a question about its contents.
                  Answers include source references when available.
                </p>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl p-4 ${
                    message.role === "user"
                      ? "bg-blue-600"
                      : "border border-slate-700 bg-slate-950"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm leading-7">
                    {message.content}
                  </p>

                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-4 border-t border-slate-700 pt-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Sources
                      </p>
                      <div className="space-y-2">
                        {message.sources.map((source, sourceIndex) => (
                          <div
                            key={`${source.documentId}-${source.chunkIndex}-${sourceIndex}`}
                            className="rounded-lg bg-slate-900 p-3 text-xs"
                          >
                            <p className="font-medium text-blue-300">
                              {source.source}: {source.title}
                            </p>
                            <p className="mt-1 text-slate-400">
                              Page {source.pageNumber ?? "Unknown"} · Chunk{" "}
                              {source.chunkIndex}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="text-sm text-slate-400">
                DocuChat is thinking...
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-3 rounded-lg bg-red-950 p-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form
            onSubmit={sendMessage}
            className="flex gap-3 border-t border-slate-800 p-4"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask something about your documents..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
