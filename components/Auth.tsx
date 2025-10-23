import React, { useState, useEffect, useRef } from 'react';
// FIX: The `User` type is now a separate type export in Firebase v9+.
import type { User } from 'firebase/auth';
import { signOut, auth } from '../firebase';

interface AuthProps {
    user: User;
}

const Auth: React.FC<AuthProps> = ({ user }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const handleLogout = async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Error signing out: ", error);
        }
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button onClick={() => setIsOpen(!isOpen)} className="rounded-full overflow-hidden w-10 h-10 border-2 border-transparent hover:border-blue-500 dark:hover:border-blue-400 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                <img src={user.photoURL || undefined} alt={user.displayName || 'User Avatar'} className="w-full h-full object-cover" />
            </button>
            {isOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-md shadow-lg py-1 ring-1 ring-black ring-opacity-5 z-50">
                    <div className="px-4 py-3 border-b dark:border-gray-700">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate" title={user.displayName || 'User'}>{user.displayName}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate" title={user.email || ''}>{user.email}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                        Đăng xuất
                    </button>
                </div>
            )}
        </div>
    );
};

export default Auth;
