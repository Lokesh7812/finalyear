# Database Guide: How to View & Manage Data

## 📂 Database Location
The database file is located at:
`data/teclanc.db`

(The `data` folder is automatically created in the project root).

---

## 🛠️ Method 1: Drizzle Studio (Recommended)
This opens a full graphical interface in your browser where you can view, edit, add, and delete rows.

**Step-by-Step:**
1. Open your terminal.
2. Run the following command:
   ```bash
   npm run db:studio
   ```
3. Your browser will open **https://local.drizzle.studio**.
4. Browse the `users` and `generations` tables.

---

## 💻 Method 2: Terminal Quick View
Use this if you just want to quickly see the list of users and generations in the terminal without opening a browser.

**Step-by-Step:**
1. Open your terminal.
2. Run the following command:
   ```bash
   npm run db:view
   ```
3. A table will be printed in your terminal showing the data.

---

## 🔌 Method 3: VS Code Extension
If you prefer staying inside VS Code.

**Step-by-Step:**
1. Go to the **Extensions** view in VS Code (`Ctrl+Shift+X`).
2. Search for **"SQLite Viewer"** (recommend the one by *Florian Klampfer*).
3. Install it.
4. In your file explorer, find `data/teclanc.db`.
5. Click on the file. It will open a table view directly in your editor.

---

## 🗄️ Troubleshooting
- **"Database not found"**: Ensure you have run the server at least once (`npm run dev`) to initialize the database file.
- **"File locked"**: SQLite files can sometimes be locked if multiple processes are trying to write to them. If you get an error, close other processes using the DB.
