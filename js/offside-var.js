// ======================================================
// IMPEDIMENTO + VAR
// ======================================================
// A posição é fotografada no momento do passe (ou do chute, para o rebote).
// Impedimento claro apita direto. Lance milimétrico envolvendo chance clara
// ou gol: o juiz primeiro decide revezando entre dar gol/seguir e marcar
// impedimento, e o VAR sempre confere a verdade com o replay do lance,
// congelando no passe e desenhando as linhas. VAR é ocasional: margem
// curta de verdade, teto por partida e cooldown entre revisões.

const OFFSIDE_MARGIN_PX = 22;       // margem milimétrica (campo de 2760px)
const VAR_MAX_PER_MATCH = 4;        // teto de revisões por partida
const VAR_COOLDOWN_FRAMES = 1500;   // ~25s entre revisões
const VAR_CANDIDATE_FRAMES = 600;   // janela do lance apertado até o gol/chance
const OFFSIDE_STOPPAGE_FRAMES = 110;

let pendingOffside = null;   // passe fotografado aguardando o primeiro toque
let varReview = null;        // revisão em andamento (congela a partida)
let offsideStoppage = null;  // apito + cobrança indireta
let varCount = 0;
let varCooldownFrames = 0;
let varNextInitialDecision = 'OFFSIDE'; // revezamento da decisão do juiz
let bypassNextGoalVar = false;

function offsideAttackDir(teamId) {
    return teamId === teamDefendingLeft ? 1 : -1;
}

// Linha do penúltimo defensor (goleiro conta). Retorna a linha e o defensor
// que a define, nas coordenadas do campo.
function offsideLineInfo(teamId, players) {
    const dir = offsideAttackDir(teamId);
    const defenders = (players || allPlayers)
        .filter(p => p.teamId !== teamId && !p.isSentOff)
        .sort((a, b) => (b.x * dir) - (a.x * dir));
    const goalX = dir === 1 ? FIELD_RIGHT : FIELD_LEFT;
    if (defenders.length < 2) {
        return { lineX: goalX, lineS: goalX * dir, defender: defenders[0] || null, dir };
    }
    const penultimate = defenders[1];
    return { lineX: penultimate.x, lineS: penultimate.x * dir, defender: penultimate, dir };
}

// Avalia a posição de um receptor no momento do passe. Função pura o
// bastante para teste: recebe passer/receiver/players/ballX explícitos.
// marginToLine > 0 = à frente da linha do penúltimo defensor.
function evaluateOffsidePosition(passer, receiver, players, ballX) {
    const dir = offsideAttackDir(passer.teamId);
    const line = offsideLineInfo(passer.teamId, players);
    const receiverS = receiver.x * dir;
    const ballS = ballX * dir;
    const midS = FIELD_MID_X * dir;
    const marginToLine = receiverS - line.lineS;
    const marginToBall = receiverS - ballS;
    const inAttackingHalf = receiverS > midS;
    // Impedido: campo de ataque, à frente da bola e do penúltimo defensor.
    // Na mesma linha = legal.
    const offside = inAttackingHalf && marginToBall > 0 && marginToLine > 0;
    // Milimétrico: colado na linha do defensor (legal ou impedido por
    // pouco) ou à frente da defesa mas colado na linha da bola (legal por
    // pouco, lance de cruzamento pra trás).
    const marginal = inAttackingHalf && marginToBall > -OFFSIDE_MARGIN_PX &&
        (Math.abs(marginToLine) <= OFFSIDE_MARGIN_PX ||
            (marginToLine > 0 && Math.abs(marginToBall) <= OFFSIDE_MARGIN_PX));
    return {
        teamId: passer.teamId,
        passer, receiver,
        receiverX: receiver.x, receiverY: receiver.y,
        receiverName: receiver.pname || receiver.role,
        ballX, lineX: line.lineX,
        defender: line.defender,
        defenderX: line.defender ? line.defender.x : line.lineX,
        defenderY: line.defender ? line.defender.y : FIELD_MID_Y,
        marginToLine, marginToBall,
        offside, marginal
    };
}

// Fotografa o passe: posição de todos os companheiros que podem tocar na
// bola, snapshot visual do momento e o replay até aqui (para o VAR).
function captureOffsidePass(passer, receiver, kind) {
    if (matchState !== 'PLAYING' || isGoalScored || varReview || offsideStoppage) return null;
    if (!passer || passer.role === 'GK' && kind === 'SHOT') return null;
    const entries = allPlayers
        .filter(p => p.teamId === passer.teamId && p !== passer && p.role !== 'GK' && !p.isSentOff)
        .map(p => ({ player: p, info: evaluateOffsidePosition(passer, p, allPlayers, ball.x) }));
    const frames = (typeof orderedReplayFrames === 'function')
        ? orderedReplayFrames().slice(-170) : [];
    const passSnapshot = (typeof captureReplaySnapshot === 'function')
        ? captureReplaySnapshot() : null;
    if (passSnapshot) frames.push(passSnapshot);
    // Lance apertado anterior na mesma jogada continua valendo para o VAR
    // se sair gol depois de outro passe.
    const prior = (pendingOffside && pendingOffside.candidateInfo &&
        pendingOffside.candidateInfo.marginal && pendingOffside.teamId === passer.teamId)
        ? pendingOffside : null;
    pendingOffside = {
        passer, teamId: passer.teamId, kind: kind || 'PASS',
        intendedReceiver: receiver || null,
        entries, frames, passSnapshot,
        age: 0, touchedBy: null, candidateInfo: null,
        initialDecision: null, chance: false, varDelay: 0,
        possessionLost: false, prior
    };
    return pendingOffside;
}

function isClearChance(player, info) {
    const dir = offsideAttackDir(player.teamId);
    const goalX = dir === 1 ? FIELD_RIGHT : FIELD_LEFT;
    const distToGoal = Math.abs(goalX - player.x);
    if (distToGoal < 540) return true;
    // Sozinho na frente da defesa, mesmo um pouco mais longe.
    const defendersAhead = allPlayers.filter(p =>
        p.teamId !== player.teamId && p.role !== 'GK' && !p.isSentOff &&
        (p.x - player.x) * dir > 0).length;
    return distToGoal < 760 && defendersAhead === 0;
}

// Primeiro toque na bola depois do passe fotografado. Retorna true quando
// a posse NÃO deve ser entregue (impedimento claro apitado).
function handleOffsideTouch(player) {
    if (!pendingOffside || varReview || offsideStoppage) return false;
    if (matchState !== 'PLAYING') { pendingOffside = null; return false; }
    const pending = pendingOffside;
    if (player.teamId !== pending.teamId) {
        // Adversário tocou primeiro: fase nova, sem impedimento — a menos
        // que o VAR já esteja a caminho por chance clara/chute.
        if (pending.candidateInfo && pending.varDelay > 0) {
            pending.possessionLost = true;
            return false;
        }
        pendingOffside = null;
        return false;
    }
    if (pending.touchedBy) return false; // já resolvido no primeiro toque
    const entry = pending.entries.find(e => e.player === player);
    if (!entry) { pendingOffside = null; return false; } // o próprio passador
    const info = entry.info;
    pending.touchedBy = player;
    pending.candidateInfo = info;
    pending.age = 0;
    if (!info.offside && !info.marginal) {
        // Lance apertado anterior da jogada continua pendente para o VAR
        // se sair gol depois deste passe.
        pendingOffside = pending.prior || null;
        if (pendingOffside) pendingOffside.age = 0;
        return false;
    }
    if (info.offside && !info.marginal) {
        pendingOffside = null;
        startOffsideStoppage(info, 'IMPEDIMENTO!');
        return true;
    }
    // Milimétrico: o juiz decide primeiro, revezando; o VAR confere se o
    // lance virar chance clara ou gol.
    pending.initialDecision = varNextInitialDecision;
    varNextInitialDecision = varNextInitialDecision === 'OFFSIDE' ? 'GOAL' : 'OFFSIDE';
    pending.chance = isClearChance(player, info);
    pending.varDelay = pending.chance ? 42 : 0;
    return false;
}

// Chamado a cada chute/passe (player.js). Passe fotografa; chute de quem
// recebeu o lance apertado marca chance clara e agenda o VAR para depois
// do desfecho (gol intercepta antes).
function noteOffsideKick(player, actionType, receiver) {
    if (matchState !== 'PLAYING' || varReview || offsideStoppage) return;
    const isShot = actionType === 'shoot' || actionType === 'SHOOT';
    if (isShot) {
        if (pendingOffside && pendingOffside.candidateInfo &&
            pendingOffside.touchedBy === player && pendingOffside.candidateInfo.marginal) {
            pendingOffside.chance = true;
            pendingOffside.varDelay = Math.max(pendingOffside.varDelay, 170);
            return;
        }
        captureOffsidePass(player, null, 'SHOT'); // rebote: posição no chute
        return;
    }
    if (actionType === 'pass' || actionType === 'launch' ||
        actionType === 'PASS' || actionType === 'CLEAR') {
        captureOffsidePass(player, receiver || ball.intendedReceiver, actionType);
    }
}

// Roubo de bola direto (tryTackle não passa por assignBallOwner).
function noteOffsideOpponentTouch(player) {
    if (!pendingOffside || player.teamId === pendingOffside.teamId) return;
    if (pendingOffside.candidateInfo && pendingOffside.varDelay > 0) {
        pendingOffside.possessionLost = true;
        return;
    }
    pendingOffside = null;
}

// ------------------------------------------------------
// APITO + COBRANÇA INDIRETA
// ------------------------------------------------------
function startOffsideStoppage(info, headline) {
    const defendingTeam = info.teamId === 1 ? 2 : 1;
    offsideStoppage = {
        timer: OFFSIDE_STOPPAGE_FRAMES,
        defendingTeam,
        x: clamp(info.receiverX, FIELD_LEFT + 30, FIELD_RIGHT - 30),
        y: clamp(info.receiverY, FIELD_TOP + 30, FIELD_BOTTOM - 30),
        info
    };
    ball.owner = null; ball.intendedReceiver = null; ball.gkHands = false;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    ball.x = offsideStoppage.x; ball.y = offsideStoppage.y;
    ball.gkHoldTimer = 0; ball.kickoffIdleTimer = 0;
    referee.whistle = 90;
    matchMessage = `${headline} ${String(info.receiverName || '').toUpperCase()} ESTAVA IMPEDIDO`;
    messageTimer = Math.max(messageTimer, 130);
    globalPossession = defendingTeam;
}

// Avança o apito/cobrança. True = partida congelada neste quadro.
function updateOffsideStoppage() {
    if (!offsideStoppage) return false;
    if (--offsideStoppage.timer > 0) return true;
    const stop = offsideStoppage;
    offsideStoppage = null;
    // Cobrador: defensor mais perto do local (goleiro se for dentro da área).
    const goalX = stop.defendingTeam === teamDefendingLeft ? FIELD_LEFT : FIELD_RIGHT;
    const inBox = Math.abs(stop.x - goalX) < PENALTY_BOX_DEPTH &&
        Math.abs(stop.y - FIELD_MID_Y) < PENALTY_BOX_HALF_H;
    let taker = null, bestDist = Infinity;
    allPlayers.forEach(p => {
        if (p.teamId !== stop.defendingTeam || p.isSentOff) return;
        if (!inBox && p.role === 'GK') return;
        const d = Math.hypot(p.x - stop.x, p.y - stop.y);
        if (d < bestDist) { bestDist = d; taker = p; }
    });
    if (taker) {
        const dir = offsideAttackDir(stop.defendingTeam);
        taker.x = clamp(stop.x - dir * 22, FIELD_LEFT + 16, FIELD_RIGHT - 16);
        taker.y = stop.y;
        taker.vx = 0; taker.vy = 0;
        taker.facingX = dir; taker.facingY = 0;
        taker.kickCooldown = 0;
        assignBallOwner(taker);
        taker.decisionCooldown = Math.max(taker.decisionCooldown, 42);
        if (stop.defendingTeam === 1 && gameMode === 'PVC') activePlayer = taker;
    }
    allPlayers.forEach(p => { if (p !== taker) p.kickCooldown = Math.max(p.kickCooldown, 24); });
    return true;
}

// ------------------------------------------------------
// VAR
// ------------------------------------------------------
function varEligible() {
    return varCount < VAR_MAX_PER_MATCH && varCooldownFrames <= 0;
}

function varDecisionText(review) {
    const truthOffside = review.info.offside;
    const reversed = (review.initialDecision === 'OFFSIDE') !== truthOffside;
    if (review.pendingGoal) {
        if (!truthOffside) return reversed ? 'DECISÃO REVERTIDA — GOL CONFIRMADO!' : 'GOL CONFIRMADO!';
        return reversed ? 'DECISÃO REVERTIDA — GOL ANULADO, IMPEDIMENTO!' : 'IMPEDIMENTO CONFIRMADO — GOL ANULADO!';
    }
    if (!truthOffside) return reversed ? 'DECISÃO REVERTIDA — LANCE LEGAL!' : 'LANCE LEGAL CONFIRMADO!';
    return reversed ? 'DECISÃO REVERTIDA — IMPEDIMENTO!' : 'IMPEDIMENTO CONFIRMADO!';
}

// Abre a revisão (ou aplica a verdade direto se o teto/cooldown impedir a
// animação). Retorna 'ANIM' | 'LEGAL' | 'OFFSIDE'.
function startVarReview(pending, pendingGoal) {
    const info = pending.candidateInfo;
    if (!info) return 'LEGAL';
    if (!varEligible()) {
        // Sem animação desta vez: a verdade vale do mesmo jeito.
        if (info.offside) {
            if (!pendingGoal) startOffsideStoppage(info, 'IMPEDIMENTO!');
            else startOffsideStoppage(info, 'GOL ANULADO — IMPEDIMENTO!');
            return 'OFFSIDE';
        }
        return 'LEGAL';
    }
    varCount++;
    varCooldownFrames = VAR_COOLDOWN_FRAMES;
    varReview = {
        info,
        pendingGoal: pendingGoal || null,
        initialDecision: pending.initialDecision || 'OFFSIDE',
        frames: pending.frames || [],
        passSnapshot: pending.passSnapshot || null,
        phase: 'CALL', // CALL | REPLAY | FREEZE | DECISION
        timer: 78,
        frameIndex: 0,
        watchdog: 1100,
        savedState: (typeof captureReplaySnapshot === 'function') ? captureReplaySnapshot() : null,
        savedCamera: { x: camera.x, y: camera.y }
    };
    referee.whistle = 90;
    const btn = document.getElementById('btn-skip-var');
    if (btn) btn.style.display = 'flex';
    return 'ANIM';
}

// Gol de lance apertado: segura o gol e chama o VAR antes de contar.
function interceptGoalForVar(scoringTeam, side) {
    if (bypassNextGoalVar) { bypassNextGoalVar = false; return false; }
    if (matchState !== 'PLAYING' || !pendingOffside) return false;
    // O lance apertado pode ser o passe atual ou um anterior da jogada.
    let pending = null;
    if (pendingOffside.candidateInfo && pendingOffside.candidateInfo.marginal &&
        pendingOffside.teamId === scoringTeam) pending = pendingOffside;
    else if (pendingOffside.prior && pendingOffside.prior.teamId === scoringTeam) {
        pending = pendingOffside.prior;
    }
    if (!pending) { pendingOffside = null; return false; }
    pendingOffside = null;
    const result = startVarReview(pending, { team: scoringTeam, side });
    return result !== 'LEGAL'; // legal sem animação: o gol segue normal
}

function restoreVarSavedState() {
    const review = varReview;
    if (!review) return;
    if (review.savedState && typeof applyReplaySnapshot === 'function') {
        applyReplaySnapshot(review.savedState);
    }
    camera.x = review.savedCamera.x; camera.y = review.savedCamera.y;
}

function enterVarDecision() {
    restoreVarSavedState();
    varReview.phase = 'DECISION';
    varReview.timer = 118;
    referee.whistle = 70;
}

function finishVarReview() {
    const review = varReview;
    if (!review) return;
    if (review.phase === 'REPLAY' || review.phase === 'FREEZE') restoreVarSavedState();
    varReview = null;
    const btn = document.getElementById('btn-skip-var');
    if (btn) btn.style.display = 'none';
    const text = varDecisionText(review);
    if (review.pendingGoal && !review.info.offside) {
        // Gol confirmado: conta agora, com comemoração e replay normais.
        bypassNextGoalVar = true;
        registerGoal(review.pendingGoal.team, review.pendingGoal.side);
        matchMessage = text;
        messageTimer = Math.max(messageTimer, 150);
        return;
    }
    if (review.info.offside) {
        startOffsideStoppage(review.info,
            review.pendingGoal ? 'GOL ANULADO — IMPEDIMENTO!' : 'IMPEDIMENTO!');
        matchMessage = text;
        messageTimer = Math.max(messageTimer, 150);
        return;
    }
    // Lance legal sem gol: jogo segue de onde estava.
    matchMessage = text;
    messageTimer = Math.max(messageTimer, 130);
}

// Pular a animação nunca pula a decisão.
function skipVarReview() {
    if (!varReview) return false;
    if (varReview.phase !== 'DECISION') enterVarDecision();
    else finishVarReview();
    return true;
}

// Avança a revisão um quadro. True = partida congelada (VAR na tela).
function updateVarReview() {
    const review = varReview;
    if (!review) return false;
    if (--review.watchdog <= 0) { finishVarReview(); return true; }
    if (review.phase === 'CALL') {
        if (--review.timer <= 0) {
            if (review.frames.length >= 25) {
                review.phase = 'REPLAY';
                review.frameIndex = 0;
                applyReplaySnapshot(review.frames[0]);
            } else {
                enterVarFreeze();
            }
        }
        return true;
    }
    if (review.phase === 'REPLAY') {
        review.frameIndex += 1.5;
        if (review.frameIndex >= review.frames.length - 1) enterVarFreeze();
        else applyReplaySnapshot(review.frames[Math.floor(review.frameIndex)]);
        return true;
    }
    if (review.phase === 'FREEZE') {
        if (--review.timer <= 0) enterVarDecision();
        return true;
    }
    // DECISION
    if (--review.timer <= 0) finishVarReview();
    return true;
}

function enterVarFreeze() {
    const review = varReview;
    if (review.passSnapshot) applyReplaySnapshot(review.passSnapshot);
    // Enquadra o lance: meio do caminho entre atacante e linha da defesa.
    camera.x = clamp((review.info.receiverX + review.info.lineX) / 2,
        canvas.width / 2, WORLD_W - canvas.width / 2);
    camera.y = clamp(review.info.receiverY,
        canvas.height / 2, WORLD_H - canvas.height / 2);
    review.phase = 'FREEZE';
    review.timer = 165;
}

// Linhas do impedimento no congelamento (coordenadas do campo).
function drawVarLines() {
    const review = varReview;
    if (!review || review.phase !== 'FREEZE') return;
    const info = review.info;
    ctx.save();
    // Faixa entre as duas linhas: verde se legal, vermelha se impedido.
    const x0 = Math.min(info.lineX, info.receiverX);
    const x1 = Math.max(info.lineX, info.receiverX);
    ctx.fillStyle = info.offside ? 'rgba(255,59,59,0.20)' : 'rgba(46,204,113,0.20)';
    ctx.fillRect(x0, FIELD_TOP, Math.max(2, x1 - x0), FIELD_H);
    const drawLine = (x, color, label, labelY) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 5;
        ctx.setLineDash([26, 14]);
        ctx.beginPath(); ctx.moveTo(x, FIELD_TOP); ctx.lineTo(x, FIELD_BOTTOM); ctx.stroke();
        ctx.setLineDash([]);
        pixelText(label, x, labelY, 17, color, 'center');
    };
    drawLine(info.lineX, '#58d6ff', 'DEFESA', info.defenderY - 86);
    drawLine(info.receiverX, info.offside ? '#ff3b3b' : '#2ecc71',
        String(info.receiverName || 'ATACANTE').toUpperCase(), info.receiverY - 86);
    // Círculos no atacante e no defensor da linha.
    [[info.receiverX, info.receiverY, info.offside ? '#ff3b3b' : '#2ecc71'],
     [info.defenderX, info.defenderY, '#58d6ff']].forEach(([x, y, color]) => {
        ctx.strokeStyle = color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.stroke();
    });
    // Linha da bola, quando ela é quem salva o lance.
    if (Math.abs(info.ballX - info.lineX) > 8) {
        ctx.strokeStyle = 'rgba(255,234,0,0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 12]);
        ctx.beginPath(); ctx.moveTo(info.ballX, FIELD_TOP); ctx.lineTo(info.ballX, FIELD_BOTTOM); ctx.stroke();
        ctx.setLineDash([]);
        pixelText('BOLA', info.ballX, info.receiverY + 96, 15, '#FFEA00', 'center');
    }
    ctx.restore();
}

// Selo do VAR (coordenadas de tela).
function drawVarOverlay() {
    const review = varReview;
    if (!review) return;
    const info = review.info;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(0, 0, canvas.width, 64);
    ctx.fillRect(0, canvas.height - 40, canvas.width, 40);
    // Quadradinho de TV do VAR.
    ctx.strokeStyle = '#FFEA00'; ctx.lineWidth = 3;
    ctx.strokeRect(16, 14, 52, 36);
    pixelText('VAR', 42, 33, 13, '#FFEA00', 'center');
    let title = 'VAR — CHECANDO IMPEDIMENTO';
    let sub = '';
    if (review.phase === 'CALL') {
        title = review.initialDecision === 'OFFSIDE'
            ? 'JUIZ MARCOU IMPEDIMENTO — VAR VAI CHECAR'
            : (review.pendingGoal ? 'JUIZ DEU O GOL — VAR VAI CHECAR' : 'JUIZ MANDOU SEGUIR — VAR VAI CHECAR');
        sub = 'LANCE MILIMÉTRICO';
    } else if (review.phase === 'REPLAY') {
        sub = 'REPLAY DO LANCE · MOMENTO DO PASSE';
    } else if (review.phase === 'FREEZE') {
        const cm = Math.round(Math.abs(info.marginToLine) * 100 / (FIELD_W / 105));
        sub = info.offside
            ? `${String(info.receiverName).toUpperCase()} ${cm} CM À FRENTE DA LINHA`
            : (info.marginToLine > 0
                ? `${String(info.receiverName).toUpperCase()} ATRÁS DA LINHA DA BOLA — LEGAL`
                : `${String(info.receiverName).toUpperCase()} ${cm} CM ATRÁS DA LINHA — LEGAL`);
    } else {
        title = varDecisionText(review);
        sub = 'DECISÃO DO VAR';
    }
    pixelText(title, canvas.width / 2 + 30, 25, 13, '#FFFFFF', 'center');
    if (sub) pixelText(sub, canvas.width / 2 + 30, 47, 9, '#FFEA00', 'center');
    pixelText('ESPAÇO / ENTER PARA PULAR A CHECAGEM', canvas.width / 2,
        canvas.height - 20, 9, 'rgba(255,255,255,0.9)', 'center');
    ctx.restore();
}

// Relógios do lance apertado e do cooldown (quadros de jogo rolando).
function updateOffsideTimers() {
    if (varCooldownFrames > 0) varCooldownFrames--;
    if (!pendingOffside || varReview || offsideStoppage || isGoalScored) return;
    const pending = pendingOffside;
    pending.age++;
    if (pending.candidateInfo && pending.varDelay > 0) {
        if (--pending.varDelay <= 0) {
            pendingOffside = null;
            startVarReview(pending, null);
        }
        return;
    }
    if (pending.candidateInfo && pending.age > VAR_CANDIDATE_FRAMES) {
        // Não virou gol nem chance clara: sem VAR. Se estava impedido por
        // pouco, o bandeirinha levanta atrasado; se legal, segue.
        pendingOffside = null;
        if (pending.candidateInfo.offside) {
            startOffsideStoppage(pending.candidateInfo, 'IMPEDIMENTO!');
        }
        return;
    }
    if (!pending.candidateInfo && pending.age > 900) pendingOffside = null;
}

function resetOffsideVarState() {
    pendingOffside = null;
    varReview = null;
    offsideStoppage = null;
    varCount = 0;
    varCooldownFrames = 0;
    varNextInitialDecision = 'OFFSIDE';
    bypassNextGoalVar = false;
    const btn = document.getElementById('btn-skip-var');
    if (btn) btn.style.display = 'none';
}

if (typeof document !== 'undefined' && document.getElementById) {
    const skipVarBtn = document.getElementById('btn-skip-var');
    if (skipVarBtn) skipVarBtn.addEventListener('click', skipVarReview);
}
