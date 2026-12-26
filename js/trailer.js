// ======================================================
// TRAILER DO JOGO (TOCA AO ABRIR, ANTES DO MENU)
// ======================================================
// Usa o próprio motor do jogo (times, jogadores, bola, câmera, HUD) pra montar
// um trailer mais dinâmico e cheio de cortes: título -> uma sequência de gols
// de times diferentes (Brasil, Espanha, Fluminense, Boca Juniors), cada um com
// sua comemoração -> entradas em campo de três clássicos (Brasil x Argentina,
// Flamengo x Fluminense, Boca x River) -> comemoração de título com o time
// inteiro em campo e um jogador levantando a taça, com papel picado caindo ->
// título de fechamento -> menu.
// Não mexe no matchState real de partida (fica em 'TRAILER'), então nada aqui
// interfere no jogo de verdade depois que o trailer termina.

// ------------------------------------------------------
// "Confrontos" usados nas cenas de gol e de entrada em campo. Cada um reaproveita
// o mesmo motor de elenco/formação/física de bola do jogo de verdade — só troca
// os dois times e a formação de cada lado.
// ------------------------------------------------------
const TRAILER_GOAL_FIXTURES = [
    { team1: 'brazil',      team2: 'argentina',  form1: '4-3-3', form2: '4-4-2', goalActionDuration: 145, goalCelebrateDuration: 125, goalStyle: 'classic', headline: 'CLÁSSICO SUL-AMERICANO', sub: 'Brasil x Argentina' },
    { team1: 'spain',       team2: 'portugal',   form1: '4-3-3', form2: '4-2-4', goalActionDuration: 155, goalCelebrateDuration: 120, goalStyle: 'curved', headline: 'GOL DE PLACA', sub: 'Espanha x Portugal' },
    { team1: 'fluminense',  team2: 'flamengo',   form1: '4-3-3', form2: '4-4-2', goalActionDuration: 140, goalCelebrateDuration: 130, goalStyle: 'counterattack', headline: 'CONTRA-ATAQUE MORTAL', sub: 'Fluminense x Flamengo' },
    { team1: 'bocajuniors', team2: 'riverplate', form1: '4-3-3', form2: '4-4-2', goalActionDuration: 145, goalCelebrateDuration: 125, goalStyle: 'power', headline: 'BOMBA NO ÂNGULO', sub: 'Boca Juniors x River Plate' }
];

const TRAILER_ENTRANCE_FIXTURES = [
    { team1: 'brazil',      team2: 'argentina',  form1: '4-3-3', form2: '4-4-2', entranceDuration: 260, headline: 'NOITE DE CLÁSSICO', sub: 'Brasil x Argentina' },
    { team1: 'flamengo',    team2: 'fluminense', form1: '4-3-3', form2: '4-4-2', entranceDuration: 260, headline: 'FLA-FLU', sub: 'Flamengo x Fluminense' },
    { team1: 'bocajuniors', team2: 'riverplate', form1: '4-3-3', form2: '4-4-2', entranceDuration: 260, headline: 'SUPERCLÁSICO', sub: 'Boca Juniors x River Plate' }
];

// Time que ergue a taça na cena final de campeão.
const TRAILER_CHAMPION_TEAM = 'brazil';

function buildTrailerScenes() {
    const scenes = [{ name: 'TITLE', duration: 135 }]; // ~2,2s de abertura

    TRAILER_GOAL_FIXTURES.forEach(fx => {
        const goalActionDuration = fx.goalActionDuration ?? 170;
        const goalCelebrateDuration = fx.goalCelebrateDuration ?? 30;

        scenes.push({ name: 'GOAL_ACTION', duration: goalActionDuration, fixture: fx });
        scenes.push({ name: 'GOAL_CELEBRATE', duration: goalCelebrateDuration, fixture: fx });
    });

    TRAILER_ENTRANCE_FIXTURES.forEach(fx => {
        const entranceDuration = fx.entranceDuration ?? 300;
        scenes.push({ name: 'ENTRANCE', duration: entranceDuration, fixture: fx });
    });

    scenes.push({ name: 'CHAMPION', duration: 360 });  // 6s   — campeão levanta a taça
    scenes.push({ name: 'CLOSING', duration: 170 });   // ~2,8s — título de fechamento

    return scenes;
}

const TRAILER_SCENES = buildTrailerScenes();

let trailerActive = true;
let trailerSceneIndex = 0;
let trailerTimer = TRAILER_SCENES[0].duration;
let trailerDribbler = null;
let trailerGoalStyle = 'classic';
let trailerConfettiTimer = 0;
let championPlayers = [];
let trailerLoopRunning = false;
let trailerFromMenu = false;

// ------------------------------------------------------
// Monta um "amistoso" de demonstração entre dois times pro trailer, usando o
// mesmo motor de elenco/formação/jogador do jogo de verdade. myTeamData ataca
// sempre pro lado direito (teamDefendingLeft = 1), igual ao roteiro da jogada
// em trailerActionStep.
// ------------------------------------------------------

// Uniforme do goleiro no trailer: mesma regra da partida (camisa/calção
// diferentes dos dois times e do outro goleiro), via goalkeeperKitFor.
function trailerKits() {
    const gk1 = (typeof goalkeeperKitFor === 'function') ? goalkeeperKitFor(myTeamData, oppTeamData, null) : myTeamData;
    const gk2 = (typeof goalkeeperKitFor === 'function') ? goalkeeperKitFor(oppTeamData, myTeamData, gk1) : oppTeamData;
    return { gk1, gk2 };
}
function trailerPlayer(teamData, kit, teamId, entry) {
    const f = entry.slot;
    const useKit = f.role === 'GK' ? kit : teamData;
    return new Player(useKit.shirt, useKit.shorts, useKit.sock, useKit.trim, teamId, f.role, f.p[0], f.p[1], entry.player);
}

function trailerSetupFixture(fixture, resetBall = true) {
    myTeamData = teamsData[fixture.team1];
    oppTeamData = teamsData[fixture.team2];
    myTeamId = fixture.team1;
    oppTeamId = fixture.team2;
    trailerGoalStyle = fixture.goalStyle || 'classic';
    scoreMyTeam = 0; scoreOppTeam = 0;
    currentHalf = 2;
    matchTimer = 17 * 60 + 24;
    playerFormation = fixture.form1;
    teamDefendingLeft = 1; // time 1 ataca pro lado direito nesta demonstração
    kickoffTeam = 1;
    activePlayer = null;
    gameMode = 'PVC';

    if (crowdFans.length === 0) generateCrowd();
    if (!pitchTexture) buildPitchTexture();

    const squad1 = generateSquadForTeam(fixture.team1);
    const squad2 = generateSquadForTeam(fixture.team2);
    const form1 = getFormationCoordinates(fixture.form1, 1);
    const form2 = getFormationCoordinates(fixture.form2, 2);
    const lineup1 = pickStartersFromSquad(squad1, form1);
    const lineup2 = pickStartersFromSquad(squad2, form2);
    matchStarters[1] = lineup1.starters.map(e => e.player);
    matchStarters[2] = lineup2.starters.map(e => e.player);

    const kits = trailerKits();
    allPlayers = [];
    lineup1.starters.forEach(entry => allPlayers.push(trailerPlayer(myTeamData, kits.gk1, 1, entry)));
    lineup2.starters.forEach(entry => allPlayers.push(trailerPlayer(oppTeamData, kits.gk2, 2, entry)));

    if (resetBall) {
        ball.x = FIELD_MID_X; ball.y = FIELD_MID_Y; ball.z = 0;
        ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.owner = null; ball.isSupercharged = false;
    } else {
        ball.owner = null;
        ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.isSupercharged = false;
    }
    camera.x = FIELD_MID_X; camera.y = FIELD_MID_Y;
    isGoalScored = false; celebrationTeamId = null;
    particles = [];
    trailerDribbler = null;
}

// Desenha o campo + torcida + jogadores + bola + partículas (mesmo "pipeline"
// visual de uma partida de verdade), sem depender do loop real do jogo.
function trailerRenderPitchFrame(zoom, showHud) {
    updateCamera(ball.x, ball.y, 0.05);
    ctx.save();
    const z = zoom || 1;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(z, z);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);
    const panX = canvas.width / 2 - camera.x, panY = canvas.height / 2 - camera.y;
    ctx.translate(panX, panY);

    ctx.drawImage(pitchTexture, 0, 0);
    drawCrowd(Date.now() / 1000);
    drawGoals();

    allPlayers.sort((a, b) => a.y - b.y);
    allPlayers.forEach(p => p.draw(ctx));
    ball.draw(ctx);
    updateParticles();
    drawParticles();
    ctx.restore();

    if (showHud !== false) drawScreenHUD();
}

// Roteiro da jogada: o atacante do time 1 conduz a bola até perto da área e
// finca o chute; a física real da bola (ball.update, em ball.js) cuida do
// resto — inclusive detectar o gol e disparar a comemoração de verdade
// (registerGoal, em ball.js). Depois que a bola sai do pé do jogador, esta
// função não faz mais nada além de deixar ball.update() rodando, então é
// seguro continuar chamando-a até o fim da cena.
function trailerActionStep(progress) {
    if (!trailerDribbler) {
        trailerDribbler = allPlayers.find(p => p.teamId === 1 && p.role === 'FWD') || allPlayers[0];
        ball.owner = trailerDribbler;
    }
    const p = trailerDribbler;
    const style = trailerGoalStyle || 'classic';

    if (progress < 0.6 && ball.owner === p) {
        const lt = progress / 0.6;
        let startX = FIELD_MID_X + 260;
        let startY = FIELD_MID_Y + 340;
        let endX = FIELD_RIGHT - 280;
        let endY = FIELD_MID_Y - 30;

        if (style === 'curved') {
            startX = FIELD_MID_X + 150; startY = FIELD_MID_Y - 170;
            endX = FIELD_RIGHT - 180; endY = FIELD_MID_Y + 90;
        } else if (style === 'counterattack') {
            startX = FIELD_MID_X + 60; startY = FIELD_MID_Y + 220;
            endX = FIELD_RIGHT - 230; endY = FIELD_MID_Y - 120;
        } else if (style === 'power') {
            startX = FIELD_MID_X + 310; startY = FIELD_MID_Y + 40;
            endX = FIELD_RIGHT - 200; endY = FIELD_MID_Y + 110;
        }

        p.x = lerp(startX, endX, lt) + (style === 'curved' ? Math.sin(progress * 12) * 18 : 0);
        p.y = lerp(startY, endY, lt) + (style === 'counterattack' ? Math.sin(progress * 16) * 12 : 0);
        p.facingX = 1; p.facingY = style === 'curved' ? 0.25 : style === 'power' ? 0.1 : -0.15;
        p.moving = true; p.animPhase += 0.3;

        allPlayers.forEach(o => {
            if (o.teamId !== 1 || o === p) return;
            const driftX = style === 'power' ? 110 : 90;
            const driftY = style === 'counterattack' ? -40 : -20;
            o.x = lerp(o.x, o.baseX + driftX, 0.02);
            o.y = lerp(o.y, o.baseY + driftY, 0.02);
        });
    } else if (ball.owner === p) {
        ball.owner = null;
        p.moving = false;

        const gx = FIELD_RIGHT - 4;
        let gy = FIELD_MID_Y;
        if (style === 'curved') gy = FIELD_MID_Y + 100;
        if (style === 'counterattack') gy = FIELD_MID_Y - 70;
        if (style === 'power') gy = FIELD_MID_Y + 20;

        const dx = gx - p.x;
        const dy = gy - p.y;
        const d = Math.hypot(dx, dy) || 1;

        ball.vx = (dx / d) * (style === 'power' ? 20 : 17);
        ball.vy = (dy / d) * (style === 'power' ? 18 : 17);
        ball.vz = style === 'power' ? 3.2 : style === 'curved' ? 1.8 : 2;
        ball.isSupercharged = true;
    }
    ball.update();
}

function trailerRenderTitleScene(progress) {
    trailerRenderPitchFrame(1 + progress * 0.10, false);
    const t = clamp(progress, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    ctx.fillStyle = `rgba(3,8,5,${0.72 - ease * 0.22})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Faixas de luz varrendo a tela, estilo abertura de transmissão
    ctx.save();
    ctx.globalAlpha = 0.16 + ease * 0.12;
    ctx.fillStyle = '#FFEA00';
    const sweepX = -260 + ease * (canvas.width + 520);
    ctx.beginPath();
    ctx.moveTo(sweepX, canvas.height); ctx.lineTo(sweepX + 150, 0);
    ctx.lineTo(sweepX + 260, 0); ctx.lineTo(sweepX + 110, canvas.height);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    const titleSize = Math.round(20 + ease * 16);
    pixelText('RETRO SOCCER', canvas.width / 2, canvas.height / 2 - 44, titleSize, '#FFEA00', 'center');
    if (t > 0.35) {
        const subT = clamp((t - 0.35) / 0.4, 0, 1);
        ctx.globalAlpha = subT;
        pixelText('WORLD EDITION PRO', canvas.width / 2, canvas.height / 2 + 6, 15, '#FFFFFF', 'center');
        ctx.globalAlpha = 1;
        const lineW = 340 * subT;
        ctx.fillStyle = '#2fa845';
        ctx.fillRect(canvas.width / 2 - lineW / 2, canvas.height / 2 + 28, lineW, 5);
    }
    if (t > 0.62) {
        ctx.globalAlpha = clamp((t - 0.62) / 0.3, 0, 1);
        pixelText('SELEÇÕES · CLUBES · COPA DO MUNDO', canvas.width / 2, canvas.height / 2 + 58, 10, '#c9b6ff', 'center');
        ctx.globalAlpha = 1;
    }
}

// ------------------------------------------------------
// ENTRADA EM CAMPO: os 11 titulares de cada time caminham de baixo da tela
// até se perfilarem em duas colunas, igual ao "INTRO_WALK" de uma partida de
// verdade — só que sem depender do matchState real, pra poder cortar de um
// confronto pro outro dentro do próprio trailer.
// ------------------------------------------------------
function trailerSetupEntrance(fixture) {
    myTeamData = teamsData[fixture.team1];
    oppTeamData = teamsData[fixture.team2];
    myTeamId = fixture.team1;
    oppTeamId = fixture.team2;
    teamDefendingLeft = 1;
    gameMode = 'PVC';

    if (crowdFans.length === 0) generateCrowd();
    if (!pitchTexture) buildPitchTexture();

    const squad1 = generateSquadForTeam(fixture.team1);
    const squad2 = generateSquadForTeam(fixture.team2);
    const form1 = getFormationCoordinates(fixture.form1, 1);
    const form2 = getFormationCoordinates(fixture.form2, 2);
    const lineup1 = pickStartersFromSquad(squad1, form1);
    const lineup2 = pickStartersFromSquad(squad2, form2);
    matchStarters[1] = lineup1.starters.map(e => e.player);
    matchStarters[2] = lineup2.starters.map(e => e.player);

    const kits = trailerKits();
    allPlayers = [];
    lineup1.starters.forEach((entry, i) => {
        const pl = trailerPlayer(myTeamData, kits.gk1, 1, entry);
        pl.x = FIELD_MID_X - 60; pl.y = WORLD_H + 40 + i * 40;
        pl.lineupX = FIELD_MID_X - 60; pl.lineupY = fy(0.15) + i * 32;
        pl.facingX = 0; pl.facingY = -1;
        allPlayers.push(pl);
    });
    lineup2.starters.forEach((entry, i) => {
        const pl = trailerPlayer(oppTeamData, kits.gk2, 2, entry);
        pl.x = FIELD_MID_X + 60; pl.y = WORLD_H + 40 + i * 40;
        pl.lineupX = FIELD_MID_X + 60; pl.lineupY = fy(0.15) + i * 32;
        pl.facingX = 0; pl.facingY = -1;
        allPlayers.push(pl);
    });

    ball.owner = null; ball.x = FIELD_MID_X; ball.y = FIELD_MID_Y;
    particles = [];
    camera.x = FIELD_MID_X; camera.y = fy(0.15) + 150;
}

function trailerEntranceStep() {
    const entranceSpeed = 8.5;
    let allArrived = true;

    allPlayers.forEach(p => {
        if (p.y > p.lineupY) {
            p.y -= entranceSpeed;
            p.facingX = 0; p.facingY = -1;
            p.moving = true; p.animPhase += 0.45;
            allArrived = false;
        } else {
            p.y = p.lineupY; p.moving = false; p.facingX = p.teamId === 1 ? 1 : -1; p.facingY = 0;
        }
    });

    updateCamera(FIELD_MID_X, fy(0.15) + 150, 0.06);
    ctx.save();
    const panX = canvas.width / 2 - camera.x, panY = canvas.height / 2 - camera.y;
    ctx.translate(panX, panY);
    ctx.drawImage(pitchTexture, 0, 0);
    drawCrowd(Date.now() / 1000);
    drawGoals();
    allPlayers.sort((a, b) => a.y - b.y);
    allPlayers.forEach(p => p.draw(ctx));
    ctx.restore();

    pixelText(`${myTeamData.name}  x  ${oppTeamData.name}`, canvas.width / 2, 58, 13, '#FFEA00', 'center');
    return allArrived;
}

// ------------------------------------------------------
// CAMPEÃO: o time inteiro (11 titulares) reunido em campo comemorando, com um
// jogador (o de maior overall, o "capitão") erguendo a taça no meio da roda,
// enquanto chove papel picado. Reaproveita a própria animação de comemoração
// do Player.draw (isGoalScored + celebrationTeamId), sem precisar de nenhum
// gol de verdade ter acontecido.
// ------------------------------------------------------
function trailerSetupChampion() {
    myTeamData = teamsData[TRAILER_CHAMPION_TEAM];
    const squad = generateSquadForTeam(TRAILER_CHAMPION_TEAM);
    const form = getFormationCoordinates('4-3-3', 1);
    const lineup = pickStartersFromSquad(squad, form);

    const champGkKit = (typeof goalkeeperKitFor === 'function') ? goalkeeperKitFor(myTeamData, null, null) : myTeamData;
    championPlayers = lineup.starters.map(entry => {
        const kit = entry.slot.role === 'GK' ? champGkKit : myTeamData;
        return new Player(kit.shirt, kit.shorts, kit.sock, kit.trim, 1, entry.slot.role, 0.5, 0.5, entry.player);
    });
    championPlayers.sort((a, b) => b.overall - a.overall); // o de maior overall vira o "capitão" que ergue a taça

    particles = [];
    trailerConfettiTimer = 0;
    celebrationTeamId = 1;
    isGoalScored = true; // reaproveita a pose de comemoração (pulo + braços erguidos) do Player.draw
    activePlayer = null;
}

function trailerRenderChampionScene() {
    const scene = TRAILER_SCENES[trailerSceneIndex];
    const t = 1 - (trailerTimer / scene.duration);

    if (--trailerConfettiTimer <= 0) {
        spawnConfettiRain(60 + Math.random() * (canvas.width - 120), 10);
        trailerConfettiTimer = 4;
    }

    ctx.fillStyle = 'rgba(6,10,22,0.92)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const glow = ctx.createRadialGradient(canvas.width / 2, canvas.height * 0.58, 20, canvas.width / 2, canvas.height * 0.58, canvas.width * 0.65);
    glow.addColorStop(0, 'rgba(255,215,0,0.35)');
    glow.addColorStop(1, 'rgba(255,215,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    pixelText('CAMPEÃO!', canvas.width / 2, 62, 22, '#FFFFFF', 'center');

    const captain = championPlayers[0];
    const others = championPlayers.slice(1);
    const cx = canvas.width / 2, cy = canvas.height * 0.64, radius = 125;

    captain.x = cx; captain.y = cy - radius * 0.5;
    others.forEach((p, i) => {
        const angle = (i / others.length) * Math.PI * 2 + t * 0.25;
        p.x = cx + Math.cos(angle) * radius;
        p.y = cy + Math.sin(angle) * radius * 0.55 + 20;
    });

    const drawOrder = [captain, ...others].sort((a, b) => a.y - b.y);
    drawOrder.forEach(p => { p.animPhase += 0.25; p.draw(ctx); });

    const lift = Math.min(1, t / 0.3); // taça sobe nos primeiros 30% da cena
    const bob = Math.sin(Date.now() / 220) * 4 * lift;
    const trophyY = captain.y - 60 - lift * 95 + bob;
    drawTrophy(ctx, captain.x, trophyY, 1.6);

    drawCrest(canvas.width / 2, canvas.height - 92, 40, myTeamData);
    pixelText(myTeamData.name, canvas.width / 2, canvas.height - 56, 13, '#FFEA00', 'center');
    pixelText(`OVR ${myTeamData.overall}`, canvas.width / 2, canvas.height - 40, 8, getOverallColor(myTeamData.overall), 'center');

    updateParticles();
    drawParticles();
}

function trailerRenderClosingScene(progress) {
    const t = clamp(progress || 0, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    ctx.fillStyle = '#06101a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const glow = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 10, canvas.width / 2, canvas.height / 2, canvas.width * 0.6);
    glow.addColorStop(0, `rgba(255,234,0,${0.10 + ease * 0.14})`);
    glow.addColorStop(1, 'rgba(255,234,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    updateParticles();
    drawParticles();

    pixelText('RETRO SOCCER', canvas.width / 2, canvas.height / 2 - 52, Math.round(18 + ease * 10), '#FFEA00', 'center');
    if (t > 0.3) {
        ctx.globalAlpha = clamp((t - 0.3) / 0.35, 0, 1);
        pixelText('ESCOLHA SEU TIME. VENÇA A COPA.', canvas.width / 2, canvas.height / 2 - 6, 12, '#FFFFFF', 'center');
        ctx.globalAlpha = 1;
    }
    if (t > 0.55 && Math.floor(Date.now() / 450) % 2 === 0) {
        pixelText('▶ APERTE INICIAR JOGO', canvas.width / 2, canvas.height / 2 + 42, 11, '#2ecc71', 'center');
    }
}


// ------------------------------------------------------
// ACABAMENTO DE TRANSMISSÃO: letterbox, legenda inferior (lower-third),
// barra de progresso das cenas e fade/flash de corte entre cenas.
// ------------------------------------------------------
function trailerCaptionFor(scene) {
    if (scene.name === 'GOAL_ACTION' && scene.fixture) {
        return { headline: scene.fixture.headline || 'JOGADA DE GOL', sub: scene.fixture.sub || '' };
    }
    if (scene.name === 'GOAL_CELEBRATE') {
        return { headline: 'GOOOL!', sub: myTeamData ? myTeamData.name : '' };
    }
    if (scene.name === 'ENTRANCE' && scene.fixture) {
        return { headline: scene.fixture.headline || 'ENTRADA EM CAMPO', sub: scene.fixture.sub || '' };
    }
    if (scene.name === 'CHAMPION') {
        return { headline: 'LEVANTA A TAÇA!', sub: myTeamData ? myTeamData.name : '' };
    }
    return null;
}

function trailerDrawCinematicOverlay(scene, progress) {
    const elapsed = scene.duration - trailerTimer;
    const barH = 34;
    ctx.save();
    // Letterbox
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(0, 0, canvas.width, barH);
    ctx.fillRect(0, canvas.height - barH, canvas.width, barH);
    pixelText('RETRO SOCCER', 16, barH / 2, 9, '#FFEA00', 'left');
    pixelText('WORLD EDITION PRO', canvas.width - 16, barH / 2, 8, 'rgba(255,255,255,0.75)', 'right');

    // Progresso total do trailer
    const totalFrames = TRAILER_SCENES.reduce((sum, sc) => sum + sc.duration, 0);
    const doneFrames = TRAILER_SCENES.slice(0, trailerSceneIndex).reduce((sum, sc) => sum + sc.duration, 0) + elapsed;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, canvas.height - 5, canvas.width, 5);
    ctx.fillStyle = '#FFEA00';
    ctx.fillRect(0, canvas.height - 5, canvas.width * clamp(doneFrames / totalFrames, 0, 1), 5);

    // Legenda inferior com entrada deslizante
    const caption = trailerCaptionFor(scene);
    if (caption && scene.name !== 'CHAMPION') {
        const slide = clamp(elapsed / 16, 0, 1);
        const ease = 1 - Math.pow(1 - slide, 3);
        const boxW = 430, boxH = 58;
        const boxX = 22 - (1 - ease) * (boxW + 40);
        const boxY = canvas.height - barH - boxH - 18;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(boxX + 4, boxY + 5, boxW, boxH);
        ctx.fillStyle = 'rgba(7,10,24,0.92)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.fillStyle = '#FFEA00';
        ctx.fillRect(boxX, boxY, 8, boxH);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        pixelText(caption.headline, boxX + 22, boxY + 20, 14, '#FFFFFF', 'left');
        if (caption.sub) pixelText(caption.sub.toUpperCase(), boxX + 22, boxY + 42, 9, '#c9b6ff', 'left');
    }

    // Flash branco no corte para a comemoração do gol
    if (scene.name === 'GOAL_CELEBRATE' && elapsed < 10) {
        ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - elapsed / 10)})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    // Fade de entrada/saída de cada cena
    const fadeIn = clamp(elapsed / 12, 0, 1);
    const fadeOut = clamp(trailerTimer / 12, 0, 1);
    const fade = Math.min(fadeIn, fadeOut);
    if (fade < 1) {
        ctx.fillStyle = `rgba(0,0,0,${(1 - fade) * 0.85})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();
}

function endTrailer() {
    if (!trailerActive) return;
    trailerActive = false;

    const skipBtn = document.getElementById('btn-skip-trailer');
    if (skipBtn) skipBtn.style.display = 'none';

    // Limpa qualquer resquício da demonstração antes do menu de verdade.
    allPlayers = []; particles = []; ball.owner = null; ball.intendedReceiver = null;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.isSupercharged = false;
    championPlayers = [];
    myTeamData = null; oppTeamData = null; myTeamId = null; oppTeamId = null;
    trailerDribbler = null;
    isGoalScored = false; celebrationTeamId = null;
    scoreMyTeam = 0; scoreOppTeam = 0; lastGoalTeam = 0; lastGoalTimer = 0;
    messageTimer = 0; activePlayer = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    matchState = 'MENU';
    document.getElementById('main-menu').style.display = 'flex';
    playMenuMusic();
}

// Prepara o que a próxima cena precisa (times, elenco, jogadores em campo)
// antes dela começar a ser desenhada. Cenas que só continuam o estado da
// cena anterior (a comemoração depois da jogada de gol, e o fechamento depois
// da cena de campeão) não precisam de setup próprio.
function trailerEnterScene(scene) {
    if (scene.name === 'TITLE') trailerSetupFixture(TRAILER_GOAL_FIXTURES[0]);
    else if (scene.name === 'GOAL_ACTION') trailerSetupFixture(scene.fixture, false);
    else if (scene.name === 'ENTRANCE') trailerSetupEntrance(scene.fixture);
    else if (scene.name === 'CHAMPION') trailerSetupChampion();
}

function trailerLoop() {
    if (!trailerActive) { trailerLoopRunning = false; return; }
    trailerLoopRunning = true;

    const scene = TRAILER_SCENES[trailerSceneIndex];
    const progress = 1 - (trailerTimer / scene.duration);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (scene.name === 'TITLE') trailerRenderTitleScene(progress);
    else if (scene.name === 'GOAL_ACTION') { trailerActionStep(progress); trailerRenderPitchFrame(1 + progress * 0.07, false); }
    else if (scene.name === 'GOAL_CELEBRATE') trailerRenderPitchFrame(1.07 - progress * 0.04, false);
    else if (scene.name === 'ENTRANCE') trailerEntranceStep();
    else if (scene.name === 'CHAMPION') trailerRenderChampionScene();
    else if (scene.name === 'CLOSING') trailerRenderClosingScene(progress);

    trailerDrawCinematicOverlay(scene, progress);

    trailerTimer--;
    if (trailerTimer <= 0) {
        trailerSceneIndex++;
        if (trailerSceneIndex >= TRAILER_SCENES.length) { trailerLoopRunning = false; endTrailer(); return; }
        trailerTimer = TRAILER_SCENES[trailerSceneIndex].duration;
        trailerEnterScene(TRAILER_SCENES[trailerSceneIndex]);
    }

    requestAnimationFrame(trailerLoop);
}

function startTrailer(fromMenu) {
    if (trailerActive && trailerLoopRunning) return;
    trailerFromMenu = !!fromMenu;
    trailerActive = true;
    trailerSceneIndex = 0;
    trailerTimer = TRAILER_SCENES[0].duration;
    matchState = 'TRAILER';
    const skipBtn = document.getElementById('btn-skip-trailer');
    if (skipBtn) skipBtn.style.display = 'block';
    trailerEnterScene(TRAILER_SCENES[0]);
    if (!trailerLoopRunning) requestAnimationFrame(trailerLoop);
}

// Botão "VER TRAILER" do menu principal.
function restartTrailer() {
    startTrailer(true);
}

function initTrailer() {
    const skipBtn = document.getElementById('btn-skip-trailer');
    if (skipBtn) skipBtn.addEventListener('click', endTrailer);
    window.addEventListener('keydown', (e) => {
        if (!trailerActive) return;
        if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            endTrailer();
        }
    });
    startTrailer(false);
}

initTrailer();
