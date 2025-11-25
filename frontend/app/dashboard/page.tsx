'use client';

import React, { useState, useEffect } from 'react';
import { Github } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { RepositoryCard, Repository } from '@/components/dashboard/RepositoryCard';

type User = {
    id: number;
    email: string;
    connected_to_github: boolean;
};

export default function Dashboard() {
    const [user, setUser] = useState<User | null>(null);
    const [repos, setRepos] = useState<Repository[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const userRes = await apiFetch('/api/v1/me');
                if (userRes.ok) {
                    const userData = await userRes.json();
                    setUser(userData);

                    if (userData.connected_to_github) {
                        const reposRes = await apiFetch('/api/v1/repositories');
                        if (reposRes.ok) {
                            const reposData = await reposRes.json();
                            setRepos(reposData);
                        }
                    }
                }
            } catch (error) {
                console.error('Failed to fetch data', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const handleLogout = async () => {
        window.location.href = '/login';
    };

    const connectGithub = () => {
        window.location.href = '/api/v1/auth/github/login';
    };

    const startAnalysis = async (repo: Repository) => {
        try {
            const res = await apiFetch('/api/v1/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ repo_id: repo.id }),
            });

            if (res.ok) {
                alert(`Analysis started for ${repo.name}`);
            } else {
                alert('Failed to start analysis');
            }
        } catch (error) {
            console.error('Error starting analysis:', error);
            alert('An error occurred while starting the analysis');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    console.log(repos);

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <Header user={user} onLogout={handleLogout} />

            <main className="flex-1 max-w-5xl w-full mx-auto p-6">
                {!user?.connected_to_github ? (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Github size={32} className="text-gray-700" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Verbinde dein GitHub Konto</h2>
                        <p className="text-gray-500 mb-8 max-w-md mx-auto">
                            Um deine Projekte zu analysieren, benötigen wir Lesezugriff auf deine Repositories. Wir speichern keinen Code.
                        </p>
                        <Button onClick={connectGithub} className="mx-auto bg-[#24292F] hover:bg-[#24292F]/90 text-white">
                            <Github size={20} className="mr-2" />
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

                        {repos.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                                <p className="text-gray-500">Keine Repositories gefunden.</p>
                            </div>
                        ) : (
                            <div className="grid gap-4">
                                {repos.map((repo) => (
                                    <RepositoryCard key={repo.id} repo={repo} onAnalyze={startAnalysis} />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>
            <Footer />
        </div>
    );
}
