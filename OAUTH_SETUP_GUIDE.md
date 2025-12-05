# OAuth Login Implementation Guide
## Google & Facebook Authentication for Transaction App

This guide walks you through implementing "Continue with Google" and "Continue with Facebook" OAuth login for your web application.

---

## Table of Contents
1. [Overview](#overview)
2. [Google OAuth Setup](#google-oauth-setup)
3. [Facebook OAuth Setup](#facebook-oauth-setup)
4. [Backend Implementation](#backend-implementation)
5. [Frontend Implementation](#frontend-implementation)
6. [Security Best Practices](#security-best-practices)
7. [Testing](#testing)

---

## Overview

### OAuth Flow (Simplified)
1. User clicks "Continue with Google/Facebook"
2. User is redirected to Google/Facebook login page
3. User grants permissions
4. Provider redirects back to your app with an authorization code or token
5. Your backend exchanges code for access token (or verifies the token)
6. Your backend fetches user profile from provider
7. Your backend creates/updates user in database and issues your own JWT
8. Frontend stores JWT and redirects to dashboard

---

## Google OAuth Setup

### Step 1: Create Google Cloud Project

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/

2. **Create a New Project**
   - Click "Select a project" → "New Project"
   - Name: `Transaction App` (or your preferred name)
   - Click "Create"

3. **Enable Google+ API (optional) or Identity Toolkit**
   - Navigate to "APIs & Services" → "Library"
   - Search for "Google+ API" or "Identity Toolkit API"
   - Click "Enable"

### Step 2: Configure OAuth Consent Screen

1. **Navigate to OAuth Consent Screen**
   - Go to "APIs & Services" → "OAuth consent screen"

2. **Choose User Type**
   - Select "External" (for public access)
   - Click "Create"

3. **Fill App Information**
   - App name: `Transaction App`
   - User support email: Your email
   - Developer contact: Your email
   - Click "Save and Continue"

4. **Scopes**
   - Click "Add or Remove Scopes"
   - Select:
     - `userinfo.email`
     - `userinfo.profile`
     - `openid`
   - Click "Update" → "Save and Continue"

5. **Test Users** (if in testing mode)
   - Add your email and test user emails
   - Click "Save and Continue"

### Step 3: Create OAuth 2.0 Credentials

1. **Navigate to Credentials**
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"

2. **Configure OAuth Client**
   - Application type: "Web application"
   - Name: `Transaction Web Client`

3. **Authorized JavaScript origins**
   - Add:
     ```
     http://localhost:5173
     http://localhost:3000
     https://yourdomain.com
     ```

4. **Authorized redirect URIs**
   - Add:
     ```
     http://localhost:5173
     http://localhost:5173/auth/callback
     https://yourdomain.com/auth/callback
     ```

5. **Save and Copy Credentials**
   - Click "Create"
   - **Copy your Client ID** (e.g., `123456789-abc.apps.googleusercontent.com`)
   - **Copy your Client Secret** (keep this secure!)

### Step 4: Store Google Credentials

Create/update your `.env` file in the `server/` directory:

```bash
# server/.env
GOOGLE_CLIENT_ID=123456789-abc.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
```

---

## Facebook OAuth Setup

### Step 1: Create Facebook App

1. **Go to Facebook Developers**
   - Visit: https://developers.facebook.com/

2. **Create App**
   - Click "My Apps" → "Create App"
   - Choose "Consumer" or "Business" (Consumer for most cases)
   - Click "Next"

3. **App Details**
   - App name: `Transaction App`
   - Contact email: Your email
   - Click "Create App"

### Step 2: Add Facebook Login Product

1. **Add Product**
   - From dashboard, click "Add Product"
   - Find "Facebook Login" → Click "Set Up"

2. **Choose Platform**
   - Select "Web"
   - Enter your site URL: `http://localhost:5173` (for dev)
   - Click "Save"

### Step 3: Configure Facebook Login Settings

1. **Navigate to Facebook Login Settings**
   - Go to "Facebook Login" → "Settings" (left sidebar)

2. **Valid OAuth Redirect URIs**
   - Add:
     ```
     http://localhost:5173/
     http://localhost:5173/auth/callback
     https://yourdomain.com/
     https://yourdomain.com/auth/callback
     ```
   - Click "Save Changes"

3. **Configure App Domains**
   - Go to "Settings" → "Basic" (left sidebar)
   - Under "App Domains", add:
     ```
     localhost
     yourdomain.com
     ```

### Step 4: Get Facebook App Credentials

1. **Copy App ID and Secret**
   - Go to "Settings" → "Basic"
   - **Copy App ID** (e.g., `1234567890123456`)
   - Click "Show" next to **App Secret** → Copy it (keep secure!)

2. **Make App Live** (when ready for production)
   - Toggle the app mode from "Development" to "Live" at the top

### Step 5: Store Facebook Credentials

Add to your `.env` file in the `server/` directory:

```bash
# server/.env
FACEBOOK_APP_ID=1234567890123456
FACEBOOK_APP_SECRET=your_facebook_app_secret_here
```

---

## Backend Implementation

### Approach: Token Verification (Recommended for SPAs)

For single-page applications, the frontend handles the OAuth flow and sends the token to your backend for verification.

### Step 1: Install Dependencies

```bash
cd server
npm install google-auth-library
```

### Step 2: Update `server/.env`

```bash
PORT=5000
JWT_SECRET=your_strong_jwt_secret_here_change_this
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
FACEBOOK_APP_ID=your_facebook_app_id
FACEBOOK_APP_SECRET=your_facebook_app_secret

# Database
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=transaction_db
```

### Step 3: Create OAuth Verification Endpoint

Update `server/routes/auth.js`:

```javascript
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import pool, { dbQuery } from '../db.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

// Google OAuth Login - Token Verification
router.post('/google-login', async (req, res) => {
  const { credential } = req.body; // Google ID token from frontend
  
  if (!credential) {
    return res.status(400).json({ error: 'Missing Google credential' });
  }

  try {
    // Verify Google ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    
    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || 'Google User';
    const googleId = payload.sub;
    const picture = payload.picture;

    if (!email) {
      return res.status(400).json({ error: 'Email not provided by Google' });
    }

    // Find or create user
    const conn = await pool.getConnection();
    try {
      let [users] = await conn.query('SELECT * FROM users WHERE email = ?', [email]);
      let userId;

      if (users.length === 0) {
        // Create new user
        const dummyPassword = await bcrypt.hash(`google_${googleId}`, 10);
        const [result] = await conn.query(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)',
          [email, dummyPassword]
        );
        userId = result.insertId;
      } else {
        userId = users[0].id;
      }

      // Find or create client profile
      const c_code = `GOOG_${googleId.substring(0, 20)}`;
      let [clients] = await conn.query(
        'SELECT * FROM clients WHERE user_id = ? OR c_code = ? LIMIT 1',
        [userId, c_code]
      );
      let clientRecord;

      if (clients.length === 0) {
        // Create client
        await conn.query(
          `INSERT INTO clients (c_code, c_name, email, user_id)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), email = VALUES(email)`,
          [c_code, name, email, userId]
        );
        [clients] = await conn.query('SELECT * FROM clients WHERE c_code = ?', [c_code]);
      }
      clientRecord = clients[0];

      // Issue JWT token
      const token = jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: '7d' });
      
      res.json({
        token,
        user: { id: userId, email },
        client: clientRecord
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Google login error:', error);
    res.status(401).json({ error: 'Invalid Google token' });
  }
});

// Facebook OAuth Login - Token Verification
router.post('/facebook-login', async (req, res) => {
  const { accessToken } = req.body; // Facebook access token from frontend
  
  if (!accessToken) {
    return res.status(400).json({ error: 'Missing Facebook access token' });
  }

  try {
    // Verify token and get user profile from Facebook Graph API
    const response = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${accessToken}`
    );

    if (!response.ok) {
      return res.status(401).json({ error: 'Invalid Facebook token' });
    }

    const profile = await response.json();
    const { id: facebookId, email, name } = profile;
    const picture = profile.picture?.data?.url;

    // Email might not be available if user didn't grant permission
    const userEmail = email || `facebook_${facebookId}@fb.local`;

    // Find or create user
    const conn = await pool.getConnection();
    try {
      let [users] = await conn.query('SELECT * FROM users WHERE email = ?', [userEmail]);
      let userId;

      if (users.length === 0) {
        // Create new user
        const dummyPassword = await bcrypt.hash(`facebook_${facebookId}`, 10);
        const [result] = await conn.query(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)',
          [userEmail, dummyPassword]
        );
        userId = result.insertId;
      } else {
        userId = users[0].id;
      }

      // Find or create client profile
      const c_code = `FB_${facebookId.substring(0, 20)}`;
      let [clients] = await conn.query(
        'SELECT * FROM clients WHERE user_id = ? OR c_code = ? LIMIT 1',
        [userId, c_code]
      );
      let clientRecord;

      if (clients.length === 0) {
        // Create client
        await conn.query(
          `INSERT INTO clients (c_code, c_name, email, user_id)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), email = VALUES(email)`,
          [c_code, name || 'Facebook User', userEmail, userId]
        );
        [clients] = await conn.query('SELECT * FROM clients WHERE c_code = ?', [c_code]);
      }
      clientRecord = clients[0];

      // Issue JWT token
      const token = jwt.sign({ id: userId, email: userEmail }, JWT_SECRET, { expiresIn: '7d' });
      
      res.json({
        token,
        user: { id: userId, email: userEmail },
        client: clientRecord
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Facebook login error:', error);
    res.status(500).json({ error: 'Facebook authentication failed' });
  }
});

// ... keep existing routes (register, login, me, etc.)

export default router;
```

### Step 4: Install Backend Package

```bash
cd server
npm install google-auth-library
```

---

## Frontend Implementation

### Current Implementation: Firebase Auth + Custom Backend

1. **Install Firebase**
   ```bash
   npm install firebase
   ```
2. **Create `src/lib/firebase.ts`**
   ```ts
   import { initializeApp, getApps, getApp } from 'firebase/app';
   import { getAuth } from 'firebase/auth';

   const firebaseConfig = {
     apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
     authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
     projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
     storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
     messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
     appId: import.meta.env.VITE_FIREBASE_APP_ID,
   };

   const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
   export const auth = getAuth(app);
   ```
3. **Add `.env` entries (frontend root)**
   ```
   VITE_API_URL=http://localhost:5000/api
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
4. **Update `LoginForm.tsx`**
   - Call `signInWithPopup(auth, provider)` for Google/Facebook
   - Exchange Google ID token via `signInWithGoogle(idToken)`
   - Exchange Facebook access token via `signInWithFacebook(accessToken)`
5. **Persist Session**
   - `AuthContext` stores the JWT returned by `/auth/google-login` and `/auth/facebook-login` in `localStorage`
   - On mount it calls `/me` with the stored JWT

### Approach 1: Using Google Identity Services (Recommended)

Google Identity Services provides a simple button and popup flow.

### Step 1: Add Google Script to HTML

Update `index.html`:

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Transaction App</title>
    
    <!-- Google Identity Services -->
    <script src="https://accounts.google.com/gsi/client" async defer></script>
    
    <!-- Facebook SDK -->
    <script async defer crossorigin="anonymous" 
      src="https://connect.facebook.net/en_US/sdk.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### Step 2: Update Environment Variables

Create `.env` in the root (frontend) directory:

```bash
# Frontend .env
VITE_GOOGLE_CLIENT_ID=your_google_client_id_here
VITE_FACEBOOK_APP_ID=your_facebook_app_id_here
VITE_API_URL=http://localhost:5000/api
```

### Step 3: Update AuthContext

Update `src/contexts/AuthContext.tsx`:

```typescript
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Client } from '../lib/types';

interface AuthContextType {
  user: { id: number; email: string } | null;
  client: Client | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, clientData: Partial<Client>) => Promise<{ error: Error | null }>;
  signInWithGoogle: (credential: string) => Promise<{ error: Error | null }>;
  signInWithFacebook: (accessToken: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: number; email: string } | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  // Load user session on mount
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) {
          localStorage.removeItem('auth_token');
          setLoading(false);
          return;
        }
        const data = await res.json();
        setUser(data.user);
        setClient(data.client);
      } catch (error) {
        console.error('Error loading session:', error);
        localStorage.removeItem('auth_token');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Email/password sign in
  const signIn = async (email: string, password: string) => {
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { error: new Error(data.error || 'Login failed') };
      localStorage.setItem('auth_token', data.token);
      setUser(data.user);
      setClient(data.client);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Email/password sign up
  const signUp = async (email: string, password: string, clientData: Partial<Client>) => {
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...clientData }),
      });
      const data = await res.json();
      if (!res.ok) return { error: new Error(data.error || 'Registration failed') };
      localStorage.setItem('auth_token', data.token);
      setUser(data.user);
      setClient(data.client);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Google sign in
  const signInWithGoogle = async (credential: string) => {
    try {
      const res = await fetch(`${API_URL}/auth/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const data = await res.json();
      if (!res.ok) return { error: new Error(data.error || 'Google login failed') };
      localStorage.setItem('auth_token', data.token);
      setUser(data.user);
      setClient(data.client);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Facebook sign in
  const signInWithFacebook = async (accessToken: string) => {
    try {
      const res = await fetch(`${API_URL}/auth/facebook-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      });
      const data = await res.json();
      if (!res.ok) return { error: new Error(data.error || 'Facebook login failed') };
      localStorage.setItem('auth_token', data.token);
      setUser(data.user);
      setClient(data.client);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Sign out
  const signOut = async () => {
    localStorage.removeItem('auth_token');
    setUser(null);
    setClient(null);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      client, 
      loading, 
      signIn, 
      signUp, 
      signInWithGoogle, 
      signInWithFacebook, 
      signOut 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

### Step 4: Update LoginForm Component

Update `src/components/Auth/LoginForm.tsx`:

```typescript
import { useState, useEffect } from 'react';
import { LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import '../../styles/auth.css';

interface LoginFormProps {
  onToggleForm: () => void;
}

declare global {
  interface Window {
    google?: any;
    FB?: any;
    fbAsyncInit?: () => void;
  }
}

export function LoginForm({ onToggleForm }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn, signInWithGoogle, signInWithFacebook } = useAuth();

  // Initialize Google Sign-In
  useEffect(() => {
    const initializeGoogle = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
        });
        
        // Render Google button
        window.google.accounts.id.renderButton(
          document.getElementById('googleSignInButton'),
          { 
            theme: 'outline', 
            size: 'large',
            width: '100%',
            text: 'continue_with'
          }
        );
      }
    };

    // Wait for script to load
    if (window.google) {
      initializeGoogle();
    } else {
      const script = document.querySelector('script[src*="accounts.google.com"]');
      script?.addEventListener('load', initializeGoogle);
    }
  }, []);

  // Initialize Facebook SDK
  useEffect(() => {
    window.fbAsyncInit = function() {
      window.FB?.init({
        appId: import.meta.env.VITE_FACEBOOK_APP_ID,
        cookie: true,
        xfbml: true,
        version: 'v18.0'
      });
    };
  }, []);

  // Handle email/password login
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await signIn(email, password);
    if (error) setError(error.message);
    setLoading(false);
  };

  // Handle Google login response
  const handleGoogleResponse = async (response: any) => {
    setError('');
    setLoading(true);
    const { error } = await signInWithGoogle(response.credential);
    if (error) setError(error.message);
    setLoading(false);
  };

  // Handle Facebook login
  const handleFacebookLogin = () => {
    if (!window.FB) {
      setError('Facebook SDK not loaded');
      return;
    }

    setError('');
    setLoading(true);

    window.FB.login(
      async (response: any) => {
        if (response.authResponse) {
          const { error } = await signInWithFacebook(response.authResponse.accessToken);
          if (error) setError(error.message);
        } else {
          setError('Facebook login cancelled');
        }
        setLoading(false);
      },
      { scope: 'public_profile,email' }
    );
  };

  return (
    <div className="auth-card">
      <div className="auth-header">
        <LogIn className="w-8 h-8 text-blue-600" style={{ marginRight: '0.5rem' }} />
        <h2 className="auth-title">Login</h2>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        {error && <div className="auth-error">{error}</div>}

        <div>
          <label className="auth-label">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
            placeholder="Enter your email"
          />
        </div>

        <div>
          <label className="auth-label">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="auth-input"
            placeholder="Enter your password"
          />
        </div>

        <button type="submit" disabled={loading} className="auth-button-primary">
          {loading ? 'Logging in...' : 'Login'}
        </button>

        <div className="auth-divider">or continue with</div>

        {/* Google Sign-In Button (rendered by SDK) */}
        <div id="googleSignInButton" style={{ width: '100%', marginBottom: '0.75rem' }}></div>

        {/* Facebook Login Button */}
        <button
          type="button"
          className="auth-social-button facebook"
          onClick={handleFacebookLogin}
          disabled={loading}
        >
          <img
            src="https://upload.wikimedia.org/wikipedia/commons/0/05/Facebook_Logo_%282019%29.png"
            alt="Facebook logo"
            className="auth-social-logo"
          />
          Continue with Facebook
        </button>

        <p className="auth-footer">
          Don't have an account?{' '}
          <button type="button" onClick={onToggleForm}>
            Register
          </button>
        </p>
      </form>
    </div>
  );
}
```

---

## Security Best Practices

### 1. Environment Variables
- **Never commit** `.env` files to version control
- Add `.env` to `.gitignore`
- Use different credentials for development and production

### 2. HTTPS in Production
- Always use HTTPS in production
- OAuth providers require HTTPS for production redirect URIs

### 3. JWT Security
- Use strong, random JWT secrets (minimum 32 characters)
- Set appropriate expiration times (7-30 days)
- Consider refresh tokens for longer sessions

### 4. Token Storage
- Store JWT in `localStorage` or `httpOnly` cookies
- `httpOnly` cookies are more secure but require same-domain backend

### 5. CORS Configuration
- Restrict CORS to your frontend domain in production
- Update `server/server.js`:

```javascript
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://yourdomain.com'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
```

### 6. Database Security
- Store OAuth provider IDs separately if needed
- Never store OAuth access tokens long-term (use refresh tokens)
- Hash any sensitive data

### 7. Rate Limiting
- Add rate limiting to prevent brute-force attacks
- Use `express-rate-limit` package

---

## Testing

### Development Testing

1. **Start Backend**
```bash
cd server
npm run dev
```

2. **Start Frontend**
```bash
cd ..
npm run dev
```

3. **Test Google Login**
   - Click "Continue with Google"
   - Use test email added in Google Console
   - Verify redirect and session creation

4. **Test Facebook Login**
   - Click "Continue with Facebook"
   - Use test user from Facebook App dashboard
   - Verify profile data retrieval

### Production Checklist

- [ ] Update redirect URIs to production domain
- [ ] Switch Facebook app from Development to Live mode
- [ ] Enable HTTPS
- [ ] Update CORS origins
- [ ] Use production database
- [ ] Set strong JWT_SECRET
- [ ] Test on multiple browsers
- [ ] Test error scenarios (denied permissions, network errors)

---

## Common Issues & Solutions

### Issue 1: "Redirect URI mismatch"
**Solution:** Ensure the redirect URI in your app exactly matches what's configured in Google/Facebook console, including trailing slashes.

### Issue 2: Facebook returns no email
**Solution:** Email permission is optional. Handle cases where email is null by using Facebook ID as fallback.

### Issue 3: Google button not rendering
**Solution:** Ensure Google script loads before rendering. Add `async defer` to script tag and check `window.google` exists.

### Issue 4: CORS errors
**Solution:** Configure CORS in backend to allow your frontend origin and credentials.

### Issue 5: Token verification fails
**Solution:** Check client IDs match between frontend and backend. Verify tokens haven't expired.

---

## Additional Resources

- [Google Identity Services Documentation](https://developers.google.com/identity/gsi/web)
- [Facebook Login Documentation](https://developers.facebook.com/docs/facebook-login/web)
- [OAuth 2.0 Best Practices](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-security-topics)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)

---

## Support

If you encounter issues:
1. Check browser console for errors
2. Verify environment variables are loaded
3. Check network tab for API responses
4. Ensure OAuth apps are properly configured
5. Review server logs for backend errors

---

**Last Updated:** December 2025
