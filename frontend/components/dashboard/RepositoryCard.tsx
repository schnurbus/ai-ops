import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type Repository = {
    id: number;
    name: string;
    description: string;
    language: string;
    stars: number;
};

interface RepositoryCardProps {
    repo: Repository;
    onAnalyze: (repo: Repository) => void;
}

export function RepositoryCard({ repo, onAnalyze }: RepositoryCardProps) {
    return (
        <div
            className="bg-white p-6 rounded-xl border border-gray-200 hover:border-indigo-500 hover:shadow-md transition-all group"
        >
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="font-bold text-lg text-gray-900 group-hover:text-indigo-600 flex items-center gap-2">
                        {repo.name}
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-normal border">
                            {repo.language || 'Unknown'}
                        </span>
                    </h3>
                    <p className="text-gray-500 mt-1">{repo.description}</p>
                </div>
                <Button variant="outline" onClick={() => onAnalyze(repo)}>
                    Analysieren <ArrowRight size={16} className="ml-2" />
                </Button>
            </div>
        </div>
    );
}
