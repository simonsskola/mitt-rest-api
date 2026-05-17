// 1. Ladda konfiguration från .env (för databaslösenord etc.)
require('dotenv').config();

// 2. Importera verktygen vi installerat
const express = require('express');
const mysql = require('mysql');
// NYTT: Importerar verktyg för högsta betygskraven
const bcrypt = require('bcrypt');       // För att hasha lösenord (Krav: Nivå 2)
const jwt = require('jsonwebtoken');    // För tidsbegränsad token-inloggning (Krav: Nivå 3)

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
    // Ändrat från res.send(sträng) till res.send(HTML)
    // VARFÖR: För att uppfylla Nivå 1 måste vi ha en dokumentation över API:et på roten. HTML är det tydligaste sättet att presentera detta på.
    res.send(`
        <h1>API Dokumentation</h1>
        <ul>
            <li><strong>GET /users</strong> - Hämta alla användare</li>
            <li><strong>GET /users/:id</strong> - Hämta en specifik användare</li>
            <li><strong>POST /users</strong> - Skapa en användare (kräver 'username' och 'password' i JSON)</li>
            <li><strong>PUT /users/:id</strong> - Uppdatera ett användarnamn (kräver 'username' i JSON)</li>
            <li><strong>POST /login</strong> - Logga in (kräver 'username' och 'password', returnerar en JWT-token)</li>
        </ul>
    `);
});

// Hämta ALLA användare (http://localhost:5000/users)
app.get('/users', (req, res) => {
    // VARFÖR: Ändrade "SELECT *" till "SELECT id, username".
    // Det är logiskt bäst att aldrig hämta upp lösenorden (även om de är hashade) när vi bara ska lista användare. Det minskar risken för dataläckor.
    const sql = "SELECT id, username FROM users";
    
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
    // VARFÖR: Samma säkerhetstänk här, vi utelämnar lösenordet.
    const sql = "SELECT id, username FROM users WHERE id = ?";
    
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

// --- NYA ROUTES FÖR ATT NÅ NIVÅ 1, 2 & 3 ---

// SKAPA objekt: POST-route för att lägga till en ny användare (Nivå 1 & 2)
app.post('/users', async (req, res) => {
    const { username, password } = req.body;

    // Kontrollerar att användaren faktiskt skickat in datan vi behöver
    if (!username || !password) {
        return res.status(400).json({ error: "Du måste ange username och password." });
    }

    // VARFÖR BCRYPT: Krypterar lösenordet innan det sparas. Parametern '10' är antalet "salt rounds", 
    // vilket är den bästa balansen mellan att vara säkert mot hackers och gå snabbt för servern att beräkna.
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const sql = "INSERT INTO users (username, password) VALUES (?, ?)";
    
    con.query(sql, [username, hashedPassword], function(err, result) {
        if (err) {
            return res.status(500).json({ error: "Kunde inte skapa användaren i databasen" });
        }
        
        // Returnerar HTTP-status 201 (Created) och ID:t från den nya databasraden (Krav Nivå 1)
        res.status(201).json({
            message: "Användare skapad!",
            id: result.insertId
        });
    });
});

// UPPDATERA objekt: PUT-route för att ändra en användares namn (Nivå 2)
app.put('/users/:id', (req, res) => {
    const userId = req.params.id;
    const { username } = req.body;

    if (!username) {
        return res.status(400).json({ error: "Ett nytt användarnamn måste skickas med." });
    }

    const sql = "UPDATE users SET username = ? WHERE id = ?";
    
    con.query(sql, [username, userId], function(err, result) {
        if (err) {
            return res.status(500).json({ error: "Kunde inte uppdatera databasen" });
        }
        
        // Om databasen inte ändrade någon rad betyder det att ID:t var fel
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Användaren hittades inte" });
        }

        res.status(200).json({ message: "Användaren uppdaterades framgångsrikt", id: userId, username: username });
    });
});

// INLOGGNING: POST-route för inloggning med JWT (Nivå 3)
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: "Username och password krävs." });
    }

    const sql = "SELECT * FROM users WHERE username = ?";
    
    con.query(sql, [username], async function(err, results) {
        if (err) return res.status(500).json({ error: "Databasfel vid inloggning." });
        
        if (results.length === 0) {
            return res.status(401).json({ error: "Fel användarnamn eller lösenord." });
        }

        const user = results[0];

        // Jämför det inmatade lösenordet med den kryptiska hashen vi sparade i databasen
        const match = await bcrypt.compare(password, user.password);
        
        if (!match) {
            return res.status(401).json({ error: "Fel användarnamn eller lösenord." });
        }

        // VARFÖR JWT: En token gör API:et "stateless" (servern behöver inte minnas vem som är inloggad). 
        // Livslängden är satt till 1 timme. Detta är logiskt och säkert, om någon stjäl nyckeln slutar den fungera snart.
        const token = jwt.sign(
            { id: user.id, username: user.username }, 
            process.env.JWT_SECRET, 
            { expiresIn: '1h' } 
        );

        // Vi skickar tillbaka användarinformation, men INTE lösenordet (Krav Nivå 2 & 3)
        res.status(200).json({
            message: "Inloggning lyckades!",
            token: token,
            user: {
                id: user.id,
                username: user.username
            }
        });
    });
});

// 6. Starta servern och lyssna på port 5000
app.listen(port, () => {
    console.log(`Servern körs! Testa den här: http://localhost:${port}`);
});