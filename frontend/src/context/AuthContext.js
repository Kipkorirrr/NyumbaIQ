import React, { createContext, useState, useContext, useEffect, useCallback } from "react";

// Create the context
const AuthContext = createContext();
const AUTH_USER_KEY = "nyumbaiq-auth-user";
const AUTH_TOKEN_KEY = "nyumbaiq-auth-token";
const LAST_ACTIVITY_KEY = "nyumbaiq-last-activity";
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart", "scroll", "mousemove"];

const normalizeUserId = userData => {
  if (!userData) return null;
  const id = userData._id || userData.id;
  return id ? { ...userData, _id: id, id } : userData;
};

// Provider component
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem(AUTH_USER_KEY);
    return storedUser ? normalizeUserId(JSON.parse(storedUser)) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY) || "");

  // Save user/token to localStorage on changes
  useEffect(() => {
    if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(AUTH_USER_KEY);
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  }, [user, token]);

  // Login: save user and token
  const login = useCallback((userData, tokenData) => {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    setUser(normalizeUserId(userData));
    setToken(tokenData);
  }, []);

  // Logout: clear everything
  const logout = useCallback(() => {
    setUser(null);
    setToken("");
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  }, []);

  useEffect(() => {
    if (!user || !token) {
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      return undefined;
    }

    let timeoutId;
    let lastActivityAt = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    if (!Number.isFinite(lastActivityAt) || lastActivityAt <= 0) {
      lastActivityAt = Date.now();
      localStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivityAt));
    }
    let lastPersistedAt = lastActivityAt;

    const getLastActivityAt = () => {
      const persistedAt = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
      return Number.isFinite(persistedAt) && persistedAt > 0
        ? Math.max(lastActivityAt, persistedAt)
        : lastActivityAt;
    };

    const scheduleExpiry = () => {
      window.clearTimeout(timeoutId);
      const remaining = IDLE_TIMEOUT_MS - (Date.now() - getLastActivityAt());
      if (remaining <= 0) {
        logout();
        return;
      }
      timeoutId = window.setTimeout(scheduleExpiry, remaining);
    };

    const recordActivity = () => {
      const now = Date.now();
      if (now - getLastActivityAt() >= IDLE_TIMEOUT_MS) {
        logout();
        return;
      }
      lastActivityAt = now;
      if (now - lastPersistedAt >= 1000) {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
        lastPersistedAt = now;
      }
      scheduleExpiry();
    };

    const handleStorage = event => {
      if (event.key === AUTH_TOKEN_KEY && !event.newValue) {
        logout();
      } else if (event.key === LAST_ACTIVITY_KEY && event.newValue) {
        const persistedAt = Number(event.newValue);
        if (Number.isFinite(persistedAt) && persistedAt > lastActivityAt) {
          lastActivityAt = persistedAt;
          lastPersistedAt = persistedAt;
        }
        scheduleExpiry();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") scheduleExpiry();
    };

    ACTIVITY_EVENTS.forEach(event => window.addEventListener(event, recordActivity, { passive: true }));
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    scheduleExpiry();

    return () => {
      window.clearTimeout(timeoutId);
      ACTIVITY_EVENTS.forEach(event => window.removeEventListener(event, recordActivity));
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user, token, logout]);

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook for easy access
export const useAuth = () => useContext(AuthContext);