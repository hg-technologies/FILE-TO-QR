import express from "express";
import multer from "multer";
import QRCode from "qrcode";
import { nanoid } from "nanoid";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Temporary in-memory database
const files = {};

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Static folders
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Multer storage setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },

  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

// Home page
app.get("/", (req, res) => {
  res.render("upload");
});

// Upload file and generate QR
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send("No file uploaded");
    }

    const fileId = nanoid(8);
    const downloadUrl = `${BASE_URL}/file/${fileId}`;
    const qrCodeImage = await QRCode.toDataURL(downloadUrl);

    files[fileId] = {
      id: fileId,
      originalName: req.file.originalname,
      fileName: req.file.filename,
      path: req.file.path,
      downloadUrl,
      qrCodeImage,
      uploadedAt: new Date(),
      downloadCount: 0,
    };

    res.render("success", {
      file: files[fileId],
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Something went wrong while uploading file");
  }
});

// QR scan page
app.get("/file/:id", (req, res) => {
  const { id } = req.params;
  const file = files[id];

  if (!file) {
    return res.status(404).send("File not found or expired");
  }

  res.render("download", {
    file,
  });
});

// Actual file download
app.get("/download/:id", (req, res) => {
  const { id } = req.params;
  const file = files[id];

  if (!file) {
    return res.status(404).send("File not found");
  }

  file.downloadCount += 1;

  const filePath = path.join(__dirname, "uploads", file.fileName);

  res.download(filePath, file.originalName);
});

app.listen(PORT, () => {
  console.log(`Server running on ${BASE_URL}`);
});