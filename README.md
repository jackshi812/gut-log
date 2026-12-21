# Gut Log

Personal tracker for meals, drinks, and stomach episodes. Built as an iPhone home-screen web app (PWA): works offline, and all data stays on the phone (IndexedDB).

## What it logs
- **Ate / Drank**: items with remembered "what's in it" tags (dairy, caffeine, carbonated…) plus per-entry "how you had it" tags (empty stomach, large/fast, eating out, late night)
- **Stomach issue**: type, severity 1–5, Bristol stool type, duration
- **Evening check-in**: Good/Meh/Bad, sleep, stress, meds
- **Water**: glasses per day

## Develop
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # logic + database tests
npm run build    # production build in dist/ (with service worker)
npm run icons    # regenerate icons in public/
```

## Backup
Settings → Export backup creates a JSON file through the iOS share sheet. Restore replaces all data with a backup file.

## Reminder
Web apps can't schedule notifications on iPhone. Use a Shortcuts automation instead: Time of Day 9 PM → Open App → Gut Log. Full steps are in the Settings screen.
