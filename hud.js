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

function drawScreenHUD() {
    const boxH = 82;
    ctx.fillStyle = 'rgba(8,8,20,0.55)';
    ctx.fillRect(0, 0, 300, boxH);
    ctx.fillRect(canvas.width - 300, 0, 300, boxH);
    ctx.fillRect(canvas.width / 2 - 90, 6, 180, 40);

    drawCrest(34, 22, 30, myTeamData);
    pixelText(myTeamData.name, 58, 20, 11, HUD_PURPLE, 'left');
    pixelText(`OVR ${myTeamData.overall}`, 58, 38, 8, getOverallColor(myTeamData.overall), 'left');

    pixelText(`${scoreMyTeam} - ${scoreOppTeam}`, canvas.width / 2, 26, 17, '#FFFFFF', 'center');

    const leftCards = teamCards[1] || { yellow: 0, red: 0 };
    const rightCards = teamCards[2] || { yellow: 0, red: 0 };
    for (let i = 0; i < leftCards.yellow; i++) {
        ctx.fillStyle = '#FFD84D'; ctx.fillRect(120 + i * 10, 52, 7, 11);
        ctx.strokeStyle = '#000'; ctx.strokeRect(120 + i * 10, 52, 7, 11);
    }
    for (let i = 0; i < leftCards.red; i++) {
        ctx.fillStyle = '#FF3B3B'; ctx.fillRect(120 + i * 10, 66, 7, 11);
        ctx.strokeStyle = '#000'; ctx.strokeRect(120 + i * 10, 66, 7, 11);
    }
    for (let i = 0; i < rightCards.yellow; i++) {
        ctx.fillStyle = '#FFD84D'; ctx.fillRect(canvas.width - 120 - i * 10, 52, 7, 11);
        ctx.strokeStyle = '#000'; ctx.strokeRect(canvas.width - 120 - i * 10, 52, 7, 11);
    }
    for (let i = 0; i < rightCards.red; i++) {
        ctx.fillStyle = '#FF3B3B'; ctx.fillRect(canvas.width - 120 - i * 10, 66, 7, 11);
        ctx.strokeStyle = '#000'; ctx.strokeRect(canvas.width - 120 - i * 10, 66, 7, 11);
    }

    drawCrest(canvas.width - 34, 22, 30, oppTeamData);
    pixelText(oppTeamData.name, canvas.width - 58, 20, 11, HUD_PURPLE, 'right');
    pixelText(`OVR ${oppTeamData.overall}`, canvas.width - 58, 38, 8, getOverallColor(oppTeamData.overall), 'right');

    let mins = Math.floor(matchTimer / 60), secs = Math.floor(matchTimer % 60);
    const timeStr = (mins < 10 ? '0' + mins : mins) + ':' + (secs < 10 ? '0' + secs : secs);
    ctx.save();
    ctx.translate(canvas.width - 250, 60);
    ctx.fillStyle = '#FFEA00';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0.4, Math.PI * 1.85); ctx.fill();
    ctx.fillStyle = '#6b3fd4';
    ctx.beginPath(); ctx.arc(4, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    pixelText(timeStr, canvas.width - 210, 60, 15, '#FFFFFF', 'left');
    pixelText(`${currentHalf}º TEMPO`, canvas.width - 210, 76, 8, HUD_PURPLE, 'left');

    const mapW = 240, mapH = 130, mapX = (canvas.width - mapW) / 2, mapY = canvas.height - mapH - 4;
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
