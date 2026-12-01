# cost-splitting-frontend

Frontend for the cost-splitting app (React + TypeScript + Vite). It currently has a login page and a registration page (with a password repeat field), and uses the backend's `POST /api/auth/login`, `POST /api/auth/register` and `POST /api/auth/logout`.

The backend is in [cost-splitting-backend](https://github.com/bjankov/cost-splitting-backend).

## Requirements

- Node.js 20.19+ or 22.12+
- The backend running on `http://localhost:8080` (see its README; it needs Java 25+ and Docker)

## Running locally

1. Start the backend, from the `cost-splitting-backend` folder:

   ```bash
   export JWT_SECRET=$(openssl rand -base64 48)
   ./gradlew bootRun
   ```

2. In a second terminal, start the frontend from this folder:

   ```bash
   npm install
   npm run dev
   ```

3. Open http://localhost:5173, register an account and log in.

The Vite dev server forwards `/api` requests to `localhost:8080` (see `vite.config.ts`), so you only use the frontend's address and the backend doesn't need any CORS setup.

## Other commands

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run the linter |
