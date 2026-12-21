import { useState } from 'react';
import { PhaserGame } from './PhaserGame';
import { readSavedLanguage, saveLanguage, type Language } from './game/i18n';

function App() {
    const [language, setSelectedLanguage] = useState<Language | null>(() => readSavedLanguage());

    const chooseLanguage = (next: Language) => {
        saveLanguage(next);
        setSelectedLanguage(next);
    };

    return (
        <div id="app">
            {language ? <PhaserGame /> : (
                <div className="language-choice" role="dialog" aria-modal="true" aria-labelledby="language-title">
                    <div className="language-choice__card">
                        <h1 id="language-title">Choose your language / Выберите язык</h1>
                        <div className="language-choice__buttons">
                            <button type="button" onClick={() => chooseLanguage('ru')}>Русский</button>
                            <button type="button" onClick={() => chooseLanguage('en')}>English</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
