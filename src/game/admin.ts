/**
 * Level editing is for the authors, not for players. Open the game once with `?admin=1` to turn
 * the «править» links and the editor on (the browser remembers it); `?admin=0` turns them off.
 */
import { isSupporter } from './wallet';

const KEY = 'rats.admin';

/**
 * Who may open a level in the editor: the authors, and players with the crown (the supporter pack).
 * A player's edit is their own copy: it goes to «Мои уровни», and runs of it win no stars or cheese
 * (Game skips the result for editor tests), so the crown never buys progress.
 */
export function canEdit(): boolean {
    return isAdmin() || isSupporter();
}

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
