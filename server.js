const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const rootDir = __dirname;
const dataDir = path.join(rootDir, "data");
const dbPath = path.join(dataDir, "db.json");

const defaultDb = {
  state: {
    profileName: "Paula",
    selectedMood: "steady",
    checkins: {},
    settings: {
      lastStart: "",
      cycleLength: 28,
      periodLength: 5,
    },
  },
  activities: [],
};

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

async function ensureDb() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    await fs.access(dbPath);
  } catch {
    await writeDb(defaultDb);
  }
}

async function readDb() {
  await ensureDb();
  const raw = await fs.readFile(dbPath, "utf8");
  return { ...defaultDb, ...JSON.parse(raw) };
}

async function writeDb(db) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2));
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  response.end(JSON.stringify(value));
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function addActivity(db, activity) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type: activity.type || "activity",
    message: activity.message || "Activity saved",
    meta: activity.meta || {},
    createdAt: activity.createdAt || new Date().toISOString(),
  };
  db.activities = [entry, ...(db.activities || [])].slice(0, 200);
  return entry;
}

async function handleApi(request, response, url) {
  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  const db = await readDb();

  if (url.pathname === "/api/state" && request.method === "GET") {
    sendJson(response, 200, db);
    return;
  }

  if (url.pathname === "/api/state" && request.method === "PUT") {
    const body = await readBody(request);
    db.state = { ...defaultDb.state, ...(body.state || body) };
    await writeDb(db);
    sendJson(response, 200, db);
    return;
  }

  if (url.pathname === "/api/activities" && request.method === "GET") {
    sendJson(response, 200, { activities: db.activities || [] });
    return;
  }

  if (url.pathname === "/api/activities" && request.method === "POST") {
    const body = await readBody(request);
    const entry = addActivity(db, body);
    await writeDb(db);
    sendJson(response, 201, entry);
    return;
  }

  sendError(response, 404, "API route not found");
}

async function serveStatic(request, response, url) {
  const requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = path.normalize(path.join(rootDir, requestedPath));

  if (!filePath.startsWith(rootDir) || filePath.includes(`${path.sep}data${path.sep}`)) {
    sendError(response, 403, "Forbidden");
    return;
  }

  try {
    const file = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    response.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    response.end(file);
  } catch {
    sendError(response, 404, "File not found");
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }
    await serveStatic(request, response, url);
  } catch (error) {
    sendError(response, 500, error.message || "Server error");
  }
});

server.listen(port, host, () => {
  console.log(`LunaEase backend running at http://${host}:${port}`);
});
