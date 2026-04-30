const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// CORS Headers
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Inicializar base de datos
const db = new sqlite3.Database(':memory:', (err) => {
  if (err) {
    console.error('Error conectando BD:', err);
  } else {
    console.log('✓ Base de datos conectada');
  }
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

  // Lista de niños con nombres reales
  const niños = [
    'Luis',
    'María',
    'Niño 3',
    'Niño 4',
    'Niño 5',
    'Niño 6',
    'Niño 7',
    'Niño 8',
    'Niño 9',
    'Niño 10'
  ];

  niños.forEach((nombre, index) => {
    db.run(`INSERT OR IGNORE INTO niños (id, nombre) VALUES (${index + 1}, '${nombre}')`);
  });

  console.log('✓ Tablas creadas correctamente');
});

// RUTAS API

app.post('/api/login', (req, res) => {
  try {
    const { usuario, contraseña } = req.body;
    
    if (!usuario || !contraseña) {
      return res.status(400).json({ success: false, error: 'Usuario y contraseña requeridos' });
    }

    db.get(`SELECT * FROM psicologa WHERE usuario = ? AND contraseña = ?`, [usuario, contraseña], (err, row) => {
      if (err) {
        console.error('Error en login:', err);
        res.status(500).json({ success: false, error: 'Error del servidor' });
      } else if (row) {
        res.json({ success: true, message: 'Login exitoso' });
      } else {
        res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos' });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: 'Error del servidor' });
  }
});

app.get('/api/niños', (req, res) => {
  try {
    db.all(`SELECT * FROM niños`, (err, rows) => {
      if (err) {
        console.error('Error:', err);
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, data: rows });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/tareas/:niño_id', (req, res) => {
  try {
    const niño_id = req.params.niño_id;
    db.all(`SELECT * FROM tareas WHERE niño_id = ? ORDER BY fecha_creacion DESC`, [niño_id], (err, rows) => {
      if (err) {
        console.error('Error:', err);
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, data: rows || [] });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/tareas', (req, res) => {
  try {
    const { niño_id, titulo, descripcion } = req.body;
    
    if (!niño_id || !titulo) {
      return res.status(400).json({ success: false, error: 'Campos requeridos' });
    }

    db.run(`INSERT INTO tareas (niño_id, titulo, descripcion) VALUES (?, ?, ?)`, 
      [niño_id, titulo, descripcion || ''], 
      function(err) {
        if (err) {
          console.error('Error:', err);
          res.status(500).json({ success: false, error: err.message });
        } else {
          res.json({ success: true, message: 'Tarea creada', id: this.lastID });
        }
      }
    );
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/tareas/:id/completar', (req, res) => {
  try {
    const id = req.params.id;
    db.run(`UPDATE tareas SET completada = 1, fecha_completada = CURRENT_TIMESTAMP WHERE id = ?`, [id], (err) => {
      if (err) {
        console.error('Error:', err);
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, message: 'Tarea marcada como completada' });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/tareas/:id', (req, res) => {
  try {
    const id = req.params.id;
    db.run(`DELETE FROM tareas WHERE id = ?`, [id], (err) => {
      if (err) {
        console.error('Error:', err);
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, message: 'Tarea eliminada' });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/historial/:niño_id', (req, res) => {
  try {
    const niño_id = req.params.niño_id;
    db.all(`SELECT * FROM tareas WHERE niño_id = ? AND completada = 1 ORDER BY fecha_completada DESC`, [niño_id], (err, rows) => {
      if (err) {
        console.error('Error:', err);
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, data: rows || [] });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Ruta no encontrada' });
});

app.listen(PORT, () => {
  console.log(`✓ Servidor corriendo en puerto ${PORT}`);
  console.log(`✓ Abre http://localhost:${PORT}`);
});
