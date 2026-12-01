import express from "express";
import cors from "cors";
import mysql from "mysql2/promise";

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: "localhost",
  port: 3306,
  user: "root",
  password: "",
  database: "notes_app",
});

const noteCategories = ["PERSONAL", "SCHOOL", "WORK"];

const isValidCategory = (category) =>
  typeof category === "string" && noteCategories.includes(category);

const validateNotePayload = ({ content, important, completed, category }) => {
  return (
    typeof content === "string" &&
    typeof important === "boolean" &&
    typeof completed === "boolean" &&
    isValidCategory(category)
  );
};

// MySQL renvoie 0/1 : on les convertit en true/false pour le frontend
const toNote = (row) => ({
  ...row,
  important: Boolean(row.important),
  completed: Boolean(row.completed),
});

app.get("/notes", async (req, res) => {
  try {
    const { category } = req.query;

    if (category && !isValidCategory(category)) {
      return res.status(400).json({ error: "Catégorie invalide" });
    }

    const query = category
      ? "SELECT * FROM notes WHERE category = ?"
      : "SELECT * FROM notes";
    const values = category ? [category] : [];

    const [rows] = await pool.query(query, values);
    res.json(rows.map(toNote));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.get("/notes/:id", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM notes WHERE id = ?", [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Note not found" });
    }

    res.json(toNote(rows[0]));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.post("/notes", async (req, res) => {
  const { content, important = false, completed = false, category } = req.body ?? {};

  if (!validateNotePayload({ content, important, completed, category })) {
    return res.status(400).json({ error: "Données invalides" });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO notes (content, important, completed, category, user_id) VALUES (?, ?, ?, ?, ?)",
      [content, important, completed, category, 1]
    );
    res.status(201).json({ id: result.insertId, content, important, completed, category });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.put("/notes/:id", async (req, res) => {
  const { content, important, completed = false, category } = req.body ?? {};

  if (!validateNotePayload({ content, important, completed, category })) {
    return res.status(400).json({ error: "Données invalides" });
  }

  try {
    const [result] = await pool.query(
      "UPDATE notes SET content = ?, important = ?, completed = ?, category = ? WHERE id = ?",
      [content, important, completed, category, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json({ id: Number(req.params.id), content, important, completed, category });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.delete("/notes/:id", async (req, res) => {
  try {
    const [result] = await pool.query("DELETE FROM notes WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json({ id: Number(req.params.id) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});