# LunaEase Backend

This app now has a small Node.js backend that saves:

- profile name
- cycle settings
- daily check-ins
- progress summary data
- activity history
- game and relief activity events

## Run locally

From this folder:

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

The backend writes data to:

```text
data/db.json
```

## API

- `GET /api/state`
- `PUT /api/state`
- `GET /api/activities`
- `POST /api/activities`

The browser app still works offline/local-only if the backend is not running, but server history only saves while the backend is running.
