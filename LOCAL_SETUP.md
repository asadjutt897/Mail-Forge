# ColdReach - Local Windows Setup Guide

## Prerequisites

Before you begin, you need to install the following on your Windows computer:

### 1. Install Node.js
1. Go to https://nodejs.org/
2. Download the **LTS version** (recommended)
3. Run the installer and follow the prompts
4. Restart your computer after installation

### 2. Install PostgreSQL (Database)
1. Go to https://www.postgresql.org/download/windows/
2. Download and run the installer
3. During installation:
   - Remember the password you set for the postgres user
   - Keep the default port (5432)
4. After installation, open **pgAdmin** (installed with PostgreSQL)
5. Create a new database called `coldreach`

## Quick Setup (Using Scripts)

### Step 1: Download the Project
1. Click the three dots menu in Replit
2. Select "Download as zip"
3. Extract the zip file to a folder on your computer (e.g., `C:\ColdReach`)

### Step 2: First Time Setup
1. Double-click **install.bat**
2. Follow the prompts
3. When asked, edit the `.env` file and replace `YOUR_PASSWORD` with your PostgreSQL password

### Step 3: Start the Application
Double-click **start.bat** - your browser will open automatically!

### Step 4: Stop the Application
Double-click **stop.bat** to shut down the server.

---

## Manual Setup (Alternative)

If the scripts don't work, follow these manual steps:

### Step 1: Open Command Prompt
1. Press `Windows + R`
2. Type `cmd` and press Enter
3. Navigate to your project folder:
   ```
   cd C:\ColdReach
   ```

### Step 2: Install Dependencies
Run this command:
```
npm install
```

### Step 3: Set Up Environment Variables
Create a file called `.env` in the project folder with this content:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/coldreach
SESSION_SECRET=your-secret-key-here-make-it-long-and-random
NODE_ENV=production
PORT=5000
```
Replace `YOUR_PASSWORD` with your PostgreSQL password.

### Step 4: Set Up the Database
Run this command to create the database tables:
```
npm run db:push
```

### Step 5: Build the Application
```
npm run build
```

### Step 6: Start the Application
```
npm start
```

The app will be available at: **http://localhost:5000**

## Stopping the Application (Manual)

Press `Ctrl + C` in the command prompt window to stop the app.

## Troubleshooting

### "npm is not recognized"
- Restart your computer after installing Node.js
- Or add Node.js to your PATH manually

### Database connection error
- Make sure PostgreSQL is running (check Windows Services)
- Verify your password in the .env file
- Make sure the `coldreach` database exists

### Port 5000 already in use
- Change the PORT in .env to another number (e.g., 3000)
- Access the app at http://localhost:YOUR_PORT

## Updating the Application

1. Download the new version from Replit
2. Extract to the same folder (replace files)
3. Run `npm install` again
4. Run `npm run build`
5. Start the app with `npm start`
