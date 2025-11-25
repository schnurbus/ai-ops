export async function apiFetch(url: string, options: RequestInit = {}) {
    const res = await fetch(url, {
        ...options,
        credentials: 'include',
    });

    if (res.status === 401) {
        // Access token might be expired. Try to refresh.
        const refreshRes = await fetch('/api/v1/refresh', { method: 'POST' });

        if (refreshRes.ok) {
            // Refresh successful, retry original request
            return fetch(url, options);
        } else {
            // Refresh failed (refresh token expired or invalid), redirect to login
            // We can't use useRouter here as it's not a React component.
            // We rely on the middleware or client-side redirect.
            if (typeof window !== 'undefined') {
                window.location.href = '/login';
            }
        }
    }

    return res;
}
