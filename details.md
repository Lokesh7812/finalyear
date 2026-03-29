# Teclanc AI - Project Details & Setup Instructions

Welcome to the Teclanc AI application! This document provides all the necessary instructions on how to set up, run the project, and interact with the database.

## 🚀 How to Run the Project

The application is built using a modern full-stack Node.js environment (Express backend + Vite React frontend).

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Step 1: Install Dependencies
Open your terminal in the root directory (`teclanc.ai-main`) and run:
```bash
npm install
```

### Step 2: Start the Development Server
To run both the backend server and the frontend client simultaneously in development mode, run:
```bash
npm run dev
```

### Step 3: Access the Application
Once the server starts, it will output a message like `[express] serving on port 5000`. 
Open your browser and navigate to:
**http://localhost:5000**

---

## 🗄️ How to View the Database

This project uses an **SQLite** database managed with **Drizzle ORM**. The database file is stored locally in your project at `data/teclanc.db`. 

We have provided a few built-in commands to easily view and manage your database data.

### Method 1: Drizzle Studio (Recommended - Web Interface)
Drizzle ORM comes with a built-in interactive visual database explorer called Drizzle Studio.
To launch it, open a *new terminal window* in the project root and run:
```bash
npm run db:studio
```
This will start a local studio server. Follow the link printed in your terminal (usually `https://local.drizzle.studio`) to view, add, edit, or delete data through a user-friendly web UI.

### Method 2: Command Line View
If you want to quickly dump or view the contents of the database directly in your terminal without opening a browser, run:
```bash
npm run db:view
```
This runs a custom script (`script/view-db.ts`) that fetches and displays the database contents in the console.

### Method 3: Third-party SQLite Viewers
Since the database is a standard SQLite file, you can also view it using external tools:
1. Locate the file: `data/teclanc.db`
2. Open it with any SQLite-compatible viewer such as:
   - [DB Browser for SQLite](https://sqlitebrowser.org/)
   - VS Code Extensions like "SQLite Viewer" or "SQLite"

---

## 🛠️ Other Useful Commands

- `npm run build`: Compiles the typescript code and builds the production bundle for the frontend client.
- `npm run start`: Runs the built production application.
- `npm run db:push`: Pushes schema changes (from `server/schema.ts`) to the SQLite database. Note: use this if you change the structure of your database tables!
