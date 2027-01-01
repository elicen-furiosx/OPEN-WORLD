# APEX OVERLAND 4x4 — Termux APK Build Kit

## Fastest Way (Free GitHub Actions Cloud Build — No Android SDK on Phone)
1. Unzip inside Termux:
   ```bash
   pkg install -y unzip git
   unzip ~/storage/downloads/apex_overland_apk_kit.zip -d ~/apex-overland
   cd ~/apex-overland
   ```
2. Push to a new GitHub repository:
   ```bash
   git init && git branch -M main
   git add . && git commit -m "APEX OVERLAND 4x4 APK kit"
   git remote add origin https://github.com/<YOUR_USER>/<YOUR_REPO>.git
   git push -u origin main
   ```
3. Open your GitHub repo -> **Actions** tab -> wait ~2 min -> download **`apex-overland-4x4-apk`** -> install **`app-debug.apk`**.

## Alternative (Zero Git — PWABuilder)
Host `www/` on GitHub Pages, paste the URL into https://www.pwabuilder.com, and click **Package for Stores -> Android**.

## Native Godot 4 Upgrade (PC)
Open `godot_project/project.godot` in Godot 4.x to attach Jolt Physics / Terrain3D on top of `apex_overland_4x4.glb`.
