// ======================================================
// ÁREA TÉCNICA — painel lateral durante a partida
// ======================================================
// O jogo CONTINUA enquanto o painel está aberto. No modo 1 jogador, a CPU
// assume o time do usuário nesse período; no modo treinador, ela já controla
// o time o tempo todo. Substituições e troca de esquema ficam PENDENTES e
// só entram em vigor ao fechar o painel (botão fechar, tecla T ou botão
// ÁREA TÉCNICA). Descartar fecha sem aplicar nada.
let technicalAreaOpen = false;
let technicalPendingFormation = null;
let technicalPendingSubs = []; // [{ outPlayer, incoming }]
let technicalPickingPlayer = null;
let technicalPendingTactics = null; // tática pendente: só vale ao fechar
let technicalTab = 'TEAM'; // 'TEAM' (esquema/subs) | 'TACTICS'

const technicalPanelEl = document.getElementById('technical-panel');
const technicalBtnEl = document.getElementById('btn-technical');

function canOpenTechnicalArea() {
    return (gameMode === 'PVC' || gameMode === 'COACH') && allPlayers.length > 0 &&
        (matchState === 'PLAYING' || (matchState === 'PAUSED' && matchStateBeforePause === 'PLAYING'));
}
function showTechnicalButton() {
    if (technicalBtnEl) technicalBtnEl.style.display = (gameMode === 'PVC' || gameMode === 'COACH') ? 'flex' : 'none';
}
function hideTechnicalButton() {
    if (technicalBtnEl) technicalBtnEl.style.display = 'none';
}

function openTechnicalArea() {
    if (technicalAreaOpen || !canOpenTechnicalArea()) return false;
    // Um painel por vez: se a pausa estiver aberta, ela sai e o jogo volta
    // a rodar com a área técnica aberta.
    if (matchState === 'PAUSED') resumeGame();
    if (pauseOverlayEl) pauseOverlayEl.style.display = 'none';
    technicalAreaOpen = true;
    technicalPendingFormation = playerFormation;
    technicalPendingSubs = [];
    technicalPickingPlayer = null;
    technicalPendingTactics = cloneTactics(teamTactics[1]);
    // Solta qualquer tecla de ação carregada: o controle agora é da CPU.
    Object.keys(keys).forEach(k => { keys[k] = false; });
    allPlayers.forEach(p => {
        p.isActive = false;
        p.isChargingShoot = false; p.isChargingLongPass = false; p.chargeAmount = 0;
        p.shootKeyWasDown = false; p.passKeyWasDown = false; p.launchKeyWasDown = false;
    });
    activePlayer = null;
    if (technicalPanelEl) technicalPanelEl.style.display = 'flex';
    renderTechnicalArea();
    return true;
}

function closeTechnicalArea(applyChanges) {
    if (!technicalAreaOpen) return false;
    const pendingFormation = technicalPendingFormation;
    const pendingSubs = technicalPendingSubs.slice();
    const pendingTactics = technicalPendingTactics;
    technicalAreaOpen = false;
    technicalPendingFormation = null;
    technicalPendingSubs = [];
    technicalPickingPlayer = null;
    technicalPendingTactics = null;
    if (technicalPanelEl) technicalPanelEl.style.display = 'none';
    if (applyChanges) {
        const formationChanged = !!(pendingFormation && pendingFormation !== playerFormation);
        // Primeiro as substituições, depois o esquema novo reposiciona quem
        // ficou/entrou. Tudo só agora, com o painel já fechado.
        pendingSubs.forEach(sub => applyTechnicalSubstitution(sub));
        if (formationChanged) applyFormationChange(pendingFormation);
        const tacticsChanged = !!(pendingTactics && !tacticsEqual(pendingTactics, teamTactics[1]));
        if (tacticsChanged) applyUserTactics(pendingTactics, true);
        if (pendingSubs.length || formationChanged || tacticsChanged) {
            matchMessage = 'ÁREA TÉCNICA: MUDANÇAS APLICADAS!';
            messageTimer = Math.max(messageTimer, 110);
        }
    }
    return true;
}

function toggleTechnicalArea() {
    if (technicalAreaOpen) return closeTechnicalArea(true);
    return openTechnicalArea();
}

// Chamado nas transições de tempo/fim de jogo: nunca deixa painel aberto
// sobre a tela de estatísticas. No intervalo, aplica (vale para o 2º tempo);
// no fim de jogo, descarta.
function settleTechnicalAreaForTransition(isFullTime) {
    if (!technicalAreaOpen) return;
    closeTechnicalArea(!isFullTime);
}

function projectedTechnicalStarters() {
    // Quem estaria em campo se o painel fechasse agora (para a lista refletir
    // as trocas pendentes sem tocar no jogo de verdade).
    return allPlayers.filter(p => p.teamId === 1).map(p => {
        const sub = technicalPendingSubs.find(s => s.outPlayer === p);
        return sub
            ? { fieldPlayer: p, name: sub.incoming.name, number: sub.incoming.number, pos: sub.incoming.pos, overall: sub.incoming.overall, pendingIn: true }
            : { fieldPlayer: p, name: p.pname, number: p.number, pos: p.pos, overall: p.overall, pendingIn: false };
    });
}
function projectedTechnicalBench() {
    const pendingIn = technicalPendingSubs.map(s => s.incoming);
    const pendingOut = technicalPendingSubs.map(s => ({
        name: s.outPlayer.pname, number: s.outPlayer.number, pos: s.outPlayer.pos,
        attrs: s.outPlayer.attrs, overall: s.outPlayer.overall, pendingOut: true
    }));
    return (teamBenches[1] || []).filter(p => pendingIn.indexOf(p) === -1).concat(pendingOut);
}
function technicalSubsRemaining() {
    return Math.max(0, MAX_SUBSTITUTIONS - teamSubsUsed[1] - technicalPendingSubs.length);
}

function queueTechnicalSubstitution(outPlayer, incoming) {
    if (!outPlayer || !incoming) return false;
    if (technicalSubsRemaining() <= 0) return false;
    if (technicalPendingSubs.some(s => s.outPlayer === outPlayer || s.incoming === incoming)) return false;
    technicalPendingSubs.push({ outPlayer, incoming });
    technicalPickingPlayer = null;
    renderTechnicalArea();
    return true;
}
function cancelTechnicalSubstitution(index) {
    technicalPendingSubs.splice(index, 1);
    renderTechnicalArea();
}

function applyTechnicalSubstitution(sub) {
    const onField = allPlayers.filter(p => p.teamId === 1);
    const fieldIndex = onField.indexOf(sub.outPlayer);
    const benchIndex = (teamBenches[1] || []).indexOf(sub.incoming);
    if (fieldIndex === -1 || benchIndex === -1) return false;
    return performManualSubstitution(fieldIndex, benchIndex);
}

// Troca de esquema: cada jogador em campo recebe o slot mais compatível da
// formação nova (goleiro continua goleiro) e a posição-base desliza aos
// poucos até lá (transição no step), sem teleporte.
function applyFormationChange(newFormation) {
    const side = teamDefendingLeft === 1 ? 1 : 2;
    const slots = getFormationCoordinates(newFormation, side);
    const field = allPlayers.filter(p => p.teamId === 1);
    if (slots.length !== field.length) return false;
    const remaining = field.slice();
    const assignments = slots.map(slot => {
        let best = null, bestScore = Infinity;
        remaining.forEach(p => {
            const rolePenalty = p.role === slot.role ? 0 : (slot.role === 'GK' || p.role === 'GK' ? 100000 : 900);
            const posPenalty = p.pos === slot.pos ? 0 : 260;
            const dist = Math.hypot(fx(slot.p[0]) - p.baseX, fy(slot.p[1]) - p.baseY);
            const score = rolePenalty + posPenalty + dist;
            if (score < bestScore) { bestScore = score; best = p; }
        });
        remaining.splice(remaining.indexOf(best), 1);
        return { player: best, slot };
    });
    assignments.forEach(({ player, slot }, i) => {
        player.role = slot.role;
        player.slotIndex = i;
        player.targetBaseX = fx(slot.p[0]);
        player.targetBaseY = fy(slot.p[1]);
        player.markTarget = null;
    });
    playerFormation = newFormation;
    manualLineupFormation = newFormation;
    return true;
}

function technicalRow(opts) {
    const row = document.createElement('div');
    row.className = 'technical-row' + (opts.pending ? ' pending' : '') + (opts.selected ? ' selected' : '');
    const badge = document.createElement('span');
    badge.className = 'lineup-row-badge';
    badge.style.background = lineupPosColor(opts.pos);
    badge.style.color = (typeof isLightColor === 'function' && isLightColor(lineupPosColor(opts.pos))) ? '#101010' : '#fff';
    badge.innerText = lineupPosShort(opts.pos);
    row.appendChild(badge);
    const info = document.createElement('div');
    info.className = 'lineup-row-info';
    const name = document.createElement('span');
    name.className = 'lineup-row-name';
    name.innerText = `#${opts.number} ${opts.name}`;
    const sub = document.createElement('span');
    sub.className = 'lineup-row-sub';
    sub.innerText = opts.sub || lineupPosLabel(opts.pos);
    info.appendChild(name); info.appendChild(sub);
    row.appendChild(info);
    const ovr = document.createElement('span');
    ovr.className = 'lineup-row-ovr';
    ovr.style.color = getOverallColor(opts.overall);
    ovr.innerText = opts.overall;
    row.appendChild(ovr);
    if (opts.buttonLabel) {
        const btn = document.createElement('button');
        btn.className = 'lineup-row-btn';
        btn.innerText = opts.buttonLabel;
        btn.disabled = !!opts.disabled;
        btn.addEventListener('click', opts.onClick);
        row.appendChild(btn);
    }
    return row;
}

function renderTechnicalArea() {
    if (!technicalPanelEl || !technicalAreaOpen) return;
    const statusEl = document.getElementById('technical-status');
    const formationEl = document.getElementById('technical-formations');
    const pendingEl = document.getElementById('technical-pending');
    const listEl = document.getElementById('technical-list');
    if (!statusEl || !formationEl || !pendingEl || !listEl) return;

    statusEl.innerText = gameMode === 'COACH'
        ? 'MODO TREINADOR · CPU CONTROLA O TIME'
        : 'JOGO RODANDO · CPU ASSUMIU SEU TIME';
    document.getElementById('technical-team').innerText = myTeamData ? myTeamData.name : '';

    const teamTabEl = document.getElementById('technical-team-tab');
    const tacticsTabEl = document.getElementById('technical-tactics-tab');
    const teamTabBtn = document.getElementById('btn-technical-tab-team');
    const tacticsTabBtn = document.getElementById('btn-technical-tab-tactics');
    if (teamTabEl) teamTabEl.style.display = technicalTab === 'TEAM' ? 'flex' : 'none';
    if (tacticsTabEl) tacticsTabEl.style.display = technicalTab === 'TACTICS' ? 'flex' : 'none';
    if (teamTabBtn) teamTabBtn.classList.toggle('active', technicalTab === 'TEAM');
    if (tacticsTabBtn) tacticsTabBtn.classList.toggle('active', technicalTab === 'TACTICS');
    if (technicalTab === 'TACTICS' && technicalPendingTactics) {
        renderTacticsEditor(document.getElementById('technical-tactics'),
            technicalPendingTactics, () => renderTechnicalPending());
    }

    formationEl.innerHTML = '';
    ['4-4-2', '4-3-3', '4-2-4', '4-5-1', '5-4-1', '3-5-2', '3-4-3'].forEach(form => {
        const btn = document.createElement('button');
        btn.className = 'technical-form-btn' + (form === technicalPendingFormation ? ' active' : '');
        btn.innerText = form;
        btn.addEventListener('click', () => { technicalPendingFormation = form; renderTechnicalArea(); });
        formationEl.appendChild(btn);
    });

    const changes = [];
    if (technicalPendingFormation !== playerFormation) {
        changes.push(`Esquema ${playerFormation} → ${technicalPendingFormation}`);
    }
    technicalPendingSubs.forEach((sub, i) => {
        changes.push(`Sai ${sub.outPlayer.pname} · entra ${sub.incoming.name} (cancelar ${i + 1})`);
    });
    if (technicalPendingTactics && !tacticsEqual(technicalPendingTactics, teamTactics[1])) {
        changes.push(`Tática → ${tacticSummary(technicalPendingTactics)}`);
    }
    pendingEl.innerHTML = '';
    const pendingTitle = document.createElement('div');
    pendingTitle.className = 'technical-pending-title';
    pendingTitle.innerText = changes.length
        ? 'PENDENTE — VALE AO FECHAR:'
        : 'SEM MUDANÇAS PENDENTES';
    pendingEl.appendChild(pendingTitle);
    technicalPendingSubs.forEach((sub, i) => {
        const line = document.createElement('button');
        line.className = 'technical-pending-line';
        line.innerText = `✕ Sai ${sub.outPlayer.pname} · entra ${sub.incoming.name}`;
        line.title = 'Cancelar esta substituição pendente';
        line.addEventListener('click', () => cancelTechnicalSubstitution(i));
        pendingEl.appendChild(line);
    });
    if (technicalPendingFormation !== playerFormation) {
        const line = document.createElement('div');
        line.className = 'technical-pending-line static';
        line.innerText = `Esquema ${playerFormation} → ${technicalPendingFormation}`;
        pendingEl.appendChild(line);
    }
    if (technicalPendingTactics && !tacticsEqual(technicalPendingTactics, teamTactics[1])) {
        const line = document.createElement('div');
        line.className = 'technical-pending-line static';
        line.innerText = `Tática → ${tacticSummary(technicalPendingTactics)}`;
        pendingEl.appendChild(line);
    }

    listEl.innerHTML = '';
    const remaining = technicalSubsRemaining();
    const head = document.createElement('div');
    head.className = 'technical-list-head';
    head.innerText = technicalPickingPlayer
        ? `QUEM ENTRA NO LUGAR DE ${technicalPickingPlayer.pname.toUpperCase()}?`
        : `EM CAMPO · SUBS RESTANTES: ${remaining}/${MAX_SUBSTITUTIONS}`;
    listEl.appendChild(head);

    if (technicalPickingPlayer) {
        const bench = projectedTechnicalBench().filter(p => !p.pendingOut);
        if (!bench.length) {
            const empty = document.createElement('div');
            empty.className = 'lineup-empty';
            empty.innerText = 'BANCO VAZIO';
            listEl.appendChild(empty);
        }
        bench.slice().sort((a, b) => b.overall - a.overall).forEach(p => {
            listEl.appendChild(technicalRow({
                pos: p.pos, name: p.name, number: p.number, overall: p.overall,
                buttonLabel: 'ENTRAR',
                onClick: () => queueTechnicalSubstitution(technicalPickingPlayer, p)
            }));
        });
        const cancel = document.createElement('button');
        cancel.className = 'menu-btn menu-btn-alt technical-wide-btn';
        cancel.innerText = 'CANCELAR ESCOLHA';
        cancel.addEventListener('click', () => { technicalPickingPlayer = null; renderTechnicalArea(); });
        listEl.appendChild(cancel);
    } else {
        projectedTechnicalStarters().forEach(entry => {
            const alreadyPending = technicalPendingSubs.some(s => s.outPlayer === entry.fieldPlayer);
            listEl.appendChild(technicalRow({
                pos: entry.pos, name: entry.name, number: entry.number, overall: entry.overall,
                sub: entry.pendingIn ? 'ENTRA AO FECHAR' : `${lineupPosLabel(entry.pos)} · FÔLEGO ${Math.round(entry.fieldPlayer.stamina)}%`,
                pending: entry.pendingIn,
                buttonLabel: 'SUBSTITUIR',
                disabled: remaining <= 0 || alreadyPending,
                onClick: () => { technicalPickingPlayer = entry.fieldPlayer; renderTechnicalArea(); }
            }));
        });
        const benchHead = document.createElement('div');
        benchHead.className = 'technical-list-head';
        benchHead.innerText = 'BANCO';
        listEl.appendChild(benchHead);
        projectedTechnicalBench().forEach(p => {
            listEl.appendChild(technicalRow({
                pos: p.pos, name: p.name, number: p.number, overall: p.overall,
                sub: p.pendingOut ? 'SAI AO FECHAR' : lineupPosLabel(p.pos),
                pending: !!p.pendingOut
            }));
        });
    }
}

if (technicalBtnEl) technicalBtnEl.addEventListener('click', toggleTechnicalArea);
const technicalCloseEl = document.getElementById('btn-technical-close');
if (technicalCloseEl) technicalCloseEl.addEventListener('click', () => closeTechnicalArea(true));
const technicalApplyEl = document.getElementById('btn-technical-apply');
if (technicalApplyEl) technicalApplyEl.addEventListener('click', () => closeTechnicalArea(true));
const technicalDiscardEl = document.getElementById('btn-technical-discard');
if (technicalDiscardEl) technicalDiscardEl.addEventListener('click', () => closeTechnicalArea(false));
const technicalPauseEl = document.getElementById('btn-technical-pause');
if (technicalPauseEl) technicalPauseEl.addEventListener('click', () => {
    closeTechnicalArea(true);
    pauseGame();
});

const technicalTabTeamBtn = document.getElementById('btn-technical-tab-team');
if (technicalTabTeamBtn) technicalTabTeamBtn.addEventListener('click', () => {
    technicalTab = 'TEAM'; renderTechnicalArea();
});
const technicalTabTacticsBtn = document.getElementById('btn-technical-tab-tactics');
if (technicalTabTacticsBtn) technicalTabTacticsBtn.addEventListener('click', () => {
    technicalTab = 'TACTICS'; renderTechnicalArea();
});
// Redesenha só a faixa de pendentes (usado ao mexer nos sliders de tática,
// sem reconstruir o editor no meio do arrasto).
function renderTechnicalPending() {
    if (!technicalAreaOpen) return;
    const pendingEl = document.getElementById('technical-pending');
    if (!pendingEl) return;
    const hasChanges = technicalPendingFormation !== playerFormation ||
        technicalPendingSubs.length > 0 ||
        (technicalPendingTactics && !tacticsEqual(technicalPendingTactics, teamTactics[1]));
    pendingEl.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'technical-pending-title';
    title.innerText = hasChanges ? 'PENDENTE — VALE AO FECHAR:' : 'SEM MUDANÇAS PENDENTES';
    pendingEl.appendChild(title);
    technicalPendingSubs.forEach((sub, i) => {
        const line = document.createElement('button');
        line.className = 'technical-pending-line';
        line.innerText = `✕ Sai ${sub.outPlayer.pname} · entra ${sub.incoming.name}`;
        line.title = 'Cancelar esta substituição pendente';
        line.addEventListener('click', () => cancelTechnicalSubstitution(i));
        pendingEl.appendChild(line);
    });
    if (technicalPendingFormation !== playerFormation) {
        const line = document.createElement('div');
        line.className = 'technical-pending-line static';
        line.innerText = `Esquema ${playerFormation} → ${technicalPendingFormation}`;
        pendingEl.appendChild(line);
    }
    if (technicalPendingTactics && !tacticsEqual(technicalPendingTactics, teamTactics[1])) {
        const line = document.createElement('div');
        line.className = 'technical-pending-line static';
        line.innerText = `Tática → ${tacticSummary(technicalPendingTactics)}`;
        pendingEl.appendChild(line);
    }
}
