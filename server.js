// 1. Ladda konfiguration från .env
require('dotenv').config();

// 2. Importera verktygen vi installerat
const express = require('express');
const mysql = require('mysql');
const bcrypt = require('bcrypt');       
const jwt = require('jsonwebtoken');    

// 3. Skapa själva server-appen
const app = express();
const port = 5000;

// Gör att servern fattar JSON
app.use(express.json());

// Säger åt servern att dela ut alla filer som ligger i mappen 'public'
app.use(express.static('public'));

// 4. Ställ in kopplingen till din MySQL-databas
const con = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// 5. Försök koppla upp mot databasen
con.connect(function(err) {
    if (err) {
        console.error("Kunde inte ansluta: " + err.message);
        return;
    }
    console.log("Connected to database!");
});

// --- MIDDLEWARE (DÖRRVAKT FÖR NIVÅ 3) ---
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.status(401).json({ error: "Token saknas." });

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: "Ogiltig token." });
        req.user = user;
        next();
    });
}

// --- ROUTES ---

// Hämta API dokumentation (Flyttad till /api för att spelet ska ta över startsidan)
app.get('/api', (req, res) => {
    res.send(`
        <h1>API Dokumentation</h1>
        <ul>
            <li><strong>🔐 GET /users</strong> - Hämta alla användare</li>
            <li><strong>🔐 GET /users/:id</strong> - Hämta en specifik användare</li>
            <li><strong>POST /users</strong> - Skapa en användare</li>
            <li><strong>🔐 PUT /users/:id</strong> - Uppdatera ett användarnamn</li>
            <li><strong>POST /login</strong> - Logga in</li>
        </ul>
    `);
});

// Hämta ALLA användare (Skyddad)
app.get('/users', authenticateToken, (req, res) => {
    const sql = "SELECT id, username FROM users";
    con.query(sql, function(err, results) {
        if (err) return res.status(500).json({ error: "Kunde inte hämta data" });
        res.json(results);
    });
});

// Hämta EN användare via ID (Skyddad)
app.get('/users/:id', authenticateToken, (req, res) => {
    const userId = req.params.id;
    const sql = "SELECT id, username FROM users WHERE id = ?";
    con.query(sql, [userId], function(err, result) {
        if (err) return res.status(500).json({ error: "Kunde inte hämta användaren" });
        if (result.length === 0) return res.status(404).json({ message: "Användaren finns inte" });
        res.json(result[0]);
    });
});

// SKAPA användare (Öppen)
app.post('/users', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Username och password krävs." });

    const hashedPassword = await bcrypt.hash(password, 10);
    const sql = "INSERT INTO users (username, password) VALUES (?, ?)";
    
    con.query(sql, [username, hashedPassword], function(err, result) {
        if (err) return res.status(500).json({ error: "Kunde inte skapa användaren" });
        res.status(201).json({ message: "Användare skapad!", id: result.insertId });
    });
});

// UPPDATERA användare (Skyddad)
app.put('/users/:id', authenticateToken, (req, res) => {
    const userId = req.params.id;
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: "Nytt användarnamn krävs." });

    const sql = "UPDATE users SET username = ? WHERE id = ?";
    con.query(sql, [username, userId], function(err, result) {
        if (err) return res.status(500).json({ error: "Kunde inte uppdatera databasen" });
        if (result.affectedRows === 0) return res.status(404).json({ error: "Användaren hittades inte" });
        res.status(200).json({ message: "Användaren uppdaterades", id: userId, username: username });
    });
});

// INLOGGNING (Öppen)
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Username och password krävs." });

    const sql = "SELECT * FROM users WHERE username = ?";
    con.query(sql, [username], async function(err, results) {
        if (err) return res.status(500).json({ error: "Databasfel." });
        if (results.length === 0) return res.status(401).json({ error: "Fel inloggningsuppgifter." });

        const user = results[0];
        const match = await bcrypt.compare(password, user.password);
        
        if (!match) return res.status(401).json({ error: "Fel inloggningsuppgifter." });

        const token = jwt.sign(
            { id: user.id, username: user.username }, 
            process.env.JWT_SECRET, 
            { expiresIn: '1h' } 
        );

        res.status(200).json({
            message: "Inloggning lyckades!",
            token: token,
            user: { id: user.id, username: user.username }
        });
    });
});

// 6. Starta servern och lyssna på port 5000
app.listen(port, () => {
    console.log(`Servern körs! Testa den här: http://localhost:${port}`);
});