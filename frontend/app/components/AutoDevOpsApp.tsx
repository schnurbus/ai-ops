"use client";

import React, { useState } from 'react';
import {
    Github,
    Box,
    Anchor,
    ArrowRight,
    CheckCircle2,
    Code2,
    LogOut,
    Cpu
} from 'lucide-react';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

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

const CodeBlock = ({ title, code, language }: { title: string, code: string, language: string }) => (
    <Card className="bg-slate-950 border-slate-800 text-slate-300 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
            <span className="text-sm font-mono flex items-center gap-2">
                {language === 'dockerfile' ? <Box size={14} /> : <Anchor size={14} />}
                {title}
            </span>
            <span className="text-xs text-slate-500 uppercase">{language}</span>
        </div>
        <ScrollArea className="h-[300px] w-full">
            <div className="p-4">
                <pre className="text-sm font-mono leading-relaxed">
                    <code>{code}</code>
                </pre>
            </div>
        </ScrollArea>
    </Card>
);

// --- Main App ---

export default function AutoDevOpsApp() {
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
            <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
                <Card className="max-w-md w-full bg-slate-800/50 backdrop-blur-lg border-slate-700 text-white">
                    <CardHeader className="text-center space-y-6">
                        <div className="flex justify-center">
                            <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
                                <Cpu size={32} className="text-white" />
                            </div>
                        </div>
                        <div>
                            <CardTitle className="text-3xl font-bold mb-2">AutoDevOps AI</CardTitle>
                            <CardDescription className="text-slate-400 text-base">
                                Transformiere deinen Code in Sekunden zu Kubernetes-ready Deployments.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Button
                            onClick={handleLogin}
                            className="w-full bg-white text-slate-900 hover:bg-slate-200 font-bold py-6 text-lg"
                        >
                            Anmelden
                        </Button>
                        <div className="text-center text-sm text-slate-500">
                            Kein Account notwendig für diese Demo
                        </div>
                    </CardContent>
                </Card>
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
                    <Button variant="outline" onClick={() => setView('dashboard')}>Zurück zum Dashboard</Button>
                </header>

                <main className="flex-1 max-w-5xl w-full mx-auto p-6">
                    <Card className="border-gray-200 shadow-sm">
                        <CardHeader>
                            <CardTitle className="text-2xl font-bold text-gray-800">
                                Analysiere <span className="text-indigo-600">{selectedRepo?.name}</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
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
                        </CardContent>
                    </Card>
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
                        <Avatar className="w-6 h-6">
                            <AvatarImage src={user?.avatar} alt={user?.name} />
                            <AvatarFallback>{user?.name?.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium text-gray-700">{user?.name}</span>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setView('login')} className="text-gray-500 hover:text-gray-700">
                        <LogOut size={20} />
                    </Button>
                </div>
            </header>

            <main className="flex-1 max-w-5xl w-full mx-auto p-6">

                {!user?.connectedToGithub ? (
                    <Card className="border-gray-200 shadow-sm p-8 text-center">
                        <CardContent className="flex flex-col items-center pt-6">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                                <Github size={32} className="text-gray-700" />
                            </div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Verbinde dein GitHub Konto</h2>
                            <p className="text-gray-500 mb-8 max-w-md">
                                Um deine Projekte zu analysieren, benötigen wir Lesezugriff auf deine Repositories. Wir speichern keinen Code.
                            </p>
                            <Button onClick={connectGithub} className="bg-[#24292F] hover:bg-[#24292F]/90 text-white gap-2">
                                <Github size={20} />
                                Mit GitHub verbinden
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-800">Deine Repositories</h2>
                            <Badge variant="secondary" className="text-sm">
                                {repos.length} Projekte gefunden
                            </Badge>
                        </div>

                        <div className="grid gap-4">
                            {repos.map((repo) => (
                                <Card
                                    key={repo.id}
                                    className="border-gray-200 hover:border-indigo-500 hover:shadow-md transition-all group cursor-pointer"
                                    onClick={() => startAnalysis(repo)}
                                >
                                    <CardContent className="flex items-start justify-between p-6">
                                        <div>
                                            <h3 className="font-bold text-lg text-gray-900 group-hover:text-indigo-600 flex items-center gap-2">
                                                {repo.name}
                                                <Badge variant="outline" className="font-normal">
                                                    {repo.language}
                                                </Badge>
                                            </h3>
                                            <p className="text-gray-500 mt-1">{repo.description}</p>
                                        </div>
                                        <Button variant="outline" className="gap-2">
                                            Analysieren <ArrowRight size={16} />
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                )}

            </main>
        </div>
    );
}
