// ======================================================
// REPLAY DO GOL + PRORROGAÇÃO + PÊNALTIS
// ======================================================
// Replay: buffer circular de snapshots visuais (jogadores, bola, juiz e
// câmera) gravado durante a partida. No gol, depois de uma comemoração
// curta, os últimos segundos são reproduzidos em câmera levemente lenta,
// com selo REPLAY e botão/tecla para pular. O relógio não anda e o estado
// real da partida é restaurado ao fim, seguindo para a saída de bola.
//
// Decisão: o pré-jogo define tempo de jogo, o que acontece no empate
// (terminar empatado / pênaltis direto / prorrogação e depois pênaltis —
// não existe prorrogação sem pênaltis) e o tempo de cada metade da
// prorrogação. Mata-mata de campeonato sempre decide (pênaltis direto ou
// prorrogação + pênaltis); grupos/pontos corridos empatam normalmente.

const DRAW_MODES = ['DRAW', 'PENS', 'EXTRA_PENS'];
const EXTRA_DURATION_OPTIONS = [30, 60, 120]; // segundos reais por tempo da prorrogação
let matchDrawMode = 'DRAW';        // modo efetivo DESTA partida (já resolvido p/ campeonato)
let matchExtraDuration = 60;       // segundos reais por tempo da prorrogação desta partida
let matchContext = { kind: 'FRIENDLY', knockout: false }; // FRIENDLY | GROUP | LEAGUE | KNOCKOUT
let penaltyResult = null;          // { score1, score2, winnerTeam } quando houve disputa
let extraTimePlayed = false;

// ------------------------------------------------------
// PRÉ-JOGO (tempo de jogo + empate + tempo da prorrogação)
// ------------------------------------------------------
let preMatchConfirm = null;
let preMatchBack = null;
let preMatchSelection = { halfDuration: 120, drawMode: 'DRAW', extraDuration: 60 };
let preMatchTactics = null; // rascunho da aba Táticas do pré-jogo

function effectiveDrawModeForContext(storedMode, context) {
    const mode = DRAW_MODES.indexOf(storedMode) !== -1 ? storedMode : 'DRAW';
    if (context && context.knockout) return mode === 'DRAW' ? 'PENS' : mode;
    if (context && (context.kind === 'GROUP' || context.kind === 'LEAGUE')) return 'DRAW';
    return mode;
}

function openPreMatchSettings(context, onConfirm, onBack) {
    matchContext = context || { kind: 'FRIENDLY', knockout: false };
    preMatchConfirm = onConfirm;
    preMatchBack = onBack;
    preMatchSelection = {
        halfDuration: HALF_DURATION,
        drawMode: effectiveDrawModeForContext(GAME_SETTINGS.drawMode, matchContext),
        extraDuration: EXTRA_DURATION_OPTIONS.indexOf(GAME_SETTINGS.extraDuration) !== -1
            ? GAME_SETTINGS.extraDuration : 60
    };
    preMatchTactics = cloneTactics(userTactics);
    const el = document.getElementById('prematch-settings');
    if (el) el.style.display = 'flex';
    matchState = 'PREMATCH';
    renderPreMatchSettings();
    renderTacticsEditor(document.getElementById('prematch-tactics'), preMatchTactics, null);
}

function renderPreMatchSettings() {
    const note = document.getElementById('prematch-note');
    if (note) {
        note.innerText = matchContext.knockout
            ? 'MATA-MATA: ALGUÉM PRECISA AVANÇAR — EMPATE DECIDE NOS PÊNALTIS'
            : (matchContext.kind === 'GROUP' || matchContext.kind === 'LEAGUE')
                ? 'FASE DE GRUPOS / PONTOS CORRIDOS: EMPATE TERMINA EMPATADO'
                : 'CONFIGURE A PARTIDA ANTES DE ROLAR A BOLA';
    }
    document.querySelectorAll('.prematch-duration-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.getAttribute('data-duration'), 10) === preMatchSelection.halfDuration);
    });
    document.querySelectorAll('.prematch-draw-btn').forEach(btn => {
        const mode = btn.getAttribute('data-draw');
        btn.classList.toggle('active', mode === preMatchSelection.drawMode);
        btn.disabled = matchContext.knockout ? mode === 'DRAW'
            : (matchContext.kind === 'GROUP' || matchContext.kind === 'LEAGUE') ? mode !== 'DRAW' : false;
    });
    const extraRow = document.getElementById('prematch-extra-row');
    if (extraRow) extraRow.style.display = preMatchSelection.drawMode === 'EXTRA_PENS' ? 'flex' : 'none';
    document.querySelectorAll('.prematch-extra-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.getAttribute('data-extra'), 10) === preMatchSelection.extraDuration);
    });
}

function confirmPreMatchSettings() {
    HALF_DURATION = preMatchSelection.halfDuration;
    matchDrawMode = effectiveDrawModeForContext(preMatchSelection.drawMode, matchContext);
    matchExtraDuration = preMatchSelection.extraDuration;
    // Persiste as escolhas (no mata-mata/grupos a trava é só desta partida:
    // a preferência guardada continua sendo a do amistoso).
    GAME_SETTINGS.halfDuration = HALF_DURATION;
    if (!matchContext.knockout && matchContext.kind === 'FRIENDLY') GAME_SETTINGS.drawMode = matchDrawMode;
    GAME_SETTINGS.extraDuration = matchExtraDuration;
    // Tática inicial montada na aba Táticas do pré-jogo (persistida).
    if (preMatchTactics) applyUserTactics(preMatchTactics, true);
    saveGameSettings();
    if (typeof refreshMenuSettings === 'function') refreshMenuSettings();
    const el = document.getElementById('prematch-settings');
    if (el) el.style.display = 'none';
    const cb = preMatchConfirm;
    preMatchConfirm = null; preMatchBack = null;
    if (cb) cb();
}

function cancelPreMatchSettings() {
    const el = document.getElementById('prematch-settings');
    if (el) el.style.display = 'none';
    const cb = preMatchBack;
    preMatchConfirm = null; preMatchBack = null;
    if (cb) cb();
}

if (typeof document !== 'undefined' && document.querySelectorAll) {
    document.querySelectorAll('.prematch-duration-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            preMatchSelection.halfDuration = parseInt(btn.getAttribute('data-duration'), 10);
            renderPreMatchSettings();
        });
    });
    document.querySelectorAll('.prematch-draw-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            preMatchSelection.drawMode = btn.getAttribute('data-draw');
            renderPreMatchSettings();
        });
    });
    document.querySelectorAll('.prematch-extra-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            preMatchSelection.extraDuration = parseInt(btn.getAttribute('data-extra'), 10);
            renderPreMatchSettings();
        });
    });
    const confirmBtn = document.getElementById('btn-prematch-confirm');
    if (confirmBtn) confirmBtn.addEventListener('click', confirmPreMatchSettings);
    const backBtn = document.getElementById('btn-prematch-back');
    if (backBtn) backBtn.addEventListener('click', cancelPreMatchSettings);
}

// ------------------------------------------------------
// PERÍODOS: 1, 2, 3 (1º da prorrogação), 4 (2º da prorrogação)
// ------------------------------------------------------
// Ação ao fim de um período: 'SECOND_HALF' | 'EXTRA_1' | 'EXTRA_2' |
// 'PENALTIES' | 'FULLTIME'. Função pura (testável).
function periodEndAction(half, score1, score2, drawMode) {
    if (half === 1) return 'SECOND_HALF';
    if (half === 3) return 'EXTRA_2';
    const tied = score1 === score2;
    if (half === 2) {
        if (!tied || drawMode === 'DRAW') return 'FULLTIME';
        return drawMode === 'EXTRA_PENS' ? 'EXTRA_1' : 'PENALTIES';
    }
    // half === 4: fim da prorrogação
    return tied ? 'PENALTIES' : 'FULLTIME';
}
function periodDuration(half) {
    return half >= 3 ? matchExtraDuration : HALF_DURATION;
}
function periodLabel(half) {
    return { 1: '1º TEMPO', 2: '2º TEMPO', 3: 'PRORROGAÇÃO 1', 4: 'PRORROGAÇÃO 2' }[half] || `${half}º TEMPO`;
}
function periodEndTitle(half) {
    return {
        1: 'FIM DO 1º TEMPO', 2: 'FIM DO 2º TEMPO',
        3: 'FIM DO 1º TEMPO DA PRORROGAÇÃO', 4: 'FIM DA PRORROGAÇÃO'
    }[half] || 'FIM DE JOGO';
}

// Troca de lados + saída de bola para o período seguinte (mesma regra do
// intervalo: quem não saiu no período anterior sai agora).
function startNextPeriod(nextHalf) {
    currentHalf = nextHalf;
    if (nextHalf >= 3) extraTimePlayed = true;
    matchTimer = periodDuration(nextHalf);
    teamDefendingLeft = teamDefendingLeft === 1 ? 2 : 1;
    kickoffTeam = kickoffTeam === 1 ? 2 : 1;
    allPlayers.forEach(p => {
        p.baseX = FIELD_LEFT + FIELD_RIGHT - p.baseX;
        if (p.targetBaseX != null) p.targetBaseX = FIELD_LEFT + FIELD_RIGHT - p.targetBaseX;
        p.attackDir = (p.teamId === teamDefendingLeft) ? 1 : -1;
        p.stamina = clamp(p.stamina + (nextHalf === 2 ? 0 : 8), 0, 100);
    });
    if (nextHalf === 2) applyHalftimeSubstitutions();
    clearReplayBuffer();
    resetPositionsForKickoff();
    document.getElementById('stats-screen').style.display = 'none';
    matchState = 'PLAYING';
    showPauseButton(); showTechnicalButton();
    if (nextHalf >= 3) {
        matchMessage = nextHalf === 3 ? 'PRORROGAÇÃO!' : '2º TEMPO DA PRORROGAÇÃO!';
        messageTimer = Math.max(messageTimer, 130);
    }
}

// Botão principal da tela de estatísticas: avança período, vai aos pênaltis
// ou encerra (torneio/menu). Substitui o handler antigo do btn-next-half.
function advanceMatchPeriod() {
    const action = penaltyResult ? 'FULLTIME'
        : periodEndAction(currentHalf, scoreMyTeam, scoreOppTeam, matchDrawMode);
    if (action === 'SECOND_HALF') return startNextPeriod(2);
    if (action === 'EXTRA_1') return startNextPeriod(3);
    if (action === 'EXTRA_2') return startNextPeriod(4);
    if (action === 'PENALTIES') return startPenaltyShootout();
    // FULLTIME
    if (tournamentPendingCallback) {
        const cb = tournamentPendingCallback;
        tournamentPendingCallback = null;
        matchState = 'MENU';
        speedControls.style.display = 'none';
        document.getElementById('stats-screen').style.display = 'none';
        cb(scoreMyTeam, scoreOppTeam, matchResultInfo());
    } else {
        location.reload();
    }
}

function matchResultInfo() {
    return {
        penalties: penaltyResult
            ? { score1: penaltyResult.score1, score2: penaltyResult.score2, winnerTeam: penaltyResult.winnerTeam }
            : null,
        extraTime: extraTimePlayed,
        winnerTeam: penaltyResult ? penaltyResult.winnerTeam
            : scoreMyTeam > scoreOppTeam ? 1 : scoreOppTeam > scoreMyTeam ? 2 : null
    };
}

// ------------------------------------------------------
// REPLAY DO GOL — buffer circular de snapshots
// ------------------------------------------------------
const REPLAY_BUFFER_FRAMES = 360;  // 6s a 60fps, memória limitada
const REPLAY_PLAY_FRAMES = 300;    // reproduz até os últimos 5s
const REPLAY_SPEED = 1.5;          // quadros de buffer por passo (levemente lento)
const REPLAY_CELEBRATION_FRAMES = 80; // comemoração curta antes do replay
const REPLAY_AFTER_FRAMES = 70;    // respiro depois do replay até a saída
let replayBuffer = [];
let replayBufferHead = 0;
let replayActive = false;
let replayFrames = [];
let replayIndex = 0;
let replayWatchdog = 0;
let replaySavedState = null;
let goalCelebrationTimer = 0; // contagem até abrir o replay (0 = sem replay pendente)

function clearReplayBuffer() {
    replayBuffer = [];
    replayBufferHead = 0;
}

// Snapshot visual compacto: números soltos, sem referência viva ao jogo.
function captureReplaySnapshot() {
    const players = new Array(allPlayers.length * 6);
    allPlayers.forEach((p, i) => {
        const o = i * 6;
        players[o] = p.x; players[o + 1] = p.y;
        players[o + 2] = p.facingX; players[o + 3] = p.facingY;
        players[o + 4] = p.animPhase; players[o + 5] = p.moving ? 1 : 0;
    });
    return {
        players,
        ball: [ball.x, ball.y, ball.z, ball.rotation, ball.isSupercharged ? 1 : 0],
        referee: [referee.x, referee.y, referee.facingX, referee.facingY, referee.animPhase, referee.moving ? 1 : 0],
        camera: [camera.x, camera.y]
    };
}
function applyReplaySnapshot(snap) {
    allPlayers.forEach((p, i) => {
        const o = i * 6;
        if (o + 5 >= snap.players.length) return;
        p.x = snap.players[o]; p.y = snap.players[o + 1];
        p.facingX = snap.players[o + 2]; p.facingY = snap.players[o + 3];
        p.animPhase = snap.players[o + 4]; p.moving = !!snap.players[o + 5];
    });
    ball.x = snap.ball[0]; ball.y = snap.ball[1]; ball.z = snap.ball[2];
    ball.rotation = snap.ball[3]; ball.isSupercharged = !!snap.ball[4];
    referee.x = snap.referee[0]; referee.y = snap.referee[1];
    referee.facingX = snap.referee[2]; referee.facingY = snap.referee[3];
    referee.animPhase = snap.referee[4]; referee.moving = !!snap.referee[5];
    camera.x = snap.camera[0]; camera.y = snap.camera[1];
}
function recordReplayFrame() {
    if (matchState !== 'PLAYING' || isGoalScored || replayActive) return;
    const snap = captureReplaySnapshot();
    if (replayBuffer.length < REPLAY_BUFFER_FRAMES) replayBuffer.push(snap);
    else { replayBuffer[replayBufferHead] = snap; replayBufferHead = (replayBufferHead + 1) % REPLAY_BUFFER_FRAMES; }
}
function orderedReplayFrames() {
    if (replayBuffer.length < REPLAY_BUFFER_FRAMES) return replayBuffer.slice();
    return replayBuffer.slice(replayBufferHead).concat(replayBuffer.slice(0, replayBufferHead));
}

// Chamado por registerGoal (só em partida de verdade): agenda o replay após
// a comemoração curta. No trailer não agenda nada.
function scheduleGoalReplay() {
    if (matchState !== 'PLAYING') { goalCelebrationTimer = 0; return; }
    // Último snapshot: a bola já cruzou a linha, jogadores ainda na jogada.
    const snap = captureReplaySnapshot();
    if (replayBuffer.length < REPLAY_BUFFER_FRAMES) replayBuffer.push(snap);
    else { replayBuffer[replayBufferHead] = snap; replayBufferHead = (replayBufferHead + 1) % REPLAY_BUFFER_FRAMES; }
    goalCelebrationTimer = REPLAY_CELEBRATION_FRAMES;
    goalResetTimer = 0; // a saída de bola só é armada ao fim do replay
}

function startGoalReplay() {
    const frames = orderedReplayFrames();
    if (frames.length < 30) { finishGoalReplay(); return false; }
    replayFrames = frames.slice(-REPLAY_PLAY_FRAMES);
    replaySavedState = captureReplaySnapshot(); // estado real (comemoração) p/ restaurar
    replayIndex = 0;
    replayActive = true;
    replayWatchdog = Math.ceil(replayFrames.length / REPLAY_SPEED) + 120;
    const btn = document.getElementById('btn-skip-replay');
    if (btn) btn.style.display = 'flex';
    applyReplaySnapshot(replayFrames[0]);
    return true;
}

function finishGoalReplay() {
    if (replaySavedState) applyReplaySnapshot(replaySavedState);
    replayActive = false;
    replayFrames = [];
    replaySavedState = null;
    goalCelebrationTimer = 0;
    const btn = document.getElementById('btn-skip-replay');
    if (btn) btn.style.display = 'none';
    // Volta ao fluxo normal: respiro de comemoração e saída de bola pelo
    // watchdog de sempre (goalResetTimer no step).
    if (matchState === 'PLAYING' && isGoalScored) goalResetTimer = REPLAY_AFTER_FRAMES;
    clearReplayBuffer();
}
function skipGoalReplay() {
    if (replayActive) finishGoalReplay();
}

// Avança um passo do replay. Retorna true se o replay está na tela (o step
// da partida não atualiza jogadores/bola/relógio nesse caso).
function updateGoalReplay() {
    if (!replayActive) {
        if (goalCelebrationTimer > 0 && matchState === 'PLAYING' && isGoalScored) {
            if (--goalCelebrationTimer <= 0) startGoalReplay();
        }
        return false;
    }
    if (--replayWatchdog <= 0) { finishGoalReplay(); return false; }
    replayIndex += REPLAY_SPEED;
    if (replayIndex >= replayFrames.length - 1) { finishGoalReplay(); return false; }
    applyReplaySnapshot(replayFrames[Math.floor(replayIndex)]);
    return true;
}

function drawReplayOverlay() {
    if (!replayActive) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, canvas.width, 54);
    ctx.fillRect(0, canvas.height - 34, canvas.width, 34);
    pixelText('◀◀ REPLAY', 18, 27, 17, '#FFEA00', 'left');
    const scorer = celebrationTeamId === 1 ? myTeamData : oppTeamData;
    if (scorer) pixelText(`GOL DO ${teamAbbr(scorer)} · ${scoreMyTeam} x ${scoreOppTeam}`,
        canvas.width - 18, 27, 11, '#FFFFFF', 'right');
    const progress = replayFrames.length > 1 ? replayIndex / (replayFrames.length - 1) : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, 54, canvas.width, 4);
    ctx.fillStyle = '#FFEA00';
    ctx.fillRect(0, 54, canvas.width * clamp(progress, 0, 1), 4);
    pixelText('ESPAÇO / ENTER PARA PULAR O REPLAY', canvas.width / 2, canvas.height - 17, 9,
        'rgba(255,255,255,0.9)', 'center');
    ctx.restore();
}

// ------------------------------------------------------
// PÊNALTIS — melhor de 5, decisão antecipada, morte súbita
// ------------------------------------------------------
// Zonas: coluna 0/1/2 (canto esquerdo da tela / meio / canto direito, no
// eixo do gol) x linha 0 (baixo) / 1 (alto).
let penaltyShootout = null;

function penaltyWinner(kicks1, kicks2) {
    const s1 = kicks1.filter(k => k).length;
    const s2 = kicks2.filter(k => k).length;
    const taken1 = kicks1.length, taken2 = kicks2.length;
    if (taken1 <= 5 && taken2 <= 5) {
        const remaining1 = 5 - taken1, remaining2 = 5 - taken2;
        if (s1 > s2 + remaining2) return 1;
        if (s2 > s1 + remaining1) return 2;
        if (taken1 === 5 && taken2 === 5 && s1 !== s2) return s1 > s2 ? 1 : 2;
        return null;
    }
    // Morte súbita: só decide com cobranças iguais dos dois lados.
    if (taken1 === taken2 && s1 !== s2) return s1 > s2 ? 1 : 2;
    return null;
}

// Resultado de uma cobrança. rng injetável p/ teste. Retorna
// 'GOAL' | 'SAVED' | 'MISS'.
function penaltyKickOutcome(target, dive, rng) {
    const rand = rng || Math.random;
    const corner = target.col !== 1;
    const missChance = corner ? (target.row === 1 ? 0.10 : 0.07) : 0.02;
    if (rand() < missChance) return 'MISS';
    if (dive.col === target.col && dive.row === target.row) {
        return rand() < (corner ? 0.72 : 0.90) ? 'SAVED' : 'GOAL';
    }
    if (dive.col === target.col || (Math.abs(dive.col - target.col) === 1 && dive.row === target.row)) {
        return rand() < 0.16 ? 'SAVED' : 'GOAL';
    }
    return 'GOAL';
}
function cpuPenaltyTarget(rng) {
    const rand = rng || Math.random;
    const r = rand();
    const col = r < 0.42 ? 0 : r < 0.58 ? 1 : 2;
    const row = rand() < 0.38 ? 1 : 0;
    return { col, row };
}
function cpuPenaltyDive(rng) {
    const rand = rng || Math.random;
    const r = rand();
    const col = r < 0.40 ? 0 : r < 0.60 ? 1 : 2;
    const row = rand() < 0.35 ? 1 : 0;
    return { col, row };
}

function penaltyTeamPlayers(teamId) {
    return allPlayers.filter(p => p.teamId === teamId && !p.isSentOff);
}
function penaltyShooterFor(teamId, kickIndex) {
    const outfield = penaltyTeamPlayers(teamId).filter(p => p.role !== 'GK')
        .sort((a, b) => (b.overall || 0) - (a.overall || 0));
    if (!outfield.length) return penaltyTeamPlayers(teamId)[0] || null;
    return outfield[kickIndex % outfield.length];
}
function penaltyGoalkeeperFor(teamId) {
    return penaltyTeamPlayers(teamId).find(p => p.role === 'GK') || penaltyTeamPlayers(teamId)[0] || null;
}

function startPenaltyShootout() {
    settleTechnicalAreaForTransition(true);
    document.getElementById('stats-screen').style.display = 'none';
    matchState = 'PENALTIES';
    penaltyShootout = {
        kicks: { 1: [], 2: [] },
        turnTeam: 1,
        phase: 'AIM', // AIM | ANIM | RESULT | DONE
        timer: 0,
        selected: { col: 0, row: 0 },
        target: null, dive: null, outcome: null,
        shooter: null, goalkeeper: null,
        message: 'DISPUTA DE PÊNALTIS!',
        winnerTeam: null,
        animFrom: null, animTo: null
    };
    showPauseButton();
    hideTechnicalButton();
    setupPenaltyKick();
    startGameLoop();
}

function setupPenaltyKick() {
    const ps = penaltyShootout;
    if (!ps) return;
    const defendingTeam = ps.turnTeam === 1 ? 2 : 1;
    ps.shooter = penaltyShooterFor(ps.turnTeam, ps.kicks[ps.turnTeam].length);
    ps.goalkeeper = penaltyGoalkeeperFor(defendingTeam);
    ps.phase = 'AIM';
    ps.timer = gameMode === 'PVC' ? 0 : 28; // humano espera input; treinador/CPU vs CPU cobra sozinho
    ps.target = null; ps.dive = null; ps.outcome = null;
    ps.selected = { col: ps.turnTeam === 1 ? 0 : 1, row: 0 };
    const shooterName = ps.shooter ? ps.shooter.pname.toUpperCase() : '';
    ps.message = gameMode === 'PVC'
        ? (ps.turnTeam === 1
            ? `${shooterName} VAI COBRAR — ESCOLHA O CANTO`
            : `${shooterName} VAI COBRAR — ESCOLHA ONDE PULAR`)
        : `${shooterName} VAI COBRAR`;

    // Cena: cobrança no gol da direita, resto dos times perto do meio.
    const spotX = FIELD_RIGHT - PENALTY_SPOT_DIST;
    allPlayers.forEach(p => {
        p.isActive = false;
        p.moving = false;
        if (p === ps.shooter) { p.x = spotX - 95; p.y = FIELD_MID_Y + 46; p.facingX = 1; p.facingY = -0.3; }
        else if (p === ps.goalkeeper) { p.x = FIELD_RIGHT - 26; p.y = FIELD_MID_Y; p.facingX = -1; p.facingY = 0; }
        else {
            const idx = allPlayers.indexOf(p);
            p.x = FIELD_MID_X - 240 + (p.teamId === 1 ? 0 : 130) + (idx % 5) * 26;
            p.y = FIELD_MID_Y - 260 + Math.floor(idx / 2) * 46;
            p.facingX = 1; p.facingY = 0;
        }
    });
    ball.owner = null; ball.intendedReceiver = null;
    ball.x = spotX; ball.y = FIELD_MID_Y; ball.z = 0;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.isSupercharged = false; ball.trail = [];
    camera.x = FIELD_RIGHT - 330; camera.y = FIELD_MID_Y;
    renderPenaltyPanel();
}

function penaltyHumanChooses() {
    // Humano jogando: escolhe o chute do time dele e o pulo do goleiro dele.
    return gameMode === 'PVC';
}
function confirmPenaltyChoice(zone) {
    const ps = penaltyShootout;
    if (!ps || ps.phase !== 'AIM') return false;
    const chosen = zone || ps.selected;
    if (ps.turnTeam === 1) {
        ps.target = { col: chosen.col, row: chosen.row };
        ps.dive = cpuPenaltyDive();
    } else {
        ps.dive = { col: chosen.col, row: chosen.row };
        ps.target = cpuPenaltyTarget();
    }
    beginPenaltyAnimation();
    return true;
}
function autoPenaltyKick() {
    const ps = penaltyShootout;
    if (!ps || ps.phase !== 'AIM') return;
    ps.target = cpuPenaltyTarget();
    ps.dive = cpuPenaltyDive();
    beginPenaltyAnimation();
}

function beginPenaltyAnimation() {
    const ps = penaltyShootout;
    ps.outcome = penaltyKickOutcome(ps.target, ps.dive);
    ps.phase = 'ANIM';
    ps.timer = 78;
    const spotX = FIELD_RIGHT - PENALTY_SPOT_DIST;
    let targetY = FIELD_MID_Y + (ps.target.col - 1) * 74;
    let targetZ = ps.target.row === 1 ? 34 : 7;
    if (ps.outcome === 'MISS') {
        // Para fora: ao lado da trave ou por cima do travessão.
        if (ps.target.col === 1 || Math.random() < 0.45) targetZ = 52;
        else targetY = FIELD_MID_Y + (ps.target.col === 0 ? -1 : 1) * (GOAL_HALF + 34);
    }
    ps.animFrom = { x: spotX, y: FIELD_MID_Y, z: 0 };
    ps.animTo = { x: FIELD_RIGHT + 16, y: targetY, z: targetZ };
    renderPenaltyPanel();
}

function finishPenaltyKick() {
    const ps = penaltyShootout;
    const scored = ps.outcome === 'GOAL';
    ps.kicks[ps.turnTeam].push(scored);
    const shooterName = ps.shooter ? ps.shooter.pname.toUpperCase() : '';
    ps.message = ps.outcome === 'GOAL' ? `GOOOL DE ${shooterName}!`
        : ps.outcome === 'SAVED' ? `DEFENDEU O GOLEIRO! ${shooterName} PAROU NELE`
        : `${shooterName} MANDOU PARA FORA!`;
    ps.winnerTeam = penaltyWinner(ps.kicks[1], ps.kicks[2]);
    if (ps.winnerTeam) {
        penaltyResult = {
            score1: ps.kicks[1].filter(k => k).length,
            score2: ps.kicks[2].filter(k => k).length,
            winnerTeam: ps.winnerTeam
        };
        ps.phase = 'DONE';
        ps.timer = gameMode === 'PVC' ? 0 : 120; // humano confirma; automático segue sozinho
        const winnerData = ps.winnerTeam === 1 ? myTeamData : oppTeamData;
        ps.message = `${winnerData.name} VENCE NOS PÊNALTIS POR ${penaltyResult.score1} x ${penaltyResult.score2}!`;
    } else {
        ps.phase = 'RESULT';
        ps.timer = gameMode === 'PVC' ? 95 : 60;
    }
    renderPenaltyPanel();
}

function updatePenaltyShootout() {
    const ps = penaltyShootout;
    if (!ps) return;
    // Câmera fixa na área da cobrança.
    camera.x = clamp(FIELD_RIGHT - 330, canvas.width / 2, WORLD_W - canvas.width / 2);
    camera.y = clamp(FIELD_MID_Y, canvas.height / 2, WORLD_H - canvas.height / 2);

    if (ps.phase === 'AIM') {
        if (ps.shooter) ps.shooter.animPhase += 0.06;
        if (ps.goalkeeper) {
            ps.goalkeeper.y = FIELD_MID_Y + Math.sin(Date.now() / 240) * 12;
            ps.goalkeeper.animPhase += 0.08;
        }
        if (!penaltyHumanChooses() && --ps.timer <= 0) autoPenaltyKick();
        return;
    }
    if (ps.phase === 'ANIM') {
        const total = 78;
        const t = 1 - ps.timer / total;
        const spotX = FIELD_RIGHT - PENALTY_SPOT_DIST;
        if (ps.shooter) {
            if (t < 0.32) {
                const run = t / 0.32;
                ps.shooter.x = lerp(spotX - 95, spotX - 24, run);
                ps.shooter.y = lerp(FIELD_MID_Y + 46, FIELD_MID_Y + 8, run);
                ps.shooter.moving = true;
                ps.shooter.animPhase += 0.42;
            } else {
                ps.shooter.moving = false;
                ps.shooter.facingX = 1; ps.shooter.facingY = 0;
            }
        }
        if (t >= 0.32) {
            const fly = clamp((t - 0.32) / 0.42, 0, 1);
            const ease = 1 - Math.pow(1 - fly, 2);
            ball.x = lerp(ps.animFrom.x, ps.animTo.x, ease);
            ball.y = lerp(ps.animFrom.y, ps.animTo.y, ease);
            ball.z = lerp(ps.animFrom.z, ps.animTo.z, ease);
            ball.rotation += 0.35;
            if (ps.outcome === 'SAVED' && fly > 0.82) {
                // Espalma: a bola desvia para o lado do pulo.
                const deflect = (fly - 0.82) / 0.18;
                ball.x -= deflect * 70;
                ball.y += (ps.dive.col - 1 || 1) * deflect * 90;
                ball.z = Math.max(0, ball.z - deflect * 18);
            }
            if (ps.goalkeeper) {
                const diveT = clamp((t - 0.36) / 0.34, 0, 1);
                ps.goalkeeper.y = lerp(FIELD_MID_Y, FIELD_MID_Y + (ps.dive.col - 1) * 74, diveT);
                ps.goalkeeper.x = FIELD_RIGHT - 26 + diveT * 8;
                ps.goalkeeper.moving = diveT > 0 && diveT < 1;
                ps.goalkeeper.animPhase += 0.3;
            }
        }
        if (--ps.timer <= 0) finishPenaltyKick();
        return;
    }
    if (ps.phase === 'RESULT') {
        if (--ps.timer <= 0) {
            ps.turnTeam = ps.turnTeam === 1 ? 2 : 1;
            setupPenaltyKick();
        }
        return;
    }
    if (ps.phase === 'DONE') {
        if (gameMode !== 'PVC' && --ps.timer <= 0) finishPenaltyShootout();
    }
}

function finishPenaltyShootout() {
    if (!penaltyShootout || penaltyShootout.phase !== 'DONE') return;
    penaltyShootout = null;
    hidePenaltyPanel();
    hidePauseButton();
    matchState = 'FULLTIME';
    showStatsScreen();
}

// Painel DOM dos pênaltis: placar com bolinhas, instrução e grade de cantos.
function penaltyDotsHTML(kicks) {
    let html = '';
    const total = Math.max(5, kicks.length);
    for (let i = 0; i < total; i++) {
        if (i < kicks.length) html += `<span class="penalty-dot ${kicks[i] ? 'scored' : 'missed'}">${kicks[i] ? '●' : '✕'}</span>`;
        else html += '<span class="penalty-dot pending">○</span>';
    }
    return html;
}
function renderPenaltyPanel() {
    const panel = document.getElementById('penalty-panel');
    if (!panel) return;
    const ps = penaltyShootout;
    if (!ps) { panel.style.display = 'none'; return; }
    panel.style.display = 'flex';
    const score1 = ps.kicks[1].filter(k => k).length;
    const score2 = ps.kicks[2].filter(k => k).length;
    document.getElementById('penalty-score').innerHTML =
        `<span>${teamAbbr(myTeamData)} ${score1}</span>` +
        `<span class="penalty-dots">${penaltyDotsHTML(ps.kicks[1])}</span>` +
        `<span class="penalty-vs">PÊNALTIS</span>` +
        `<span class="penalty-dots">${penaltyDotsHTML(ps.kicks[2])}</span>` +
        `<span>${score2} ${teamAbbr(oppTeamData)}</span>`;
    document.getElementById('penalty-message').innerText = ps.message;
    const humanAim = ps.phase === 'AIM' && penaltyHumanChooses();
    const grid = document.getElementById('penalty-zones');
    if (grid) {
        grid.style.display = humanAim ? 'grid' : 'none';
        grid.querySelectorAll('.penalty-zone-btn').forEach(btn => {
            const col = parseInt(btn.getAttribute('data-col'), 10);
            const row = parseInt(btn.getAttribute('data-row'), 10);
            btn.classList.toggle('active', col === ps.selected.col && row === ps.selected.row);
        });
    }
    const hint = document.getElementById('penalty-hint');
    if (hint) {
        hint.innerText = humanAim
            ? (ps.turnTeam === 1
                ? 'SETAS ESCOLHEM O CANTO DO CHUTE · D/ESPAÇO/ENTER CONFIRMA · OU CLIQUE NO CANTO'
                : 'SETAS ESCOLHEM ONDE O GOLEIRO PULA · D/ESPAÇO/ENTER CONFIRMA · OU CLIQUE NO CANTO')
            : ps.phase === 'DONE' && gameMode === 'PVC'
                ? 'CLIQUE EM VER RESULTADO OU APERTE ENTER'
                : 'DISPUTA DE PÊNALTIS — MELHOR DE 5, DEPOIS MORTE SÚBITA';
    }
    const doneBtn = document.getElementById('btn-penalty-done');
    if (doneBtn) doneBtn.style.display = ps.phase === 'DONE' && gameMode === 'PVC' ? 'flex' : 'none';
}
function hidePenaltyPanel() {
    const panel = document.getElementById('penalty-panel');
    if (panel) panel.style.display = 'none';
}

// Teclas do replay e dos pênaltis (chamado pelo handler de teclado principal).
// Retorna true se a tecla foi consumida aqui.
function handleReplayPenaltyKey(e) {
    if (typeof varReview !== 'undefined' && varReview && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        skipVarReview();
        return true;
    }
    if (replayActive && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        skipGoalReplay();
        return true;
    }
    const ps = penaltyShootout;
    if (matchState !== 'PENALTIES' || !ps) return false;
    if (ps.phase === 'DONE' && gameMode === 'PVC' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        finishPenaltyShootout();
        return true;
    }
    if (ps.phase !== 'AIM' || !penaltyHumanChooses()) return false;
    if (e.code === 'ArrowLeft') { e.preventDefault(); ps.selected.col = clamp(ps.selected.col - 1, 0, 2); renderPenaltyPanel(); return true; }
    if (e.code === 'ArrowRight') { e.preventDefault(); ps.selected.col = clamp(ps.selected.col + 1, 0, 2); renderPenaltyPanel(); return true; }
    if (e.code === 'ArrowUp') { e.preventDefault(); ps.selected.row = 1; renderPenaltyPanel(); return true; }
    if (e.code === 'ArrowDown') { e.preventDefault(); ps.selected.row = 0; renderPenaltyPanel(); return true; }
    if (e.code === 'KeyD' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        confirmPenaltyChoice();
        return true;
    }
    return false;
}

if (typeof document !== 'undefined' && document.querySelectorAll) {
    const skipBtn = document.getElementById('btn-skip-replay');
    if (skipBtn) skipBtn.addEventListener('click', skipGoalReplay);
    document.querySelectorAll('.penalty-zone-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const zone = {
                col: parseInt(btn.getAttribute('data-col'), 10),
                row: parseInt(btn.getAttribute('data-row'), 10)
            };
            if (penaltyShootout) penaltyShootout.selected = zone;
            confirmPenaltyChoice(zone);
        });
    });
    const doneBtn = document.getElementById('btn-penalty-done');
    if (doneBtn) doneBtn.addEventListener('click', finishPenaltyShootout);
}

// Reset por partida nova (chamado no setup e no início visual de torneio).
function resetReplayPenaltyState() {
    clearReplayBuffer();
    replayActive = false;
    replayFrames = [];
    replaySavedState = null;
    goalCelebrationTimer = 0;
    penaltyShootout = null;
    penaltyResult = null;
    extraTimePlayed = false;
    const btn = document.getElementById('btn-skip-replay');
    if (btn) btn.style.display = 'none';
    hidePenaltyPanel();
    if (typeof resetOffsideVarState === 'function') resetOffsideVarState();
}
