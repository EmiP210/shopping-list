# Shopping List

A shopping list for people who shop at more than one store. It runs in a web browser, installs on a phone like an app, and works without a connection.

**[Open the app](https://emip210.github.io/shopping-list/)**

## What it does

- Keeps one list of everything you need, sorted alphabetically.
- Tags each item with the stores that carry it, and marks the ones you prefer.
- Shows a separate list for each store, grouped by department, with a star on preferred items. The app guesses each department from the item's name, and you can change it. A switch shows either everything the store carries or only the items you prefer to buy there.
- Adds a whole list at once from pasted text.
- Removes an item from every list when you check it off, with a few seconds to undo.
- Holds an optional amount for each item, which clears when you add the item to your list again.
- Remembers what you've bought in a "Buy it again" list for each store, with the day you last checked each item off.
- Holds notes on each item, such as brands to buy or avoid.
- Saves everything to a backup file, and loads it back.

## Install it on an Android phone

1. Open the [app](https://emip210.github.io/shopping-list/) in Chrome.
2. Tap the three dots at the top right.
3. Tap **Add to Home screen** or **Install app**, then **Install**.

The app starts empty. Open **Settings** to add your stores.

## Add a list from somewhere else

Tap **Add several items** and paste plain text with one item name on each line:

```
Chicken Thighs
Rice Noodles
Limes
```

- This only adds to your list. It never replaces or removes anything.
- An item already on your list is left as it is. One in "Buy it again" comes back with its notes, stores, and department, but without its old amount.
- Matching ignores capitals and simple plurals, so "Lime" and "Limes" are the same item. Other differences count, so use the same names each time.
- Leave out amounts, such as "2 lb". They would become part of the item's name.
- Bullets, numbering, and tick boxes are removed. Blank lines, lines that start with `#`, and lines that end with a colon are skipped.

## Your data

Your list is saved only on your device. There is no account, and the app does not send your list anywhere. This also means:

- Each device has its own separate list.
- Uninstalling the app or clearing the browser's data can erase your list.

To protect your list or move it to another device, go to **Settings > Save a backup** and keep the file somewhere else. **Settings > Load a backup** replaces everything in the app with what is in the file.

A backup file contains your whole list and all your notes, so don't add one to this project, which is public.

## Get the latest version

1. Open the app while online and wait about 10 seconds.
2. Close it completely, then open it again.

The version number is at the bottom of **Settings**.

## Making changes

The app is plain HTML, CSS, and JavaScript, with nothing to build or install. Open `index.html` in a browser to try it.

| File | What it does |
| --- | --- |
| `index.html` | The page and its windows |
| `styles.css` | Colors and layout |
| `app.js` | Everything the app does, including saving the list |
| `departments.js` | The departments, and the words used to guess them |
| `sw.js` | Keeps a copy of the app on the device for offline use |
| `manifest.webmanifest` | The name and icons used when the app is installed |

When you change any of these files, raise `VERSION` in `sw.js` and `APP_VERSION` in `app.js` to the same new number. Otherwise, devices keep using the copy they already have.

Changes to the `main` branch go live through GitHub Pages, usually within a few minutes.
