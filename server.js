// 1. Ladda konfiguration från .env (för databaslösenord etc.)
require('dotenv').config();

// 2. Importera verktygen vi installerat
const express = require('express');
const mysql = require('mysql');

// 3. Skapa själva server-appen
const app = express();
const port = 5000;

// Gör att servern fattar JSON
app.use(express.json());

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

// --- DINA ROUTES (Här hämtas datan) ---

// Startida (http://localhost:5000)
app.get('/', (req, res) => {
    res.send("Välkommen till mitt API! Gå till /users för att se alla användare.");
});

// Hämta ALLA användare (http://localhost:5000/users)
app.get('/users', (req, res) => {
    const sql = "SELECT * FROM users";
    
    con.query(sql, function(err, results) {
        if (err) {
            console.error("SQL-fel: ", err);
            return res.status(500).json({ error: "Kunde inte hämta data" });
        }
        // Här skickas din tabell (Mario & Luigi) till webbläsaren
        res.json(results);
    });
});

// Hämta EN användare via ID (t.ex. http://localhost:5000/users/1)
app.get('/users/:id', (req, res) => {
    const userId = req.params.id;
    const sql = "SELECT * FROM users WHERE id = ?";
    
    con.query(sql, [userId], function(err, result) {
        if (err) {
            return res.status(500).json({ error: "Kunde inte hämta användaren" });
        }
        if (result.length === 0) {
            return res.status(404).json({ message: "Användaren finns inte" });
        }
        res.json(result[0]);
    });
});

// 6. Starta servern och lyssna på port 5000
app.listen(port, () => {
    console.log(`Servern körs! Testa den här: http://localhost:${port}`);
});