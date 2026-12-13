# Stovetop

A cooking app: save recipes from any link, plan your week, get a grocery list that builds
itself, and cook step by step with timers. Every feature is free. It saves everything on
your phone, so it works offline.

## Run it

```
cd cooking
npm start          # http://localhost:8080
npm test           # parser tests
```

No dependencies. Node 18 or newer.

## What's in it

- **Import from a link.** The server fetches the page and reads the schema.org `Recipe`
  data that recipe sites publish for Google, so ads and stories never come through.
  You check the result before it's saved.
- **Paste text.** For sites with no recipe data: paste the recipe (or the page source)
  and it finds the ingredients and steps.
- **Recipe page.** Scale servings (fractions stay readable: ⅜ tsp, not 0.375), tick off
  ingredients, and tap any time in a step ("simmer 30 minutes") to start a timer.
- **Cook mode.** One big step at a time, swipe or use the arrow keys, keeps the screen on, and shows
  the amounts for the ingredients that step uses.
- **Timers.** More than one can run at once, and they keep going while you move around the app. They beep, vibrate and send a
  notification when done.
- **Meal plan.** A week view: add recipes to days at any serving size.
- **Grocery list.** Built from the week's plan: adds up matching items (1 cup + 2 tbsp milk →
  1⅛ cups), rounds whole items up, groups by aisle, and keeps items you typed yourself.
- **Offline + installable.** Service worker and manifest; "Add to Home Screen" on
  iPhone, "Install app" on Android. On Android you can share a link from Chrome straight into the app.
- **Backup.** Export and import all your data as a JSON file in Settings.

## Files

| File | What it does |
|---|---|
| `js/parse.js` | Ingredient parsing, scaling, unit maths, aisles, timer detection, recipe import. No DOM, so it runs in the browser and in Node. |
| `js/store.js` | Saves data on the device in IndexedDB. Records carry `updatedAt` and deletions keep a marker, ready for sync. |
| `js/app.js` | Screens, sheets, timers, cook mode. |
| `server.js` | Serves the app plus `/api/import?url=`. Blocks private network addresses. |
| `sw.js` | Offline cache. |

## Next

- Login and sync between devices (Supabase free tier), keeping offline-first.
