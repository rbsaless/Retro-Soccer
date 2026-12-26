// ======================================================
// HUD (PLACAR, TEMPO, MINIMAPA, MENSAGENS)
// ======================================================
// ======================================================
// HUD
// ======================================================
function drawChargeBar() {
    if (activePlayer && (activePlayer.isChargingShoot || activePlayer.isChargingLongPass)) {
        const maxCharge = activePlayer.isChargingLongPass ? 30 : 12;
        const pct = clamp(activePlayer.chargeAmount / maxCharge, 0, 1);
        const bw = 60, bx2 = activePlayer.x - bw / 2, by2 = activePlayer.y + 42;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx2, by2, bw, 6);
        ctx.fillStyle = activePlayer.isChargingLongPass ? '#58d6ff' : (pct > 0.7 ? '#FF3333' : '#FFEA00');
        ctx.fillRect(bx2, by2, bw * pct, 6);
        ctx.strokeStyle = '#fff'; ctx.strokeRect(bx2, by2, bw, 6);
    }
}

const HUD_PURPLE = '#c9b6ff';
function drawCrest(cx, cy, size, team) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-size / 2 - 2, -size / 2 - 2, size + 4, size + 4);
    ctx.fillStyle = team.shirt;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeStyle = team.trim || '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = isLightColor(team.shirt) ? '#111' : '#fff';
    ctx.font = `${size * 0.55}px "Press Start 2P"`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(team.name.charAt(0), 0, 1);
    ctx.restore();
}
function isLightColor(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    const r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}
function pixelText(text, x, y, size, color, align) {
    ctx.font = `${size}px "Press Start 2P"`;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(text, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
}

// Abreviação de transmissão (3 letras) a partir do nome do time.
function teamAbbr(team) {
    const special = {
        'AFRICA DO SUL': 'AFS', 'COREIA DO SUL': 'COR', 'COSTA DO MARFIM': 'CDM',
        'NOVA ZELANDIA': 'NZL', 'ARABIA SAUDITA': 'ARA', 'CABO VERDE': 'CBV',
        'RD CONGO': 'RDC', 'SAO PAULO': 'SAO', 'BOCA JUNIORS': 'BOC',
        'RIVER PLATE': 'RIV', 'ATLETICO MINEIRO': 'CAM', 'ATLETICO PARANAENSE': 'CAP'
    };
    if (special[team.name]) return special[team.name];
    return team.name.replace(/[^A-Z]/g, '').slice(0, 3);
}

// Relógio de transmissão: mapeia a duração real de cada tempo para 45
// minutos de jogo (1º tempo 00:00-45:00, 2º tempo 45:00-90:00).
function broadcastClock() {
    // 1º/2º tempo mapeiam p/ 45 min cada; cada tempo da prorrogação, 15 min
    // (relógio segue além de 90:00 até 120:00).
    const isExtra = currentHalf >= 3;
    const halfLen = isExtra
        ? ((typeof matchExtraDuration === 'number' && matchExtraDuration > 0) ? matchExtraDuration : 60)
        : ((typeof HALF_DURATION === 'number' && HALF_DURATION > 0) ? HALF_DURATION : 120);
    const frac = clamp(1 - matchTimer / halfLen, 0, 1);
    const baseMin = { 1: 0, 2: 45, 3: 90, 4: 105 }[currentHalf] || 0;
    const spanMin = isExtra ? 15 : 45;
    const totalSec = Math.floor((baseMin + frac * spanMin) * 60);
    const mm = Math.floor(totalSec / 60), ss = totalSec % 60;
    return `${mm < 10 ? '0' + mm : mm}:${ss < 10 ? '0' + ss : ss}`;
}

function drawScoreBug() {
    if (!myTeamData || !oppTeamData) return;
    if (lastGoalTimer > 0) lastGoalTimer--;

    const x = 14, y = 12, h = 46;
    const segTeam = 92, segScore = 40, segClock = 104;
    const w = segTeam * 2 + segScore * 2 + segClock;
    const goalFlash = lastGoalTimer > 0 && Math.floor(lastGoalTimer / 12) % 2 === 0;

    ctx.save();
    // Sombra + corpo do placar
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x + 4, y + 5, w, h);
    ctx.fillStyle = 'rgba(7,10,24,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    const teams = [
        { team: myTeamData, score: scoreMyTeam, id: 1, cards: teamCards[1] || { yellow: 0, red: 0 } },
        { team: oppTeamData, score: scoreOppTeam, id: 2, cards: teamCards[2] || { yellow: 0, red: 0 } }
    ];
    let cx = x;
    teams.forEach((entry, i) => {
        const isGoalTeam = lastGoalTimer > 0 && lastGoalTeam === entry.id;
        // Faixa com a cor do time
        ctx.fillStyle = entry.team.shirt;
        ctx.fillRect(cx, y, 8, h);
        if (isGoalTeam && goalFlash) {
            ctx.fillStyle = 'rgba(255,234,0,0.30)';
            ctx.fillRect(cx, y, segTeam + segScore, h);
        }
        drawCrest(cx + 24, y + h / 2, 24, entry.team);
        pixelText(teamAbbr(entry.team), cx + 44, y + 17, 13, '#FFFFFF', 'left');
        pixelText(`OVR ${entry.team.overall}`, cx + 44, y + 34, 7, getOverallColor(entry.team.overall), 'left');
        // Posse de bola
        if (ball.owner && ball.owner.teamId === entry.id) {
            ctx.fillStyle = '#FFEA00';
            ctx.beginPath(); ctx.arc(cx + segTeam - 9, y + 11, 4, 0, Math.PI * 2); ctx.fill();
        }
        cx += segTeam;
        // Placar do time
        ctx.fillStyle = isGoalTeam && goalFlash ? '#FFEA00' : 'rgba(255,255,255,0.12)';
        ctx.fillRect(cx, y, segScore, h);
        pixelText(String(entry.score), cx + segScore / 2, y + h / 2 + 1, 19,
            isGoalTeam && goalFlash ? '#111111' : '#FFFFFF', 'center');
        cx += segScore;
        if (i === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillRect(cx - 1, y + 8, 2, h - 16);
        }
    });

    // Relógio + período
    ctx.fillStyle = 'rgba(255,234,0,0.14)';
    ctx.fillRect(cx, y, segClock, h);
    pixelText(broadcastClock(), cx + segClock / 2, y + 17, 14, '#FFEA00', 'center');
    pixelText(periodLabel(currentHalf), cx + segClock / 2, y + 35, currentHalf >= 3 ? 7 : 8, '#FFFFFF', 'center');

    // Cartões embaixo do placar, alinhados a cada time
    teams.forEach((entry, i) => {
        const baseX = x + i * (segTeam + segScore) + 10;
        let cardX = baseX;
        for (let c = 0; c < entry.cards.yellow; c++) {
            ctx.fillStyle = '#FFD84D'; ctx.fillRect(cardX, y + h + 5, 8, 12);
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(cardX, y + h + 5, 8, 12);
            cardX += 11;
        }
        for (let c = 0; c < entry.cards.red; c++) {
            ctx.fillStyle = '#FF3B3B'; ctx.fillRect(cardX, y + h + 5, 8, 12);
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(cardX, y + h + 5, 8, 12);
            cardX += 11;
        }
    });

    // Selo de gol
    if (lastGoalTimer > 0) {
        const scorer = lastGoalTeam === 1 ? myTeamData : oppTeamData;
        const label = `GOL DO ${teamAbbr(scorer)}!`;
        ctx.font = '11px "Press Start 2P"';
        const labelW = ctx.measureText(label).width + 26;
        const slide = clamp((240 - lastGoalTimer) / 18, 0, 1);
        const tagX = x + (1 - slide) * -labelW;
        ctx.fillStyle = goalFlash ? '#FFEA00' : '#111111';
        ctx.fillRect(tagX, y + h + 22, labelW, 28);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
        ctx.strokeRect(tagX, y + h + 22, labelW, 28);
        pixelText(label, tagX + labelW / 2, y + h + 37, 11, goalFlash ? '#111111' : '#FFEA00', 'center');
    }
    // Tática atual do time 1 ao lado do placar (mentalidade sempre visível).
    if (typeof teamTactics !== 'undefined' && teamTactics[1]) {
        const tac = teamTactics[1];
        const tx = x + w + 10, tw = 168;
        ctx.fillStyle = 'rgba(7,10,24,0.82)';
        ctx.fillRect(tx, y, tw, h);
        ctx.strokeStyle = 'rgba(46,204,113,0.85)'; ctx.lineWidth = 2;
        ctx.strokeRect(tx, y, tw, h);
        pixelText('TÁTICA', tx + 10, y + 13, 7, '#2ecc71', 'left');
        pixelText(tacticStyleLabel(tac), tx + 10, y + 27, 7, '#FFFFFF', 'left');
        pixelText(MENTALITY_LABELS[tac.mentality], tx + 10, y + 40, 7, '#FFEA00', 'left');
    }
    ctx.restore();
}

function drawScreenHUD() {
    drawScoreBug();

    const mapW = 240, mapH = 118, mapX = (canvas.width - mapW) / 2, mapY = canvas.height - mapH - 24;
    ctx.fillStyle = 'rgba(55,75,110,0.75)';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    ctx.beginPath(); ctx.moveTo(mapX + mapW / 2, mapY); ctx.lineTo(mapX + mapW / 2, mapY + mapH); ctx.stroke();
    ctx.beginPath(); ctx.arc(mapX + mapW / 2, mapY + mapH / 2, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(mapX, mapY + mapH * 0.22, 34, mapH * 0.56);
    ctx.strokeRect(mapX + mapW - 34, mapY + mapH * 0.22, 34, mapH * 0.56);
    ctx.setLineDash([]);

    allPlayers.forEach(p => {
        ctx.fillStyle = p.teamId === 1 ? '#3d6bff' : '#ff3b3b';
        const mx = mapX + ((p.x - FIELD_LEFT) / FIELD_W) * mapW;
        const my = mapY + ((p.y - FIELD_TOP) / FIELD_H) * mapH;
        ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    });
    ctx.fillStyle = ball.isSupercharged ? '#FFEA00' : '#FFA500';
    const bx = mapX + ((ball.x - FIELD_LEFT) / FIELD_W) * mapW, by = mapY + ((ball.y - FIELD_TOP) / FIELD_H) * mapH;
    ctx.fillRect(bx - 2, by - 2, 4, 4);

    // Rodapé de controles da partida (teclas reais do jogo).
    pixelText('SETAS mover · S passe · D chute · E correr · A lançamento/carrinho · T área técnica · Q/W mentalidade · ESC pausa',
        canvas.width / 2, canvas.height - 8, 8, 'rgba(255,255,255,0.85)', 'center');

    const p1 = closestToBall[1], p2 = closestToBall[2];
    if (p1) drawPlayerLabel(p1, 6, canvas.height - 6, 'left');
    if (p2) drawPlayerLabel(p2, canvas.width - 6, canvas.height - 6, 'right');

    if (messageTimer > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, canvas.height / 2 - 36, canvas.width, 72);
        ctx.font = '22px "Press Start 2P"'; ctx.fillStyle = '#FFEA00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(matchMessage, canvas.width / 2, canvas.height / 2);
        messageTimer--;
    }
}

function drawPlayerLabel(p, x, y, align) {
    pixelText(p.pname || p.role, x, y - 16, 13, HUD_PURPLE, align);
    pixelText(`${p.pos || p.role}  ${p.number}  OVR ${p.overall || ''}`, x, y, 9, HUD_PURPLE, align);
}

// ======================================================
// PAINEL DE ESCALAÇÕES (antes do pontapé inicial)
// ======================================================
// Depois que os dois times entram em campo e se perfilam, mostra por alguns
// segundos os 11 titulares de cada equipe (com destaque colorido por posição,
// igual à tela de Escalação) antes de liberar o pontapé inicial.
function drawIntroRosterColumn(team, starters, x, align) {
    const isLeft = align === 'left';
    const textX = isLeft ? x + 46 : x - 46;
    const crestX = isLeft ? x + 16 : canvas.width - x - 16;

    drawCrest(crestX, 34, 34, team);
    pixelText(team.name, isLeft ? crestX + 26 : crestX - 26, 24, 13, '#FFFFFF', isLeft ? 'left' : 'right');
    pixelText(`OVR ${team.overall}`, isLeft ? crestX + 26 : crestX - 26, 42, 8, getOverallColor(team.overall), isLeft ? 'left' : 'right');

    starters.forEach((p, i) => {
        const rowY = 78 + i * 33;
        const dotX = isLeft ? x : canvas.width - x;
        const nameX = isLeft ? dotX + 14 : dotX - 14;

        ctx.beginPath();
        ctx.fillStyle = lineupPosColor(p.pos);
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
        ctx.arc(dotX, rowY, 10, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.font = '6px "Press Start 2P"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = isLightColor(lineupPosColor(p.pos)) ? '#111' : '#fff';
        ctx.fillText(lineupPosShort(p.pos), dotX, rowY + 1);

        pixelText(`#${p.number} ${p.name}`, nameX, rowY, 10, '#FFFFFF', align);
        pixelText(`OVR ${p.overall}`, nameX, rowY + 13, 8, getOverallColor(p.overall), align);
    });
}

function drawIntroRosters(ctx) {
    ctx.fillStyle = 'rgba(6,10,22,0.88)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    pixelText("ESCALAÇÕES", canvas.width / 2, 22, 16, '#FFEA00', 'center');
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(canvas.width / 2, 46); ctx.lineTo(canvas.width / 2, canvas.height - 20); ctx.stroke();

    drawIntroRosterColumn(myTeamData, matchStarters[1], 26, 'left');
    drawIntroRosterColumn(oppTeamData, matchStarters[2], 26, 'right');
}
