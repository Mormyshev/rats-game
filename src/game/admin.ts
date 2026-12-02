/**
 * Level editing is for the authors, not for players. Open the game once with `?admin=1` to turn
 * the «править» links and the editor on (the browser remembers it); `?admin=0` turns them off.
 */
const KEY = 'rats.admin';

export function isAdmin(): boolean {
    try {
        const flag = new URLSearchParams(window.location.search).get('admin');
        if (flag === '1') localStorage.setItem(KEY, '1');
        if (flag === '0') localStorage.removeItem(KEY);
        return localStorage.getItem(KEY) === '1';
    } catch {
        return false;
    }
}
