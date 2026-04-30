const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Inicializar base de datos
const db = new sqlite3.Database(':memory:', (err) => {
  if (err) console.error(err);
  else console.log('Base de datos conectada');
});

// Crear tablas
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS psicologa (
    id INTEGER PRIMARY KEY,
    usuario TEXT UNIQUE,
    contraseña TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS niños (
    id INTEGER PRIMARY KEY,
    nombre TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tareas (
    id INTEGER PRIMARY KEY,
    niño_id INTEGER,
    titulo TEXT,
    descripcion TEXT,
    completada INTEGER DEFAULT 0,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_completada DATETIME,
    FOREIGN KEY(niño_id) REFERENCES niños(id)
  )`);

  db.run(`INSERT OR IGNORE INTO psicologa (id, usuario, contraseña) VALUES (1, 'psicologa', 'psicologa123')`);

  for (let i = 1; i <= 10; i++) {
    db.run(`INSERT OR IGNORE INTO niños (id, nombre) VALUES (${i}, 'Niño ${i}')`);
  }
});

// RUTAS API

app.post('/api/login', (req, res) => {
  const { usuario, contraseña } = req.body;
  db.get(`SELECT * FROM psicologa WHERE usuario = ? AND contraseña = ?`, [usuario, contraseña], (err, row) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else if (row) {
      res.json({ success: true, message: 'Login exitoso' });
    } else {
      res.json({ success: false, error: 'Usuario o contraseña incorrectos' });
    }
  });
});

app.get('/api/niños', (req, res) => {
  db.all(`SELECT * FROM niños`, (err, rows) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else {
      res.json({ success: true, data: rows });
    }
  });
});

app.get('/api/tareas/:niño_id', (req, res) => {
  const niño_id = req.params.niño_id;
  db.all(`SELECT * FROM tareas WHERE niño_id = ? ORDER BY fecha_creacion DESC`, [niño_id], (err, rows) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else {
      res.json({ success: true, data: rows });
    }
  });
});

app.post('/api/tareas', (req, res) => {
  const { niño_id, titulo, descripcion } = req.body;
  db.run(`INSERT INTO tareas (niño_id, titulo, descripcion) VALUES (?, ?, ?)`, 
    [niño_id, titulo, descripcion], 
    (err) => {
      if (err) {
        res.json({ success: false, error: err.message });
      } else {
        res.json({ success: true, message: 'Tarea creada' });
      }
    }
  );
});

app.put('/api/tareas/:id/completar', (req, res) => {
  const id = req.params.id;
  db.run(`UPDATE tareas SET completada = 1, fecha_completada = CURRENT_TIMESTAMP WHERE id = ?`, [id], (err) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else {
      res.json({ success: true, message: 'Tarea marcada como completada' });
    }
  });
});

app.delete('/api/tareas/:id', (req, res) => {
  const id = req.params.id;
  db.run(`DELETE FROM tareas WHERE id = ?`, [id], (err) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else {
      res.json({ success: true, message: 'Tarea eliminada' });
    }
  });
});

app.get('/api/historial/:niño_id', (req, res) => {
  const niño_id = req.params.niño_id;
  db.all(`SELECT * FROM tareas WHERE niño_id = ? AND completada = 1 ORDER BY fecha_completada DESC`, [niño_id], (err, rows) => {
    if (err) {
      res.json({ success: false, error: err.message });
    } else {
      res.json({ success: true, data: rows });
    }
  });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
