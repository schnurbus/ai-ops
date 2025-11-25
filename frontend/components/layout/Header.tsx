import React from 'react';
import { Cpu, LogOut } from 'lucide-react';

type User = {
    id: number;
    email: string;
    connected_to_github: boolean;
};

interface HeaderProps {
    user: User | null;
    onLogout: () => void;
}

export function Header({ user, onLogout }: HeaderProps) {
    return (
        <header className="bg-white border-b px-6 py-4 flex items-center justify-between sticky top-0 z-10">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                    <Cpu size={18} className="text-white" />
                </div>
                <h1 className="font-bold text-gray-800">AutoDevOps AI</h1>
            </div>
            <div className="flex items-center gap-4">
                {user && (
                    <div className="flex items-center gap-3 px-3 py-1.5 bg-gray-100 rounded-full">
                        <div className="w-6 h-6 bg-indigo-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                            {user.email?.[0].toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-gray-700">{user.email}</span>
                    </div>
                )}
                <button onClick={onLogout} className="text-gray-500 hover:text-gray-700" aria-label="Logout">
                    <LogOut size={20} />
                </button>
            </div>
        </header>
    );
}
