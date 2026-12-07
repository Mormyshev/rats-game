<<<<<<< HEAD
# Phaser React TypeScript Template

This is a Phaser project template that uses the React framework and Vite for bundling. It includes a bridge for React to Phaser game communication, hot-reloading for quick development workflow and scripts to generate production-ready builds.

**[This Template is also available as a JavaScript version.](https://github.com/phaserjs/template-react)**

### Versions

This template has been updated for:

- [Phaser 4](https://github.com/phaserjs/phaser)
- [React 19.0.0](https://github.com/facebook/react)
- [Vite 6.3.1](https://github.com/vitejs/vite)
- [TypeScript 5.7.2](https://github.com/microsoft/TypeScript)

![screenshot](screenshot.png)

## Requirements

[Node.js](https://nodejs.org) is required to install dependencies and run scripts via `npm`.

## Available Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install project dependencies |
| `npm run dev` | Launch a development web server |
| `npm run build` | Create a production build in the `dist` folder |
| `npm run dev-nolog` | Launch a development web server without sending anonymous data (see "About log.js" below) |
| `npm run build-nolog` | Create a production build in the `dist` folder without sending anonymous data (see "About log.js" below) |

## Writing Code

After cloning the repo, run `npm install` from your project directory. Then, you can start the local development server by running `npm run dev`.

The local development server runs on `http://localhost:8080` by default. Please see the Vite documentation if you wish to change this, or add SSL support.

Once the server is running you can edit any of the files in the `src` folder. Vite will automatically recompile your code and then reload the browser.

## Template Project Structure

We have provided a default project structure to get you started. This is as follows:

| Path                          | Description                                                                 |
|-------------------------------|-----------------------------------------------------------------------------|
| `index.html`                  | A basic HTML page to contain the game.                                     |
| `src`                         | Contains the React client source code.                                     |
| `src/main.tsx`                | The main **React** entry point. This bootstraps the React application.      |
| `src/PhaserGame.tsx`          | The React component that initializes the Phaser Game and acts as a bridge between React and Phaser. |
| `src/vite-env.d.ts`           | Global TypeScript declarations, providing type information.                |
| `src/App.tsx`                 | The main React component.                                                  |
| `src/game/EventBus.ts`        | A simple event bus to communicate between React and Phaser.                |
| `src/game`                    | Contains the game source code.                                             |
| `src/game/main.tsx`           | The main **game** entry point. This contains the game configuration and starts the game. |
| `src/game/scenes/`            | The folder where Phaser Scenes are located.                                |
| `public/style.css`            | Some simple CSS rules to help with page layout.                            |
| `public/assets`               | Contains the static assets used by the game.                               |

## React Bridge

The `PhaserGame.tsx` component is the bridge between React and Phaser. It initializes the Phaser game and passes events between the two.

To communicate between React and Phaser, you can use the **EventBus.js** file. This is a simple event bus that allows you to emit and listen for events from both React and Phaser.

```js
// In React
import { EventBus } from './EventBus';

// Emit an event
EventBus.emit('event-name', data);

// In Phaser
// Listen for an event
EventBus.on('event-name', (data) => {
    // Do something with the data
});
```

In addition to this, the `PhaserGame` component exposes the Phaser game instance along with the most recently active Phaser Scene using React forwardRef.

Once exposed, you can access them like any regular react reference.

## Phaser Scene Handling

In Phaser, the Scene is the lifeblood of your game. It is where you sprites, game logic and all of the Phaser systems live. You can also have multiple scenes running at the same time. This template provides a way to obtain the current active scene from React.

You can get the current Phaser Scene from the component event `"current-active-scene"`. In order to do this, you need to emit the event `"current-scene-ready"` from the Phaser Scene class. This event should be emitted when the scene is ready to be used. You can see this done in all of the Scenes in our template.

**Important**: When you add a new Scene to your game, make sure you expose to React by emitting the `"current-scene-ready"` event via the `EventBus`, like this:


```ts
class MyScene extends Phaser.Scene
{
    constructor ()
    {
        super('MyScene');
    }

    create ()
    {
        // Your Game Objects and logic here

        // At the end of create method:
        EventBus.emit('current-scene-ready', this);
    }
}
```

You don't have to emit this event if you don't need to access the specific scene from React. Also, you don't have to emit it at the end of `create`, you can emit it at any point. For example, should your Scene be waiting for a network request or API call to complete, it could emit the event once that data is ready.

### React Component Example

Here's an example of how to access Phaser data for use in a React Component:

```ts
import { useRef } from 'react';
import { IRefPhaserGame } from "./game/PhaserGame";

// In a parent component
const ReactComponent = () => {

    const phaserRef = useRef<IRefPhaserGame>(); // you can access to this ref from phaserRef.current

    const onCurrentActiveScene = (scene: Phaser.Scene) => {
    
        // This is invoked

    }

    return (
        ...
        <PhaserGame ref={phaserRef} currentActiveScene={onCurrentActiveScene} />
        ...
    );

}
```

In the code above, you can get a reference to the current Phaser Game instance and the current Scene by creating a reference with `useRef()` and assign to PhaserGame component.

From this state reference, the game instance is available via `phaserRef.current.game` and the most recently active Scene via `phaserRef.current.scene`.

The `onCurrentActiveScene` callback will also be invoked whenever the the Phaser Scene changes, as long as you emit the event via the EventBus, as outlined above.

## Handling Assets

Vite supports loading assets via JavaScript module `import` statements.

This template provides support for both embedding assets and also loading them from a static folder. To embed an asset, you can import it at the top of the JavaScript file you are using it in:

```js
import logoImg from './assets/logo.png'
```

To load static files such as audio files, videos, etc place them into the `public/assets` folder. Then you can use this path in the Loader calls within Phaser:

```js
preload ()
{
    //  This is an example of an imported bundled image.
    //  Remember to import it at the top of this file
    this.load.image('logo', logoImg);

    //  This is an example of loading a static image
    //  from the public/assets folder:
    this.load.image('background', 'assets/bg.png');
}
```

When you issue the `npm run build` command, all static assets are automatically copied to the `dist/assets` folder.

## Deploying to Production

After you run the `npm run build` command, your code will be built into a single bundle and saved to the `dist` folder, along with any other assets your project imported, or stored in the public assets folder.

In order to deploy your game, you will need to upload *all* of the contents of the `dist` folder to a public facing web server.

## Customizing the Template

### Vite

If you want to customize your build, such as adding plugin (i.e. for loading CSS or fonts), you can modify the `vite/config.*.mjs` file for cross-project changes, or you can modify and/or create new configuration files and target them in specific npm tasks inside of `package.json`. Please see the [Vite documentation](https://vitejs.dev/) for more information.

## About log.js

If you inspect our node scripts you will see there is a file called `log.js`. This file makes a single silent API call to a domain called `gryzor.co`. This domain is owned by Phaser Studio Inc. The domain name is a homage to one of our favorite retro games.

We send the following 3 pieces of data to this API: The name of the template being used (vue, react, etc). If the build was 'dev' or 'prod' and finally the version of Phaser being used.

At no point is any personal data collected or sent. We don't know about your project files, device, browser or anything else. Feel free to inspect the `log.js` file to confirm this.

Why do we do this? Because being open source means we have no visible metrics about which of our templates are being used. We work hard to maintain a large and diverse set of templates for Phaser developers and this is our small anonymous way to determine if that work is actually paying off, or not. In short, it helps us ensure we're building the tools for you.

However, if you don't want to send any data, you can use these commands instead:

Dev:

```bash
npm run dev-nolog
```

Build:

```bash
npm run build-nolog
```

Or, to disable the log entirely, simply delete the file `log.js` and remove the call to it in the `scripts` section of `package.json`:

Before:

```json
"scripts": {
    "dev": "node log.js dev & dev-template-script",
    "build": "node log.js build & build-template-script"
},
```

After:

```json
"scripts": {
    "dev": "dev-template-script",
    "build": "build-template-script"
},
```

Either of these will stop `log.js` from running. If you do decide to do this, please could you at least join our Discord and tell us which template you're using! Or send us a quick email. Either will be super-helpful, thank you.

## Join the Phaser Community!

We love to see what developers like you create with Phaser! It really motivates us to keep improving. So please join our community and show-off your work 😄

**Visit:** The [Phaser website](https://phaser.io) and follow on [Phaser Twitter](https://twitter.com/phaser_)<br />
**Play:** Some of the amazing games [#madewithphaser](https://twitter.com/search?q=%23madewithphaser&src=typed_query&f=live)<br />
**Learn:** [API Docs](https://newdocs.phaser.io), [Support Forum](https://phaser.discourse.group/) and [StackOverflow](https://stackoverflow.com/questions/tagged/phaser-framework)<br />
**Discord:** Join us on [Discord](https://discord.gg/phaser)<br />
**Code:** 2000+ [Examples](https://labs.phaser.io)<br />
**Read:** The [Phaser World](https://phaser.io/community/newsletter) Newsletter<br />

Created by [Phaser Studio](mailto:support@phaser.io). Powered by coffee, anime, pixels and love.

The Phaser logo and characters are &copy; 2011 - 2025 Phaser Studio Inc.

All rights reserved.
#   r a t s - g a m e  
 
=======
# rats-game — рабочий репозиторий

Рабочая область команды: код, уровни, графика и настройки сборки браузерной головоломки на Phaser 4. Здесь собрано то, что нужно разработчику: как запустить, где что лежит, как добавлять уровни и как выпускать сборку для Яндекс Игр.

## Стек

- Phaser 4 (WebGL), TypeScript;
- Vite: dev-сервер и сборка;
- React — только оболочка, в которой создаётся канвас игры (`src/PhaserGame.tsx`).

Нужен Node.js 20 или новее.

## Запуск

```sh
npm ci          # зависимости (один раз)
npm run dev     # dev-сервер: http://localhost:8080
```

На Windows можно запустить `start-windows.bat`, на macOS и Linux — `sh start-mac-linux.sh`. Скрипты сами ставят зависимости и открывают браузер.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер с автообновлением |
| `npm run build` | прод-сборка в `dist/` |
| `npm run preview` | открыть `dist/` на http://localhost:8080 |
| `npm run build:yandex` | прод-сборка и архив `yandex-games.zip` для консоли Яндекс Игр |
| `npm run typecheck` | проверка типов TypeScript |
| `npm run check` | проверка всех уровней (см. ниже) |
| `npm run report -- <зона> [уровень] [деталей]` | перебор сборок по главе: нет ли решения короче задуманного |
| `npm run solve -- <id уровня> [деталей]` | перебор сборок для одного уровня |
| `npm run trace -- <id уровня> <деталь@c,r>...` | события подвохов и судьба крыс в одном прогоне |

Перед каждым коммитом с правками логики или уровней: `npm run typecheck` и `npm run check`.

## Структура

```
src/
  main.tsx, App.tsx, PhaserGame.tsx   вход и оболочка React; сначала запускается SDK площадки
  game/
    main.ts               конфиг Phaser и список сцен
    scenes/               Boot, MainMenu, ZoneSelect (карта глав), LevelSelect, Game, Shop, TrapBook, Editor
    logic.ts              мир: крысы, детали, шаг симуляции (без графики)
    traps.ts              подвохи и механизмы
    levels.ts             зоны (ZONES), сборка списка уровней, правки из редактора
    tutorial.ts           уроки обучения
    chapters/             уровни глав: ch1.ts … ch7.ts, формат в designed.ts
    unlock.ts             открытие глав и уровней, звёздные замки
    progress.ts           звёзды по уровням (localStorage)
    wallet.ts             сыр, шапки, достижения, набор поддержки
    fur.ts, hats.ts, hat-fit.ts   окрасы крыс и шапки
    board-view.ts         отрисовка поля, деталей, крыс, клеток и плит
    decor.ts              живой декор по бокам поля, свой набор у каждой зоны
    trap-view.ts, trap-*.ts       отрисовка подвохов
    art.ts                дуги полёта, финиши, рисованные запасные варианты графики
    sfx.ts                звук и музыка (Web Audio)
    yandex.ts             SDK Яндекс Игр
public/
  assets/art/             атлас спрайтов (atlas.png + atlas.json), фоны, плитки стен
  assets/decor/           листы кадров декора (192×192, 8 кадров)
  assets/map/             карта глав: фон, живые слои, значки глав, map-motion.json с координатами
  assets/fonts/           шрифт Neucha и его лицензия
  assets/music, sfx/      музыка и звуки
  level-overrides.json    правки уровней из редактора
scripts/                  проверка уровней, перебор, упаковка архива для Яндекса
docs/level-design-guide.md   правила уровней и подвохов, как доказывать уровень
vite/                     конфиги Vite (dev сохраняет правки редактора)
```

## Движок

- **Шаг мира.** Мир двигается фиксированными шагами по 16 мс (`SIM_STEP_MS` в `logic.ts`). Игра, подсказки и все проверки используют один и тот же шаг, поэтому исход уровня не зависит от частоты кадров.
- **Отдельно от графики.** Логика (`logic.ts`, `traps.ts`) не знает о графике и запускается в Node без браузера. На этом построены все скрипты из `scripts/`.
- **Победа и проигрыш.** Уровень выигран, когда спасены все крысы. Одна погибшая — проигрыш.
- **Зонтик, часы, сыр** (`newPieces` в `logic.ts`):
  - зонтик — каждая крыса берёт свой на бегу; следующее падение идёт медленно (`GLIDE_MS`) и не убивает с любой высоты, после посадки зонтик пропадает;
  - песочные часы держат каждую дошедшую крысу `HOURGLASS_MS` (1 с);
  - сыр учуют за `CHEESE_RANGE` (4) клетки по своему полу, если между ними нет стены: крыса разворачивается к нему, откусывает и идёт дальше, этот сыр её больше не тянет.
- **Падающая плита** начинает падать через 0,48 с после «Пуска» (`world.runAt`), в игре так же, как в проверке.
- **Главы.** Глава, в которой пройден хотя бы один уровень, остаётся открытой, даже если в предыдущую добавили уровни.
- **Звёзды.** 3 — без подсказки и с первой попытки, 2 — после неудачной попытки, 1 — с подсказкой.

## Уровни

- **id уровня** = `(zone - 1) * 20 + номер`. Зоны описаны в `ZONES` (`levels.ts`): обучение — зона 5, главы — зоны 11–17.
- **Уровень главы** — запись `Designed` в `chapters/chN.ts`:
  - `rows` — карта 22×12;
  - `kit` — набор деталей;
  - `traps` — настройки подвохов;
  - `quota` — сколько крыс;
  - `fix` — задуманное решение;
  - `baits` — похожие на решение сборки, которые должны проигрывать.
- **Обозначения на карте** и правила подвохов описаны в `docs/level-design-guide.md`.
- **`npm run check`** проверяет каждый уровень:
  - `fix` выигрывает;
  - каждая приманка проигрывает;
  - без деталей и одной деталью уровень не проходится;
  - в наборе есть лишние детали.
- **`npm run report`** перебирает все сборки до N деталей. Правило: ни одна сборка короче `fix` не должна выигрывать.
- **Редактор** для авторов: открыть `http://localhost:8080/?admin=1`. Выключается `?admin=0`. В режиме `npm run dev` правки пишутся в `public/level-overrides.json`.

## Графика

- **Где лежит.** Спрайты, анимации деталей и эффектов собраны в один атлас `public/assets/art/atlas.png` шириной 2048. Исходники рисунков и скрипт сборки атласа хранятся вне репозитория.
- **Кадры анимаций.** Называются `<имя>-<номер>`. В `atlas.json` у них есть поле `ref` — видимая область первого кадра. По ней игра подгоняет анимацию под размер неподвижной картинки (`animRef` в `board-view.ts`).
- **Падающая плита** собирается из частей `slab-stone`, `slab-frame`, `slab-chain`, `slab-mount`, поэтому подходит под любой размер.
- **Финиш** — та же нора, что и старт (кадр `hole`), над двумя клетками `G`/`g`; крыса ныряет в неё, уменьшаясь и растворяясь. Если финишей на уровне несколько, их находит `goalCages()` в `art.ts`.
- **Живые детали.** У зонтика, часов и сыра цикл ожидания и анимация срабатывания (`LIVE_PIECES` в `Game.ts`); у крысы позы `rat-glide`, `rat-wait`, `rat-sniff`, `rat-nibble`. Паутина играет `cobweb-idle` и `cobweb-catch`.
- **Декор** не входит в атлас: каждый предмет — свой лист кадров в `assets/decor/`. Он приглушён тоном, чтобы не выглядеть как деталь.
- **Карта глав** (`ZoneSelect`) грузится при первом входе на экран. Места площадок, фонарей, следов и светлячков берутся из `assets/map/map-motion.json` в пикселях карты 1664×936.

## Сохранения

| Ключ localStorage | Что хранит | В облаке Яндекса |
|---|---|---|
| `rats.progress.v2` | звёзды по уровням | да |
| `rats.wallet.v1` | сыр, шапки, окрас, достижения, набор поддержки | да |
| `rats.sound.muted`, `rats.volume.*`, `rats.music.off` | настройки звука | нет |
| `rats.admin` | включён ли редактор | нет |
| `rats.workshop.*` | черновики редактора | нет |
| `rats.map.opened` | главы, для которых на карте уже показано открытие | нет |

Чтобы начать с нуля, очистите данные сайта в браузере.

## Яндекс Игры

SDK подключён в `src/game/yandex.ts` ([документация](https://yandex.ru/dev/games/doc/ru/sdk/sdk-about)). `/sdk.js` загружается только на площадке: на `localhost` и любом другом хосте все вызовы ничего не делают. Чтобы проверить ветку с SDK локально, откройте `?yandex=1`. Тогда игра попробует загрузить `/sdk.js` и при неудаче продолжит работать без него.

| Что | Где |
|---|---|
| `LoadingAPI.ready()` | `MainMenu` при первом показе меню |
| `GameplayAPI.start()` / `stop()` | `Game`: вход на уровень / экран результата и выход |
| `game_api_pause` / `game_api_resume` | останавливают звук (`holdAudio` в `sfx.ts`) и игровой цикл |
| полноэкранная реклама | `betweenLevels()` на кнопках экрана результата |
| облачные сохранения | `saveToCloud()` после записи прогресса и кошелька. Облако сначала читается и сливается с локальным, только потом пишется |
| покупка | товар `supporter` (кнопка «Поддержать» в лавке), восстанавливается при каждом запуске |

Звук также останавливается при свёрнутой вкладке. Это требование 1.3 площадки.

**Консоль Яндекс Игр:**
1. Загрузить `yandex-games.zip` (`npm run build:yandex`, `index.html` в корне архива).
2. Включить покупки и создать товар `supporter` — разовая покупка.
3. В черновике отметить облачные сохранения, язык — русский.
4. Проверить черновик с debug-панелью: `?debug-mode=16`.

## Коммиты

Короткие сообщения с префиксом:
- `add: …` — новое;
- `fix: …` — исправление.

Одно изменение — один коммит.

## Лицензии

- **Шаблон.** Основа проекта — шаблон Phaser + React + Vite, лицензия MIT (`LICENSE`).
- **Шрифт.** Neucha (Jovanny Lemonad), SIL Open Font License 1.1 (`public/assets/fonts/OFL.txt`).
- **Звуки.** Три записанных звука — CC0, источники в `public/assets/sfx/CREDITS.txt`. Остальные синтезируются в коде.
- **Музыка.** См. `public/assets/music/CREDITS.txt`.
>>>>>>> 81ed7e66e36243be3f629d97a82f1fdc66a5c1e5
