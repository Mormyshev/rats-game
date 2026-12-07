/**
 * The loading card in index.html: a picture, the title and a bar. It shows from the first moment,
 * before the platform and the game start; the bar follows the art loading (Boot) and the card fades
 * out once the main menu is ready (MainMenu calls hideLoading).
 */
let shown = 0;

export function showLoading(share: number) {
    shown = Math.max(shown, Math.min(1, share));
    const fill = document.querySelector<HTMLElement>('#loading .bar i');
    if (fill) fill.style.width = `${Math.round(shown * 100)}%`;
}

export function hideLoading() {
    const card = document.getElementById('loading');
    if (!card || card.classList.contains('done')) return;
    showLoading(1);
    // A moment at full, so the bar is seen to finish, then a short fade.
    window.setTimeout(() => card.classList.add('done'), 150);
    window.setTimeout(() => card.remove(), 600);
}
