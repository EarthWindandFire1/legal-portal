# LargeLawHelper Frontend

Vue 3 + TypeScript frontend for the existing local `LargeLawHelper` Python project.

This frontend does not copy or modify model logic. During development, Vite proxies `/api/*` to `http://127.0.0.1:6008/*`.

## Recommended local workflow

Start the multi-round backend from the original project directory:

```powershell
cd D:\nlp\LargeLawHelper
python rag_round.py
```

Start the frontend in another terminal:

```powershell
cd D:\nlp\LargeLawHelper\legal-portal
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

`rag_backend.py` is also compatible with single-round questions, but `/history` and multi-round session fields are only available when using `rag_round.py`.

## Checks

```powershell
npm run typecheck
npm run build
```

The production output is written to `dist/`. `npm run preview` keeps the same local `/api` proxy and runs on port 4173.

## Data handling

The frontend stores only the active `session_id` in `sessionStorage`. Full questions and answers are not written to `localStorage` by this frontend. The Python backend remains responsible for its own local multi-round memory files.
