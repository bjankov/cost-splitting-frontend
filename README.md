# cost-splitting-frontend

A simple login page (React + TypeScript + Vite) for the cost-splitting backend.

It uses the backend's `POST /api/auth/login` (`{ identifier, password }`, where identifier is an email or phone) and `POST /api/auth/logout`.

## Running locally

1. Start the backend on `http://localhost:8080`.
2. Run:

   ```bash
   npm install
   npm run dev
   ```

3. Open http://localhost:5173.

The Vite dev server forwards `/api` requests to `localhost:8080` (see `vite.config.ts`), so the backend doesn't need any CORS setup.

To create a test user, register one at `http://localhost:8080/register.html`.
