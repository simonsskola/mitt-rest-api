// --- 1. INLOGGNINGSLOGIK ---
async function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const messageEl = document.getElementById('message');

    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('token', data.token); // Spara JWT
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('game-screen').style.display = 'block';
            document.getElementById('welcome-text').innerText = 'Välkommen ' + data.user.username + '!';
        } else {
            messageEl.innerText = data.error;
            messageEl.style.color = '#e74c3c';
        }
    } catch (error) {
        messageEl.innerText = "Kunde inte ansluta till servern.";
    }
}

function logout() {
    localStorage.removeItem('token');
    location.reload(); // Laddar om sidan så inloggningsskärmen visas igen
}

// --- 2. SPEL-LOGIK (AIM TRAINER) ---
let score = 0;
let timeLeft = 30;
let gameTimer;
let isPlaying = false;

const target = document.getElementById('target');
const scoreDisplay = document.getElementById('score');
const timeDisplay = document.getElementById('time');
const startBtn = document.getElementById('start-btn');
const arena = document.getElementById('game-arena');

function moveTarget() {
    // Förhindra att måltavlan hamnar utanför arenan
    const maxX = arena.clientWidth - 40;
    const maxY = arena.clientHeight - 40;
    
    const randomX = Math.floor(Math.random() * maxX);
    const randomY = Math.floor(Math.random() * maxY);

    target.style.left = randomX + 'px';
    target.style.top = randomY + 'px';
}

function hitTarget() {
    if (!isPlaying) return;
    score++;
    scoreDisplay.innerText = score;
    moveTarget();
}

function startGame() {
    score = 0;
    timeLeft = 30;
    isPlaying = true;
    
    scoreDisplay.innerText = score;
    timeDisplay.innerText = timeLeft;
    
    startBtn.disabled = true;
    target.style.display = 'block';
    
    moveTarget(); // Placera ut första måltavlan

    gameTimer = setInterval(() => {
        timeLeft--;
        timeDisplay.innerText = timeLeft;

        if (timeLeft <= 0) {
            endGame();
        }
    }, 1000);
}

function endGame() {
    clearInterval(gameTimer);
    isPlaying = false;
    target.style.display = 'none';
    startBtn.disabled = false;

    alert("Tiden är ute! Din poäng: " + score);
    // Nästa steg: Skicka poängen till databasen härifrån!
}