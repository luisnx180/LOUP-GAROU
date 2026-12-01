# LOUP GAROU ONLINE V4

## What's changed
- Room creation is protected by a server-side access key. Default: `Lmexici180`. Set `ROOM_CREATION_CODE` in the hosting environment to change it.
- Room/player identities are retained in the browser and can resume after refresh, closing the tab, or a temporary disconnect.
- A disconnect no longer removes a player or closes the room.
- The narrator can start a fresh game with the same players and the exact same role counts, shuffled randomly again, or end the active game while keeping the room and roster.
- `Villageois` is displayed as `SV`; the basic `Loup-Garou` role is displayed as `Loup`.
- Updated the visual theme to a restrained nocturne palette and replaced emoji role marks with typographic sigils and custom framed role-card styling.

## Run
Node.js 18+:
```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Deploy
Use a Node.js host with WebSocket/Socket.IO support. Configure `ROOM_CREATION_CODE` if you want a creation key other than the default.

## Persistence note
Room state remains on the server while users refresh, leave the page, or temporarily disconnect. This version stores active rooms in server memory, so restarting/redeploying the Node.js process will clear active rooms. Browser reconnect credentials are stored in localStorage; clearing browser data will prevent automatic resume.


## V4.1 — Individual role reveal
- After the narrator starts or reshuffles a game, each player receives a sealed-envelope screen instead of seeing their role immediately.
- Each player must press **كشف بطاقتي** to reveal only their own role.
- The envelope uses an antique parchment / wax-seal visual treatment.
- The revealed role card displays the narrator's name.
- A player's reveal state is retained for the active server session; if they refresh after revealing, their own role is restored. If they have not revealed yet, the sealed envelope returns.
- Replaced the top-right status text and green status dot with an Instagram icon and the `luisnx__0` profile link.
