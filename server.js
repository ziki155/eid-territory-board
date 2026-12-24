const express = require("express");
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "CHANGE_THIS_PASSWORD";
const DATA_FILE = path.join(__dirname, "data.json");
const sessions = new Set();

function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return { members: [], anchorX: 499, anchorY: 432, rows: 10, cols: 11 }; }
}
function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function isAdmin(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return !!token && sessions.has(token);
}
function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({error:"관리자 로그인이 필요합니다."});
  next();
}
app.get("/api/state", (req,res) => res.json(readData()));
app.post("/api/login", (req,res) => {
  if (!req.body || req.body.password !== ADMIN_PASSWORD) return res.status(401).json({error:"비밀번호가 올바르지 않습니다."});
  const token = crypto.randomBytes(32).toString("hex");
  sessions.add(token);
  res.json({token});
});
app.post("/api/logout", requireAdmin, (req,res) => {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  sessions.delete(token);
  res.json({ok:true});
});
app.put("/api/state", requireAdmin, (req,res) => {
  const incoming = req.body;
  if (!incoming || !Array.isArray(incoming.members)) return res.status(400).json({error:"잘못된 데이터입니다."});
  const clean = {
    members: incoming.members.slice(0, 300).map((m,i) => ({
      id: String(m.id || crypto.randomUUID()),
      name: String(m.name || "이름 없음").slice(0,40),
      rank: ["R5","R4","R3","R2","R1"].includes(m.rank) ? m.rank : "R1",
      row: Math.max(0, Math.min(9, Number(m.row)||0)),
      col: Math.max(0, Math.min(10, Number(m.col)||0))
    })),
    anchorX: Number(incoming.anchorX) || 499,
    anchorY: Number(incoming.anchorY) || 432,
    rows: 10, cols: 11
  };
  saveData(clean);
  io.emit("state", clean);
  res.json(clean);
});
io.on("connection", socket => {});
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));
server.listen(PORT, () => console.log(`EID website listening on ${PORT}`));