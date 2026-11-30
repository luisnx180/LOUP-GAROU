# LOUP GAROU ONLINE V2

## Features
- Site title: **LOUP GAROU**, with small `luisnxx` signature.
- Host creates a private room and sets player count.
- Players join by room code or QR scan.
- Host selects role quantities from Village, Wolves, Independents, and Special categories.
- Duplicate roles from the submitted categories are listed once.
- Server-side random assignment; players receive only their own role.
- Wolf-role players receive the names of their fellow wolves.
- Host receives the complete private assignment list.

## Run
Requires Node.js 18+:
```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Deploy
Use a Node.js host supporting WebSockets/Socket.IO. After deployment to a public HTTPS URL, the room QR code opens the site with the room code prefilled.

## Current scope
This is the role-distribution version only: no night/day automation, role abilities, voting, or persistent database yet. Rooms are stored in memory and are cleared when the server restarts. QR libraries load from CDNs.

## V3 card update
- Enhanced secret-role card styling with a gothic frame and ornamental details.
- Host's final distribution is displayed as individual player/role cards.
- Each player still receives only their own role card; wolf teammates are shown only to wolf-aligned roles.
