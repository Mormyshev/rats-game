import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { grantSupporter } from './game/wallet';
import { startPlatform } from './game/yandex';

// On Yandex Games the SDK and the player's cloud save come first, so the game boots with them;
// anywhere else this resolves at once.
void startPlatform(grantSupporter).finally(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
        <React.StrictMode>
            <App />
        </React.StrictMode>,
    );
});
