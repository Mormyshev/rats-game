import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
<<<<<<< HEAD

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
)
=======
import { grantSupporter } from './game/wallet';
import { startPlatform } from './game/yandex';
import { showLoading } from './loading';

// On Yandex Games the SDK and the player's cloud save come first, so the game boots with them;
// anywhere else this resolves at once.
showLoading(0.06);
void startPlatform(grantSupporter).finally(() => {
    showLoading(0.12);
    ReactDOM.createRoot(document.getElementById('root')!).render(
        <React.StrictMode>
            <App />
        </React.StrictMode>,
    );
});
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
