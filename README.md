# Family Wi-Fi QR Generator

A beautiful, responsive web application for generating stylish Wi-Fi QR code connection sheets. Print it out, stick it on the wall, and let your guests connect instantly.

---

## 🚀 Running the Project

The project is structured with a Node.js production server (`server.js`) that hosts the built Vite application.

### Windows (PowerShell Workaround)
If you run into the Windows script execution policy error:
> *File C:\Program Files\nodejs\npm.ps1 cannot be loaded because running scripts is disabled on this system.*

You can bypass this restriction by calling the Windows Command version of `npm` (`npm.cmd`):

1. **Build the production assets:**
   ```powershell
   npm.cmd run build
   ```
2. **Start the Node.js server:**
   ```powershell
   npm.cmd start
   ```
   *Or build and start in one command:*
   ```powershell
   npm.cmd run serve
   ```

---

### macOS / Linux / Git Bash
On other platforms or shell environments, run the standard npm commands:

1. **Build and start the server:**
   ```bash
   npm run serve
   ```
2. **Or start in development mode:**
   ```bash
   npm run dev
   ```

---

## 🛠️ VS Code Integration

We have preconfigured launch tasks for Visual Studio Code in `.vscode/tasks.json` and `.vscode/launch.json`. 

- To run and debug the app, simply press **`F5`** (or go to **Run and Debug** > **Launch Chrome against localhost**).
- On Windows, VS Code is configured to automatically use `npm.cmd run serve` to ensure it bypasses PowerShell execution restrictions seamlessly.
