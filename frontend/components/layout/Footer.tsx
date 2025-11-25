import React from 'react';

export function Footer() {
    return (
        <footer className="bg-white border-t py-6 mt-auto">
            <div className="max-w-5xl mx-auto px-6 text-center text-gray-500 text-sm">
                &copy; {new Date().getFullYear()} AutoDevOps AI. All rights reserved.
            </div>
        </footer>
    );
}
