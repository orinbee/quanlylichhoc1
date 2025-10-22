import React from 'react';
import { auth, provider, signInWithPopup } from '../firebase';
import { GoogleIcon } from './icons';

const Login: React.FC = () => {
    const handleLogin = async () => {
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            console.error("Error during sign in:", error);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900">
            <div className="p-8 bg-white dark:bg-gray-800 rounded-lg shadow-xl text-center">
                <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-2">Quản lý Lịch học</h1>
                <p className="text-gray-600 dark:text-gray-400 mb-6">Đăng nhập để quản lý thời gian biểu của bạn</p>
                <button
                    onClick={handleLogin}
                    className="inline-flex items-center justify-center gap-3 px-6 py-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    <GoogleIcon className="w-6 h-6" />
                    Đăng nhập với Google
                </button>
            </div>
        </div>
    );
};

export default Login;
