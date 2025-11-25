import React, { useState, useEffect } from 'react';
import {
    Github,
    Terminal,
    Box,
    Anchor,
    ArrowRight,
    Loader2,
    CheckCircle2,
    Code2,
    LogOut,
    Cpu
} from 'lucide-react';

// --- Mock Data & Types ---

type User = {
    id: string;
    name: string;
    avatar: string;
    connectedToGithub: boolean;
};

type Repository = {
    id: number;
    name: string;
    description: string;
    language: string;
    stars: number;
};

type AnalysisResult = {
    dockerfile: string;
    helmValues: string;
};

// Mock Repositories
const MOCK_REPOS: Repository[] = [
    { id: 1, name: "nextjs-commerce", description: "E-commerce starter for Next.js", language: "TypeScript", stars: 1204 },
    { id: 2, name: "go-microservice-auth", description: "Authentication service in Go", language: "Go", stars: 89 },
    { id: 3, name: "python-flask-api", description: "Simple REST API with Flask", language: "Python", stars: 230 },
    { id: 4, name: "rust-actix-web", description: "High performance web server", language: "Rust", stars: 56 },
];

// Mock Generated Content
const MOCK_RESULT: AnalysisResult = {
    dockerfile: `# Build Stage
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production Stage
FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]`,
    helmValues: `replicaCount: 2

image:
  repository: my-registry/nextjs-commerce
  pullPolicy: IfNotPresent
  tag: "latest"

service:
  type: ClusterIP
  port: 80

ingress:
  enabled: true
  className: "nginx"
  hosts:
    - host: chart-example.local
      paths:
        - path: /
          pathType: ImplementationSpecific
  
resources:
  limits:
    cpu: 100m
    memory: 128Mi
  requests:
    cpu: 100m
    memory: 128Mi`
};

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', disabled = false, className = '' }: any) => {
    const baseStyle = "px-4 py-2 rounded-md font-medium transition-all flex items-center justify-center gap-2";
    const variants = {
        primary: "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50",
        secondary: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 disabled:opacity-50",
        outline: "border border-indigo-600 text-indigo-600 hover:bg-indigo-50"
    };

    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`${baseStyle} ${variants[variant as keyof typeof variants]} ${className}`}
        >
            {children}
        </button>
    );
};

const CodeBlock = ({ title, code, language }: { title: string, code: string, language: string }) => (
    <div className="bg-gray-900 rounded-lg overflow-hidden border border-gray-700 shadow-lg my-4">
        <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
            <span className="text-gray-300 text-sm font-mono flex items-center gap-2">
                {language === 'dockerfile' ? <Box size={14} /> : <Anchor size={14} />}
                {title}
            </span>
            <span className="text-xs text-gray-500 uppercase">{language}</span>
        </div>
        <div className="p-4 overflow-x-auto">
            <pre className="text-sm font-mono text-gray-300 leading-relaxed">
                <code>{code}</code>
            </pre>
        </div>
    </div>
);

// --- Main App ---

export default function App() {
    // State Management (Simulating Router & Backend)
    const [view, setView] = useState<'login' | 'dashboard' | 'analysis'>('login');
    const [user, setUser] = useState<User | null>(null);
    const [repos, setRepos] = useState<Repository[]>([]);
    const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [result, setResult] = useState<AnalysisResult | null>(null);

    // 1. Login Simulation
    const handleLogin = () => {
        // Simulate API call
        setTimeout(() => {
            setUser({
                id: 'u1',
                name: 'DevUser',
                avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
                connectedToGithub: false
            });
            setView('dashboard');
        }, 800);
    };

    // 2. Connect GitHub Simulation
    const connectGithub = () => {
        const win = window.open('', '_blank', 'width=500,height=600');
        if (win) win.document.write('<h1>Simulating GitHub OAuth...</h1><p>Closing in 1 second...</p>');

        setTimeout(() => {
            if (win) win.close();
            setUser(prev => prev ? ({ ...prev, connectedToGithub: true }) : null);
            setRepos(MOCK_REPOS); // Fetch repos after connect
        }, 1500);
    };

    // 3. Analyze Repo Simulation
    const startAnalysis = (repo: Repository) => {
        setSelectedRepo(repo);
        setView('analysis');
        setIsAnalyzing(true);
        setResult(null);

        // Simulate AI processing time steps
        setTimeout(() => setIsAnalyzing(false), 3000);
        setTimeout(() => setResult(MOCK_RESULT), 3000);
    };

    // --- Views ---

    if (view === 'login') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4 text-white">
                <div className="max-w-md w-full bg-slate-800/50 backdrop-blur-lg border border-slate-700 p-8 rounded-2xl shadow-2xl">
                    <div className="flex justify-center mb-6">
                        <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
                            <Cpu size={32} className="text-white" />
                        </div>
                    </div>
                    <h1 className="text-3xl font-bold text-center mb-2">AutoDevOps AI</h1>
                    <p className="text-slate-400 text-center mb-8">Transformiere deinen Code in Sekunden zu Kubernetes-ready Deployments.</p>

                    <div className="space-y-4">
                        <button onClick={handleLogin} className="w-full bg-white text-slate-900 font-bold py-3 px-4 rounded-xl hover:bg-gray-100 transition-colors flex items-center justify-center gap-3">
                            Anmelden
                        </button>
                        <div className="text-center text-sm text-slate-500">
                            Kein Account notwendig für diese Demo
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (view === 'analysis') {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col">
                <header className="bg-white border-b px-6 py-4 flex items-center justify-between sticky top-0 z-10">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                            <Cpu size={18} className="text-white" />
                        </div>
                        <h1 className="font-bold text-gray-800">AutoDevOps AI</h1>
                    </div>
                    <Button variant="secondary" onClick={() => setView('dashboard')}>Zurück zum Dashboard</Button>
                </header>

                <main className="flex-1 max-w-5xl w-full mx-auto p-6">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">

                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            Analysiere <span className="text-indigo-600">{selectedRepo?.name}</span>
                        </h2>

                        {isAnalyzing ? (
                            <div className="flex flex-col items-center justify-center py-20 space-y-6">
                                <div className="relative">
                                    <div className="w-20 h-20 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                                    <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center">
                                        <Code2 className="text-indigo-600" size={24} />
                                    </div>
                                </div>
                                <div className="text-center space-y-2">
                                    <h3 className="text-lg font-medium text-gray-900">AI Agent liest Repository Struktur...</h3>
                                    <p className="text-gray-500">Scanne package.json, erkenne Dependencies, bestimme Ports.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                                <div className="flex items-center gap-2 text-green-600 mb-6 bg-green-50 p-3 rounded-lg border border-green-100">
                                    <CheckCircle2 size={20} />
                                    <span className="font-medium">Analyse abgeschlossen. Assets generiert.</span>
                                </div>

                                <div className="grid md:grid-cols-2 gap-6">
                                    <div>
                                        <CodeBlock
                                            title="Dockerfile"
                                            language="dockerfile"
                                            code={result?.dockerfile || ''}
                                        />
                                    </div>
                                    <div>
                                        <CodeBlock
                                            title="helm/values.yaml"
                                            language="yaml"
                                            code={result?.helmValues || ''}
                                        />
                                    </div>
                                </div>

                                <div className="mt-8 flex justify-end gap-4">
                                    <Button variant="secondary" onClick={() => alert("Download not implemented in demo")}>
                                        Download Files
                                    </Button>
                                    <Button onClick={() => alert("PR creation not implemented in demo")}>
                                        Pull Request erstellen
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        )
    }

    // Dashboard View
    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            {/* Header */}
            <header className="bg-white border-b px-6 py-4 flex items-center justify-between sticky top-0 z-10">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                        <Cpu size={18} className="text-white" />
                    </div>
                    <h1 className="font-bold text-gray-800">AutoDevOps AI</h1>
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3 px-3 py-1.5 bg-gray-100 rounded-full">
                        <img src={user?.avatar} alt="User" className="w-6 h-6 rounded-full" />
                        <span className="text-sm font-medium text-gray-700">{user?.name}</span>
                    </div>
                    <button onClick={() => setView('login')} className="text-gray-500 hover:text-gray-700">
                        <LogOut size={20} />
                    </button>
                </div>
            </header>

            <main className="flex-1 max-w-5xl w-full mx-auto p-6">

                {!user?.connectedToGithub ? (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Github size={32} className="text-gray-700" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Verbinde dein GitHub Konto</h2>
                        <p className="text-gray-500 mb-8 max-w-md mx-auto">
                            Um deine Projekte zu analysieren, benötigen wir Lesezugriff auf deine Repositories. Wir speichern keinen Code.
                        </p>
                        <Button onClick={connectGithub} className="mx-auto bg-[#24292F] hover:bg-[#24292F]/90 text-white">
                            <Github size={20} />
                            Mit GitHub verbinden
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-800">Deine Repositories</h2>
                            <div className="text-sm text-gray-500">
                                {repos.length} Projekte gefunden
                            </div>
                        </div>

                        <div className="grid gap-4">
                            {repos.map((repo) => (
                                <div
                                    key={repo.id}
                                    className="bg-white p-6 rounded-xl border border-gray-200 hover:border-indigo-500 hover:shadow-md transition-all group"
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="font-bold text-lg text-gray-900 group-hover:text-indigo-600 flex items-center gap-2">
                                                {repo.name}
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-normal border">
                                                    {repo.language}
                                                </span>
                                            </h3>
                                            <p className="text-gray-500 mt-1">{repo.description}</p>
                                        </div>
                                        <Button variant="outline" onClick={() => startAnalysis(repo)}>
                                            Analysieren <ArrowRight size={16} />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

            </main>
        </div>
    );
}