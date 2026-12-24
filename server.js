
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || "123456";
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function readData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return { members: [] };
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

app.get("/api/state", (req, res) => {
  res.json(readData());
});

app.post("/api/login", (req, res) => {
  const password = String(req.body?.password || "").trim();
  res.json({ ok: password === String(PASSWORD).trim() });
});

app.post("/api/state", (req, res) => {
  const auth = req.headers["x-admin-auth"];

  if (auth !== PASSWORD) {
    return res.status(403).json({ error: "관리자 인증 실패" });
  }

  if (!req.body || !Array.isArray(req.body.members)) {
    return res.status(400).json({ error: "잘못된 데이터" });
  }

  saveData(req.body);
  io.emit("state", req.body);
  res.json({ ok: true });
});

io.on("connection", socket => {
  socket.emit("state", readData());
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

server.listen(PORT, () => {
  console.log("EID server running on " + PORT);
});
