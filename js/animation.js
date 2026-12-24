// ======================================================
// ANIMAÇÕES DE CELEBRAÇÃO (CONFETE, GOL, CAMPEÃO)
// ======================================================
// Tudo relacionado a "comemoração" no jogo mora aqui: o sistema de partículas
// de confete/papel picado, a comemoração de gol (chamada por registerGoal, em
// ball.js) e a cena de campeão levantando a taça (usada no trailer e, se
// quiser no futuro, ao final de um campeonato). Nada aqui depende de estar
// numa partida real rolando — por isso o trailer.js consegue reaproveitar as
// mesmas funções fora de uma partida de verdade.

// ------------------------------------------------------
// PARTÍCULAS (CONFETE / PAPEL PICADO)
// ------------------------------------------------------
let particles = [];

// Confete "explodindo" de um ponto (usado na comemoração de gol): sai em
// todas as direções e cai com gravidade.
function spawnConfetti(x, y, count) {
    const colors = ['#FFEA00', '#FF3333', '#33AAFF', '#33FF66', '#FFFFFF'];
    for (let i = 0; i < (count || 80); i++) {
        particles.push({
            x, y, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3,
            g: 0.25, life: 70 + Math.random() * 30, color: colors[Math.floor(Math.random() * colors.length)],
            size: 2 + Math.random() * 3, rot: Math.random() * Math.PI
        });
    }
}

// Confete "chovendo" de cima da tela (usado na cena de campeão): cai devagar,
// dura mais tempo — mais parecido com papel picado jogado da arquibancada.
function spawnConfettiRain(x, count) {
    const colors = ['#FFEA00', '#FF3333', '#33AAFF', '#33FF66', '#FFFFFF', '#FFD700'];
    for (let i = 0; i < (count || 12); i++) {
        particles.push({
            x: x + (Math.random() - 0.5) * 80, y: -10 - Math.random() * 40,
            vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2,
            g: 0.01, life: 220 + Math.random() * 80, color: colors[Math.floor(Math.random() * colors.length)],
            size: 2 + Math.random() * 3, rot: Math.random() * Math.PI
        });
    }
}

function updateParticles() {
    particles.forEach(p => { p.vy += p.g; p.x += p.vx; p.y += p.vy; p.life--; p.rot += 0.2; });
    particles = particles.filter(p => p.life > 0);
}

function drawParticles() {
    particles.forEach(p => {
        ctx.save(); ctx.globalAlpha = clamp(p.life / 40, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
    });
    ctx.globalAlpha = 1;
}

// ------------------------------------------------------
// COMEMORAÇÃO DE GOL
// ------------------------------------------------------
// Organiza os jogadores do time que marcou numa "roda" de comemoração ao
// redor de (x, y) e solta o confete. A animação de fato (pular, levantar os
// braços) acontece no próprio Player.draw(), disparada por isGoalScored +
// celebrationTeamId + o celebSlot que a gente atribui aqui.
function celebrateGoal(players, teamId, x, y) {
    spawnConfetti(x, y);
    const teammates = players.filter(p => p.teamId === teamId);
    teammates.forEach((p, i) => {
        const angle = (i / teammates.length) * Math.PI * 2;
        const radius = 26 + (i % 3) * 16;
        p.celebSlot = { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
    });
}

// ------------------------------------------------------
// CAMPEÃO LEVANTANDO A TAÇA
// ------------------------------------------------------
function drawTrophy(ctxRef, cx, cy, scale) {
    ctxRef.save();
    ctxRef.translate(cx, cy);
    ctxRef.scale(scale, scale);

    // base
    ctxRef.fillStyle = '#6b4a12';
    ctxRef.fillRect(-18, 32, 36, 8);
    ctxRef.fillStyle = '#8a5a12';
    ctxRef.fillRect(-7, 18, 14, 16);

    // corpo da taça
    const grad = ctxRef.createLinearGradient(-20, -32, 20, 30);
    grad.addColorStop(0, '#fff6c9');
    grad.addColorStop(0.5, '#FFD700');
    grad.addColorStop(1, '#b8860b');
    ctxRef.fillStyle = grad;
    ctxRef.beginPath();
    ctxRef.moveTo(-20, -32);
    ctxRef.lineTo(20, -32);
    ctxRef.lineTo(14, 2);
    ctxRef.quadraticCurveTo(0, 20, -14, 2);
    ctxRef.closePath();
    ctxRef.fill();
    ctxRef.strokeStyle = '#8a5a12'; ctxRef.lineWidth = 2; ctxRef.stroke();

    // alças
    ctxRef.beginPath(); ctxRef.arc(-25, -20, 9, Math.PI * 0.25, Math.PI * 1.55); ctxRef.stroke();
    ctxRef.beginPath(); ctxRef.arc(25, -20, 9, Math.PI * 1.45, Math.PI * 2.75); ctxRef.stroke();

    // brilho
    ctxRef.fillStyle = 'rgba(255,255,255,0.55)';
    ctxRef.beginPath(); ctxRef.ellipse(-8, -20, 4, 11, -0.3, 0, Math.PI * 2); ctxRef.fill();

    ctxRef.restore();
}

// Desenha a cena completa de campeão: fundo escuro com brilho dourado,
// escudo/nome do time, um jogador erguendo a taça (sobe suavemente no início
// da cena e depois balança de leve) e o placar "CAMPEÃO!" no topo.
// `t` vai de 0 (começo da cena) a 1 (fim da cena).
function drawChampionCelebration(ctxRef, canvasW, canvasH, team, t) {
    ctxRef.fillStyle = 'rgba(6,10,22,0.92)';
    ctxRef.fillRect(0, 0, canvasW, canvasH);

    const glow = ctxRef.createRadialGradient(canvasW / 2, canvasH * 0.55, 20, canvasW / 2, canvasH * 0.55, canvasW * 0.65);
    glow.addColorStop(0, 'rgba(255,215,0,0.35)');
    glow.addColorStop(1, 'rgba(255,215,0,0)');
    ctxRef.fillStyle = glow;
    ctxRef.fillRect(0, 0, canvasW, canvasH);

    pixelText('CAMPEÃO!', canvasW / 2, 42, 22, '#FFFFFF', 'center');

    const lift = Math.min(1, t / 0.35); // taça sobe nos primeiros 35% da cena
    const bob = Math.sin(Date.now() / 220) * 4 * lift;
    const baseY = canvasH * 0.64;
    const trophyY = baseY - lift * 140 + bob;

    // "jogador" (silhueta simples) segurando a taça
    ctxRef.fillStyle = team.shirt;
    ctxRef.fillRect(canvasW / 2 - 14, baseY, 28, 60);
    ctxRef.strokeStyle = team.trim || '#000'; ctxRef.lineWidth = 2;
    ctxRef.strokeRect(canvasW / 2 - 14, baseY, 28, 60);
    ctxRef.fillStyle = '#f0c090';
    ctxRef.beginPath(); ctxRef.arc(canvasW / 2, baseY - 10, 12, 0, Math.PI * 2); ctxRef.fill();

    ctxRef.strokeStyle = '#f0c090'; ctxRef.lineWidth = 6; ctxRef.lineCap = 'round';
    ctxRef.beginPath(); ctxRef.moveTo(canvasW / 2 - 10, baseY + 6); ctxRef.lineTo(canvasW / 2 - 9, trophyY + 42); ctxRef.stroke();
    ctxRef.beginPath(); ctxRef.moveTo(canvasW / 2 + 10, baseY + 6); ctxRef.lineTo(canvasW / 2 + 9, trophyY + 42); ctxRef.stroke();

    drawTrophy(ctxRef, canvasW / 2, trophyY, 1.7);

    drawCrest(canvasW / 2, baseY + 82, 44, team);
    pixelText(team.name, canvasW / 2, baseY + 122, 14, '#FFEA00', 'center');
    pixelText(`OVR ${team.overall}`, canvasW / 2, baseY + 140, 8, getOverallColor(team.overall), 'center');
}
