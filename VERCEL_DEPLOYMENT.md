# Deploying AgriConnect to Vercel & the Cloud

This guide explains how to publish AgriConnect so anyone can access it online via **Vercel**.

---

## 🌟 Quick Overview

AgriConnect has two parts:
1. **Frontend (React)**: User interface for Farmers, Traders, and Admins.
2. **Backend (FastAPI / Python)**: API, database storage, and real-time bidding scheduler.

Because **Vercel** is the world's leading platform for React frontends, the recommended, free, and standard setup is:
- **Frontend hosted on Vercel** (Free, instant global CDN, automatic updates from GitHub).
- **Backend hosted on Render.com or Railway** (Free, persistent Python server with background timers).

---

## 🚀 Option 1: Deploy Frontend on Vercel + Backend on Render (Recommended, Free)

### Step 1: Deploy Backend on Render.com (Takes 3 minutes)
1. Push your project to **GitHub**.
2. Go to [https://render.com](https://render.com) and sign in with GitHub.
3. Click **New +** -> **Web Service**.
4. Select your GitHub repository (`Farm-connect-main`).
5. Fill in the service settings:
   - **Name**: `agriconnect-backend`
   - **Root Directory**: `Farm-connect-main/backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn server:app --host 0.0.0.0 --port $PORT`
   - **Instance Type**: `Free`
6. Click **Create Web Service**.
7. Once deployed, Render gives you a live URL, for example:  
   `https://agriconnect-backend.onrender.com`

---

### Step 2: Deploy Frontend on Vercel (Takes 2 minutes)
1. Go to [https://vercel.com](https://vercel.com) and log in with GitHub.
2. Click **Add New...** -> **Project**.
3. Select your `Farm-connect-main` repository.
4. In the configuration screen:
   - **Framework Preset**: `Create React App`
   - **Root Directory**: Leave as `./` (or select `Farm-connect-main/frontend`)
   - Expand **Environment Variables**:
     - **Key**: `REACT_APP_BACKEND_URL`
     - **Value**: Your Render backend URL (e.g. `https://agriconnect-backend.onrender.com`)
5. Click **Deploy**.
6. Done! Vercel will give you a domain like:  
   `https://agriconnect.vercel.app`

Your app is now live on the internet! Anyone on mobile or desktop can use it.

---

## 🛠️ Option 2: Full Docker Deployment (Render / Railway / DigitalOcean / AWS)

If you prefer to publish both frontend and backend together in a single container on a single port (no separate services):

1. A `Dockerfile` is included in this repository.
2. On **Render.com** or **Railway.app**, choose **Deploy from Dockerfile**.
3. It compiles the React UI and starts FastAPI on port 8000.
4. FastAPI serves both the API endpoints at `/api` and the React frontend at `/`.

---

## 🔒 Cloud Database Setup (Optional but Recommended for Production)

By default, AgriConnect uses a local JSON store for development. For a published app, connect to a free cloud MongoDB:
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a free cluster (M0 Free tier).
2. Get your connection string: `mongodb+srv://<username>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority`
3. In your backend environment variables (on Render or Railway), add:
   - `MONGO_URL` = `your_mongodb_atlas_connection_string`
   - `DB_NAME` = `agriconnect`

---

## 💻 Local Testing of Published Build

Before deploying to Vercel, you can test the production build locally:
1. Double-click `publish.bat` to compile the optimized React frontend.
2. Double-click `start-app.bat` to launch the unified production server on `http://localhost:8000`.
