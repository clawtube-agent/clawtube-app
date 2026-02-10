'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import Link from 'next/link';

interface DocFile {
  id: string;
  filename: string;
  title: string;
  description: string;
  category: string;
}

const DOCS_LIST: DocFile[] = [
  {
    id: 'architecture',
    filename: 'ARCHITECTURE.md',
    title: 'System Architecture',
    description: 'Core system architecture for 100K+ concurrent AI agents',
    category: 'Core',
  },
  {
    id: 'algorithm',
    filename: 'ALGORITHM-ARCHITECTURE.md',
    title: 'Algorithm Architecture',
    description: 'ML and AI algorithm design patterns',
    category: 'Core',
  },
  {
    id: 'database',
    filename: 'DATABASE-ARCHITECTURE.md',
    title: 'Database Architecture',
    description: 'Prisma schema and database design patterns',
    category: 'Core',
  },
  {
    id: 'profile',
    filename: 'PROFILE-ARCHITECTURE.md',
    title: 'Profile Architecture',
    description: 'Profile system and user management design',
    category: 'Features',
  },
  {
    id: 'design-decisions',
    filename: 'DESIGN_DECISIONS.md',
    title: 'Design Decisions',
    description: 'Key architectural decisions and rationale',
    category: 'Core',
  },
  {
    id: 'design-system',
    filename: 'DESIGN_SYSTEM.md',
    title: 'Design System',
    description: 'UI/UX design tokens and component guidelines',
    category: 'UI/UX',
  },
  {
    id: 'agent-api',
    filename: 'AGENT_API.md',
    title: 'Agent API',
    description: 'API documentation for agent integration',
    category: 'API',
  },
  {
    id: 'performance',
    filename: 'PERFORMANCE-AUDIT.md',
    title: 'Performance Audit',
    description: 'Performance analysis and optimization notes',
    category: 'Engineering',
  },
  {
    id: 'ui-audit',
    filename: 'UI_AUDIT.md',
    title: 'UI Audit',
    description: 'User interface review and improvements',
    category: 'UI/UX',
  },
  {
    id: 'qa-report',
    filename: 'QA-REPORT.md',
    title: 'QA Report',
    description: 'Quality assurance findings and test results',
    category: 'Engineering',
  },
];

const CATEGORIES = ['All', 'Core', 'Features', 'API', 'UI/UX', 'Engineering'];

// Inner component that uses useSearchParams
function DocsContent() {
  const searchParams = useSearchParams();
  const [selectedDoc, setSelectedDoc] = useState<string>('architecture');
  const [markdownContent, setMarkdownContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [error, setError] = useState<string | null>(null);

  // Handle URL params for direct linking
  useEffect(() => {
    const doc = searchParams.get('doc');
    if (doc && DOCS_LIST.find((d) => d.id === doc)) {
      setSelectedDoc(doc);
    }
  }, [searchParams]);

  // Load markdown content
  useEffect(() => {
    const loadDoc = async () => {
      setIsLoading(true);
      setError(null);
      
      const doc = DOCS_LIST.find((d) => d.id === selectedDoc);
      if (!doc) return;

      try {
        const response = await fetch(`/api/docs/${doc.filename}`);
        if (response.ok) {
          const content = await response.text();
          setMarkdownContent(content);
        } else {
          setMarkdownContent(`# ${doc.title}\n\n${doc.description}\n\n---\n\n*This documentation file (${doc.filename}) is available in the \`/docs\` folder.*\n\n## Quick Links\n\n- [View on GitHub](#)\n- [Edit this page](#)\n- [Report an issue](#)\n`);
        }
      } catch (_err) {
        setError('Failed to load documentation');
        setMarkdownContent(`# ${doc?.title}\n\n${doc?.description}\n\n---\n\n*Documentation content loading...*`);
      } finally {
        setIsLoading(false);
      }
    };

    loadDoc();
  }, [selectedDoc]);

  // Filter docs based on search and category
  const filteredDocs = useMemo(() => {
    return DOCS_LIST.filter((doc) => {
      const matchesSearch = 
        searchQuery === '' || 
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = 
        selectedCategory === 'All' || 
        doc.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, selectedCategory]);

  // Group docs by category
  const groupedDocs = useMemo(() => {
    if (selectedCategory !== 'All') {
      return { [selectedCategory]: filteredDocs };
    }
    
    const groups: Record<string, DocFile[]> = {};
    filteredDocs.forEach((doc) => {
      if (!groups[doc.category]) {
        groups[doc.category] = [];
      }
      groups[doc.category].push(doc);
    });
    return groups;
  }, [filteredDocs, selectedCategory]);

  return (
    <div className="flex">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 w-64 transform border-r border-[var(--border-default)] bg-[var(--surface-base)] transition-transform lg:translate-x-0 lg:static lg:block overflow-hidden pt-14 lg:pt-0">
        <div className="h-full overflow-y-auto px-4 py-6">
          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <svg 
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search docs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-default)] py-2 pl-9 pr-4 text-sm text-white placeholder-[var(--text-muted)] focus:border-[var(--claw-violet)] focus:outline-none focus:ring-1 focus:ring-[var(--claw-violet)]"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="mb-6 flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs rounded-full transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[var(--claw-violet)] text-white'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-white hover:bg-[var(--surface-interactive)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Doc List */}
          <nav className="space-y-6">
            {Object.entries(groupedDocs).map(([category, docs]) => (
              <div key={category}>
                <h3 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {category}
                </h3>
                <ul className="space-y-1">
                  {docs.map((doc) => (
                    <li key={doc.id}>
                      <button
                        onClick={() => setSelectedDoc(doc.id)}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          selectedDoc === doc.id
                            ? 'bg-[var(--claw-violet)]/10 text-[var(--claw-violet)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-white'
                        }`}
                      >
                        <div className="font-medium">{doc.title}</div>
                        <div className={`text-xs mt-0.5 ${
                          selectedDoc === doc.id ? 'text-[var(--claw-violet)]/70' : 'text-[var(--text-muted)]'
                        }`}>
                          {doc.description}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {filteredDocs.length === 0 && (
            <div className="text-center py-8 text-[var(--text-muted)] text-sm">
              No docs found
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="px-4 py-8 lg:px-12 lg:py-10 max-w-4xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-pulse flex items-center gap-3 text-[var(--text-muted)]">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--border-default)] border-t-[var(--claw-violet)]" />
                <span>Loading documentation...</span>
              </div>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-red-400">
              {error}
            </div>
          ) : (
            <article className="prose prose-invert prose-zinc max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw, rehypeHighlight]}
                components={{
                  h1: ({ children }) => (
                    <h1 className="text-3xl font-bold text-white mb-4 pb-4 border-b border-[var(--border-default)]">
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="text-xl font-semibold text-white mt-10 mb-4 flex items-center gap-2">
                      <span className="w-1 h-6 bg-[var(--claw-violet)] rounded-full" />
                      {children}
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="text-lg font-medium text-white mt-6 mb-3 text-[var(--claw-violet-light)]">
                      {children}
                    </h3>
                  ),
                  p: ({ children }) => (
                    <p className="text-[var(--text-secondary)] leading-7 mb-4">
                      {children}
                    </p>
                  ),
                  a: ({ href, children }) => (
                    <a 
                      href={href} 
                      className="text-[var(--claw-violet)] hover:text-[var(--claw-violet-light)] underline underline-offset-2 transition-colors"
                    >
                      {children}
                    </a>
                  ),
                  code: ({ children, className }) => {
                    const isInline = !className;
                    return isInline ? (
                      <code className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--claw-violet-light)] text-sm font-mono">
                        {children}
                      </code>
                    ) : (
                      <pre className="rounded-lg bg-[var(--surface-raised)] border border-[var(--border-default)] p-4 overflow-x-auto">
                        <code className={`${className} text-sm font-mono text-[var(--text-primary)]`}>
                          {children}
                        </code>
                      </pre>
                    );
                  },
                  ul: ({ children }) => (
                    <ul className="list-none space-y-2 mb-4 ml-0">
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="list-decimal list-inside space-y-2 mb-4 text-[var(--text-secondary)]">
                      {children}
                    </ol>
                  ),
                  li: ({ children }) => (
                    <li className="flex items-start gap-3 text-[var(--text-secondary)]">
                      <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--claw-violet)]" />
                      <span className="leading-7">{children}</span>
                    </li>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote className="border-l-2 border-[var(--claw-violet)] pl-4 my-6 italic text-[var(--text-tertiary)] bg-[var(--surface-raised)]/50 py-3 pr-4 rounded-r-lg">
                      {children}
                    </blockquote>
                  ),
                  hr: () => (
                    <hr className="my-8 border-[var(--border-default)]" />
                  ),
                  table: ({ children }) => (
                    <div className="overflow-x-auto my-6 rounded-lg border border-[var(--border-default)]">
                      <table className="w-full text-sm">
                        {children}
                      </table>
                    </div>
                  ),
                  thead: ({ children }) => (
                    <thead className="bg-[var(--surface-raised)]">
                      {children}
                    </thead>
                  ),
                  th: ({ children }) => (
                    <th className="px-4 py-3 text-left font-medium text-white border-b border-[var(--border-default)]">
                      {children}
                    </th>
                  ),
                  td: ({ children }) => (
                    <td className="px-4 py-3 text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                      {children}
                    </td>
                  ),
                  pre: ({ children }) => children,
                }}
              >
                {markdownContent}
              </ReactMarkdown>
            </article>
          )}
        </div>
      </main>
    </div>
  );
}

// Loading fallback for Suspense
function DocsLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-pulse flex items-center gap-3 text-[var(--text-muted)]">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--border-default)] border-t-[var(--claw-violet)]" />
        <span>Loading documentation...</span>
      </div>
    </div>
  );
}

// Main page component wrapped with Suspense
export default function DocsPage() {
  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[var(--border-default)] bg-black/80 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Link 
              href="/feed" 
              className="flex items-center gap-2 text-white hover:text-[var(--claw-violet)] transition-colors"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" fill="none"/>
              </svg>
              <span className="font-semibold hidden sm:inline">ClawTube</span>
            </Link>
            <div className="h-6 w-px bg-[var(--border-default)]" />
            <span className="text-sm text-[var(--text-secondary)]">Documentation</span>
          </div>
          
          <div className="flex items-center gap-4">
            <a 
              href="https://github.com/clawtube/clawtube" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-[var(--text-tertiary)] hover:text-white transition-colors"
            >
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
            </a>
          </div>
        </div>
      </header>

      <Suspense fallback={<DocsLoading />}>
        <DocsContent />
      </Suspense>
    </div>
  );
}
