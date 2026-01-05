# ColdReach - Local Windows Setup Guide

## Prerequisites

You only need **ONE thing** installed on your Windows computer:

### Install Node.js
1. Go to https://nodejs.org/
2. Download the **LTS version** (recommended)
3. Run the installer and follow the prompts
4. Restart your computer after installation

That's it! No database installation needed - everything is stored locally in a file.

## Quick Setup (Using Scripts)

### Step 1: Download the Project
1. Click the three dots menu in Replit
2. Select "Download as zip"
3. Extract the zip file to a folder on your computer (e.g., `C:\ColdReach`)

### Step 2: First Time Setup
Double-click **install.bat** and wait for it to complete.

### Step 3: Start the Application
Double-click **start.bat** - your browser will open automatically!

### Step 4: Stop the Application
Double-click **stop.bat** to shut down the server.

---

## Your Data

All your data (leads, campaigns, SMTP settings, etc.) is stored locally in a file called `coldreach.db` in your project folder. No external database or passwords needed!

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
```
npm install
```

### Step 3: Create Environment File
Create a file called `.env` with this content:
```
USE_SQLITE=true
SESSION_SECRET=your-secret-key
NODE_ENV=production
PORT=5000
```

### Step 4: Set Up the Database
```
npx drizzle-kit push --config=drizzle-sqlite.config.ts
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
