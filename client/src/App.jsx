import { useCallback, useEffect, useState } from 'react';
import { ChatPage } from './pages/ChatPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import {
  clearUserSession,
  loadTheme,
  loadUserSession,
  saveTheme,
  saveUserSession,
} from './services/storage';

function normalizeRoute(pathname) {
  if (pathname === '/login') return '/login';
  if (pathname === '/signup') return '/signup';
  return '/';
}

export default function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.pathname));
  const [userSession, setUserSession] = useState(() => loadUserSession());
  const [theme, setTheme] = useState(() => loadTheme());

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    function handlePopState() {
      setRoute(normalizeRoute(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to) => {
    const nextRoute = normalizeRoute(to);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
  }, []);

  const handleAuthSuccess = useCallback((user) => {
    saveUserSession(user);
    setUserSession(user);
  }, []);

  const handleSignOut = useCallback(() => {
    clearUserSession();
    setUserSession(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  if (route === '/login') {
    return <LoginPage onNavigate={navigate} onAuthSuccess={handleAuthSuccess} />;
  }

  if (route === '/signup') {
    return <SignupPage onNavigate={navigate} onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <ChatPage
      userSession={userSession}
      onNavigate={navigate}
      onSignOut={handleSignOut}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}
