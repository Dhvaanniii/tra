## Project Structure
- `src/` — React frontend (Vite)

## 1) Clone and Install
```bash
# clone
 git clone <your_repo_url>
 cd Transaction-main/Transaction-main
 
 # install frontend deps (root)
 npm install
```

## 2) Configure Environment

### Frontend `.env`
Create `.env` at project root for Firebase:
```env
VITE_FIREBASE_API_KEY=... 
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

## 3) Run in Development (without PM2)
```bash
npm run dev
```
- Frontend: Vite dev server (default `http://localhost:5173`)

## 5) Production Frontend (optional)
For production, build the frontend and serve static files:
```bash
# Build
npm run build

# Serve with PM2 (simple SPA hosting)
pm2 serve dist 5173 --spa --name transaction-frontend
pm2 save
```
