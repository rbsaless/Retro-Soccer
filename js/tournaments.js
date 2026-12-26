// ======================================================
// CAMPEONATOS — COPA DO MUNDO E BRASILEIRÃO
// ======================================================

let wcTournament = null;
let brTournament = null;
let activeChampionship = null; 
let tournamentPendingCallback = null;
let tournamentCoachMode = false; // modo treinador nos campeonatos
const speedControlsEl = document.getElementById('speed-controls');

document.getElementById('btn-championships').addEventListener('click', () => {
    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('championship-list').style.display = 'flex';
    playMenuMusic();
});
document.getElementById('btn-champ-back').addEventListener('click', () => {
    document.getElementById('championship-list').style.display = 'none';
    document.getElementById('main-menu').style.display = 'flex';
    audioManager.stop();
    playMenuMusic();
});
document.getElementById('btn-wc').addEventListener('click', () => {
    document.getElementById('championship-list').style.display = 'none';
    document.getElementById('wc-mode-selection').style.display = 'flex';
    playWorldCupMusic();
});
document.getElementById('btn-wc-mode-back').addEventListener('click', () => {
    document.getElementById('wc-mode-selection').style.display = 'none';
    document.getElementById('championship-list').style.display = 'flex';
    audioManager.stop();
    playMenuMusic();
});

document.getElementById('btn-wc-play').addEventListener('click', () => {
    tournamentCoachMode = false;
    document.getElementById('wc-mode-selection').style.display = 'none';
    pendingModeForDiff = 'WC';
    document.getElementById('difficulty-selection').style.display = 'flex';
});
document.getElementById('btn-wc-coach').addEventListener('click', () => {
    tournamentCoachMode = true;
    document.getElementById('wc-mode-selection').style.display = 'none';
    pendingModeForDiff = 'WC';
    document.getElementById('difficulty-selection').style.display = 'flex';
});
document.getElementById('btn-wc-watch').addEventListener('click', () => {
    tournamentCoachMode = false;
    document.getElementById('wc-mode-selection').style.display = 'none';
    initWorldCup(null);
    playWorldCupMusic();
});
document.getElementById('btn-br').addEventListener('click', () => {
    document.getElementById('championship-list').style.display = 'none';
    document.getElementById('br-mode-selection').style.display = 'flex';
    playBrasileiraoMusic();
});
document.getElementById('btn-br-mode-back').addEventListener('click', () => {
    document.getElementById('br-mode-selection').style.display = 'none';
    document.getElementById('championship-list').style.display = 'flex';
    audioManager.stop();
    playMenuMusic();
});

document.getElementById('btn-br-play').addEventListener('click', () => {
    tournamentCoachMode = false;
    document.getElementById('br-mode-selection').style.display = 'none';
    pendingModeForDiff = 'BR';
    document.getElementById('difficulty-selection').style.display = 'flex';
});
document.getElementById('btn-br-coach').addEventListener('click', () => {
    tournamentCoachMode = true;
    document.getElementById('br-mode-selection').style.display = 'none';
    pendingModeForDiff = 'BR';
    document.getElementById('difficulty-selection').style.display = 'flex';
});
document.getElementById('btn-br-watch').addEventListener('click', () => {
    tournamentCoachMode = false;
    document.getElementById('br-mode-selection').style.display = 'none';
    initBrasileirao(null);
    playBrasileiraoMusic();
});
document.getElementById('btn-champion-restart').addEventListener('click', () => {
    audioManager.stop();
    location.reload();
});

// ======================================================
// SORTEIO DE GRUPOS DA COPA (ALEATÓRIO OU MANUAL)
// ======================================================
let customWCGroups = null; // null = sorteia os grupos aleatoriamente a cada nova Copa
let wcDraft = null;        // estado de edição da tela de sorteio manual
let drawSelectedTeam = null;

function allWCTeamIds() {
    return Object.keys(WC_GROUPS).reduce((arr, l) => arr.concat(WC_GROUPS[l]), []);
}

function updateWCGroupsStatus() {
    const el = document.getElementById('wc-groups-status');
    if (el) el.innerText = customWCGroups ? '(MANUAL)' : '(ALEATÓRIO)';
}

const btnWcGroups = document.getElementById('btn-wc-groups');
if (btnWcGroups) btnWcGroups.addEventListener('click', () => {
    document.getElementById('wc-mode-selection').style.display = 'none';
    openGroupDraw();
});
const btnDrawBack = document.getElementById('btn-draw-back');
if (btnDrawBack) btnDrawBack.addEventListener('click', () => {
    document.getElementById('wc-group-draw').style.display = 'none';
    document.getElementById('wc-mode-selection').style.display = 'flex';
});
const btnDrawRandom = document.getElementById('btn-draw-random');
if (btnDrawRandom) btnDrawRandom.addEventListener('click', () => {
    randomizeDraft();
    renderGroupDraw();
});
const btnDrawReset = document.getElementById('btn-draw-reset');
if (btnDrawReset) btnDrawReset.addEventListener('click', () => {
    wcDraft = {};
    Object.keys(WC_GROUPS).forEach(l => wcDraft[l] = [null, null, null, null]);
    drawSelectedTeam = null;
    renderGroupDraw();
});
const btnDrawConfirm = document.getElementById('btn-draw-confirm');
if (btnDrawConfirm) btnDrawConfirm.addEventListener('click', () => {
    const complete = Object.keys(wcDraft).every(l => wcDraft[l].every(slot => slot !== null));
    if (!complete) return;
    customWCGroups = {};
    Object.keys(wcDraft).forEach(l => customWCGroups[l] = wcDraft[l].slice());
    updateWCGroupsStatus();
    document.getElementById('wc-group-draw').style.display = 'none';
    document.getElementById('wc-mode-selection').style.display = 'flex';
});

function openGroupDraw() {
    const source = customWCGroups || WC_GROUPS;
    wcDraft = {};
    Object.keys(WC_GROUPS).forEach(l => {
        const src = source[l] || [];
        wcDraft[l] = [0, 1, 2, 3].map(i => src[i] || null);
    });
    drawSelectedTeam = null;
    document.getElementById('wc-group-draw').style.display = 'flex';
    renderGroupDraw();
}

function randomizeDraft() {
    const shuffled = shuffleArr(allWCTeamIds());
    wcDraft = {};
    Object.keys(WC_GROUPS).forEach((letter, gi) => {
        wcDraft[letter] = shuffled.slice(gi * 4, gi * 4 + 4);
    });
    drawSelectedTeam = null;
}

function draftedTeamIdSet() {
    const used = new Set();
    Object.values(wcDraft).forEach(slots => slots.forEach(id => { if (id) used.add(id); }));
    return used;
}

function renderGroupDraw() {
    const groupsEl = document.getElementById('draw-groups');
    const poolEl = document.getElementById('draw-pool');
    const subtitleEl = document.getElementById('draw-subtitle');

    const used = draftedTeamIdSet();
    const pool = allWCTeamIds().filter(id => !used.has(id));

    let groupsHTML = '';
    Object.keys(wcDraft).forEach(letter => {
        const slots = wcDraft[letter];
        const full = slots.every(s => s !== null);
        groupsHTML += `<div class="draw-group-box${full ? ' full' : ''}"><div class="draw-group-title">GRUPO ${letter}</div>`;
        slots.forEach((id, i) => {
            if (id) {
                groupsHTML += `<div class="draw-slot filled" data-letter="${letter}" data-slot="${i}"><span class="crest" style="background:${teamsData[id].shirt};box-shadow:inset 0 0 0 3px ${teamsData[id].trim};"></span>${teamsData[id].name}</div>`;
            } else {
                groupsHTML += `<div class="draw-slot" data-letter="${letter}" data-slot="${i}">VAZIO</div>`;
            }
        });
        groupsHTML += `</div>`;
    });
    groupsEl.innerHTML = groupsHTML;

    let poolHTML = '';
    pool.forEach(id => {
        const sel = drawSelectedTeam === id ? ' selected' : '';
        poolHTML += `<div class="draw-chip${sel}" data-team="${id}"><span class="crest" style="background:${teamsData[id].shirt};box-shadow:inset 0 0 0 3px ${teamsData[id].trim};"></span>${teamsData[id].name}</div>`;
    });
    poolEl.innerHTML = pool.length ? poolHTML : '<span style="color:#666;font-size:9px;">TODAS AS SELEÇÕES FORAM ALOCADAS</span>';

    if (subtitleEl) {
        subtitleEl.innerText = drawSelectedTeam
            ? `CLIQUE EM UM SLOT PARA COLOCAR ${teamsData[drawSelectedTeam].name}`
            : 'SELECIONE UMA SELEÇÃO E CLIQUE NO GRUPO';
    }

    poolEl.querySelectorAll('.draw-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const id = chip.getAttribute('data-team');
            drawSelectedTeam = (drawSelectedTeam === id) ? null : id;
            renderGroupDraw();
        });
    });

    groupsEl.querySelectorAll('.draw-slot').forEach(slot => {
        slot.addEventListener('click', () => {
            const letter = slot.getAttribute('data-letter');
            const idx = parseInt(slot.getAttribute('data-slot'), 10);
            const current = wcDraft[letter][idx];
            if (current) {
                wcDraft[letter][idx] = null;
                drawSelectedTeam = current;
            } else if (drawSelectedTeam) {
                wcDraft[letter][idx] = drawSelectedTeam;
                drawSelectedTeam = null;
            }
            renderGroupDraw();
        });
    });

    const confirmBtn = document.getElementById('btn-draw-confirm');
    const complete = Object.keys(wcDraft).every(l => wcDraft[l].every(s => s !== null));
    if (confirmBtn) confirmBtn.disabled = !complete;
}

updateWCGroupsStatus();

function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

function buildGroupFixtures(teams) {
    const pairsByRound = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
    const fixtures = [];
    pairsByRound.forEach((pairs, ri) => {
        pairs.forEach(([i, j]) => {
            fixtures.push({ round: ri + 1, home: teams[i], away: teams[j], played: false, hg: 0, ag: 0 });
        });
    });
    return fixtures;
}

function initWorldCup(myTeamId) {
    activeChampionship = 'WC';
    const groups = {};
    const groupSource = customWCGroups || WC_GROUPS;
    Object.keys(WC_GROUPS).forEach(letter => {
        const teams = shuffleArr(groupSource[letter]);
        groups[letter] = { teams, fixtures: buildGroupFixtures(teams) };
    });
    wcTournament = {
        myTeamId: myTeamId || null,
        stage: 'GROUPS',
        groupRound: 1,
        groups,
        knockout: { R16: [], QF: [], SF: [], FINAL: null, THIRD: null },
        champion: null
    };
    showTournamentHub();
}

function groupTable(letter) {
    const g = wcTournament.groups[letter];
    const table = {};
    g.teams.forEach(id => table[id] = { id, pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
    g.fixtures.filter(f => f.played).forEach(f => {
        const h = table[f.home], a = table[f.away];
        h.pj++; a.pj++; h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg;
        if (f.hg > f.ag) { h.w++; h.pts += 3; a.l++; }
        else if (f.hg < f.ag) { a.w++; a.pts += 3; h.l++; }
        else { h.d++; a.d++; h.pts++; a.pts++; }
    });
    return Object.values(table).sort((x, y) =>
        (y.pts - x.pts) || ((y.gf - y.ga) - (x.gf - x.ga)) || (y.gf - x.gf) || teamsData[x.id].name.localeCompare(teamsData[y.id].name)
    );
}

function simulateScore() {
    const pool = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5];
    return pool[Math.floor(Math.random() * pool.length)];
}
function simulateFixture(f) { f.hg = simulateScore(); f.ag = simulateScore(); f.played = true; }

function resolvePenalties() {
    let h = 0, a = 0;
    for (let i = 0; i < 5; i++) { if (Math.random() < 0.76) h++; if (Math.random() < 0.76) a++; }
    let guard = 0;
    while (h === a && guard < 20) { if (Math.random() < 0.7) h++; if (Math.random() < 0.7) a++; guard++; }
    if (h === a) h++;
    return { h, a };
}

function finalizeKnockout(f) {
    f.played = true;
    if (f.hg === f.ag) {
        const pen = resolvePenalties();
        f.pen = pen;
        f.winner = pen.h > pen.a ? f.home : f.away;
    } else {
        f.pen = null;
        f.winner = f.hg > f.ag ? f.home : f.away;
    }
}
function simulateKnockoutFixture(f) { f.hg = simulateScore(); f.ag = simulateScore(); finalizeKnockout(f); }

function startVisualMatch(homeId, awayId, cvcMode, onComplete, context) {
    myTeamData = teamsData[homeId];
    oppTeamData = teamsData[awayId];
    // BUG CORRIGIDO: faltava atualizar os IDs dos times (só os objetos de dados
    // eram trocados). finishMatchSetup() usa myTeamId/oppTeamId — não
    // myTeamData/oppTeamData — pra gerar os elencos de cada partida; sem isso,
    // os elencos vinham de times errados/nulos, o setup da partida quebrava e
    // o jogo travava no verde de fundo do canvas (o gameLoop nunca começava).
    myTeamId = homeId;
    oppTeamId = awayId;
    gameMode = cvcMode === 'COACH' ? 'COACH' : (cvcMode ? 'CVC' : 'PVC');
    scoreMyTeam = 0; scoreOppTeam = 0;
    currentHalf = 1;
    matchTimer = HALF_DURATION;
    isGoalScored = false;
    matchMessage = ''; messageTimer = 0;
    stats = { possession1: 0, possession2: 0, possessionNeutral: 0, shots1: 0, shots2: 0 };
    tournamentPendingCallback = onComplete;
    resetReplayPenaltyState();

    ['main-menu', 'mode-selection', 'team-selection', 'championship-list', 'wc-mode-selection', 'wc-group-draw', 'br-mode-selection', 'tournament-hub', 'champion-screen', 'stats-screen', 'difficulty-selection', 'formation-selection', 'pause-overlay', 'technical-panel', 'prematch-settings', 'penalty-panel', 'btn-skip-replay', 'btn-skip-var'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
    matchStateBeforePause = null;
    technicalAreaOpen = false;
    hideTechnicalButton();

    if (gameMode === 'CVC' || gameMode === 'COACH') {
        gameSpeed = 1;
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btn-speed-1').classList.add('active');
        speedControlsEl.style.display = 'flex';
    } else {
        speedControlsEl.style.display = 'none';
    }
    // Pré-jogo também no campeonato: tempo de jogo e prorrogação valem;
    // empate é travado pela fase (grupos empatam, mata-mata decide).
    openPreMatchSettings(context || { kind: 'GROUP', knockout: false }, () => {
        setupMatch();
        startGameLoop();
    }, () => {
        tournamentPendingCallback = null;
        showTournamentHub();
    });
}

function watchFixture(f) {
    const playerIsHome = wcTournament.myTeamId === f.home;
    const playerIsAway = wcTournament.myTeamId === f.away;
    const isMine = playerIsHome || playerIsAway;
    const cvc = isMine ? (tournamentCoachMode ? 'COACH' : false) : true;
    const engineHomeId = playerIsAway ? f.away : f.home;
    const engineAwayId = playerIsAway ? f.home : f.away;
    startVisualMatch(engineHomeId, engineAwayId, cvc, (scoreA, scoreB, result) => {
        if (playerIsAway) { f.ag = scoreA; f.hg = scoreB; }
        else { f.hg = scoreA; f.ag = scoreB; }
        if (wcTournament.stage === 'GROUPS') {
            f.played = true;
        } else if (result && result.penalties) {
            // Disputa jogável/animada: o vencedor real chega ao chaveamento.
            f.played = true;
            f.pen = playerIsAway
                ? { h: result.penalties.score2, a: result.penalties.score1 }
                : { h: result.penalties.score1, a: result.penalties.score2 };
            f.winner = result.penalties.winnerTeam === 1 ? engineHomeId : engineAwayId;
        } else if (f.hg !== f.ag) {
            f.played = true;
            f.pen = null;
            f.winner = f.hg > f.ag ? f.home : f.away;
        } else {
            finalizeKnockout(f); // rede de segurança: mata-mata nunca fica sem vencedor
        }
        showTournamentHub();
    }, wcTournament.stage === 'GROUPS'
        ? { kind: 'GROUP', knockout: false }
        : { kind: 'KNOCKOUT', knockout: true });
}

function simulateFixtureAction(f) {
    if (wcTournament.stage === 'GROUPS') simulateFixture(f);
    else simulateKnockoutFixture(f);
    renderTournamentHub();
}

function simulateAllRemainingInRound() {
    if (wcTournament.stage === 'GROUPS') {
        Object.keys(wcTournament.groups).forEach(letter => {
            wcTournament.groups[letter].fixtures.filter(f => f.round === wcTournament.groupRound && !f.played).forEach(f => simulateFixture(f));
        });
    } else if (wcTournament.stage === 'FINALS') {
        if (!wcTournament.knockout.THIRD.played) simulateKnockoutFixture(wcTournament.knockout.THIRD);
        if (!wcTournament.knockout.FINAL.played) simulateKnockoutFixture(wcTournament.knockout.FINAL);
    } else {
        wcTournament.knockout[wcTournament.stage].filter(f => !f.played).forEach(f => simulateKnockoutFixture(f));
    }
    renderTournamentHub();
}

function allRoundFixturesPlayed() {
    if (wcTournament.stage === 'GROUPS') {
        return Object.keys(wcTournament.groups).every(letter =>
            wcTournament.groups[letter].fixtures.filter(f => f.round === wcTournament.groupRound).every(f => f.played)
        );
    }
    if (wcTournament.stage === 'FINALS') return wcTournament.knockout.THIRD.played && wcTournament.knockout.FINAL.played;
    return wcTournament.knockout[wcTournament.stage].every(f => f.played);
}

function advanceStage() {
    if (wcTournament.stage === 'GROUPS') {
        if (wcTournament.groupRound < 3) { wcTournament.groupRound++; renderTournamentHub(); return; }
        const qualified = {};
        Object.keys(wcTournament.groups).forEach(letter => {
            const table = groupTable(letter);
            qualified[letter] = [table[0].id, table[1].id];
        });
        const pairs = [
            [qualified.A[0], qualified.B[1]], [qualified.C[0], qualified.D[1]],
            [qualified.E[0], qualified.F[1]], [qualified.G[0], qualified.H[1]],
            [qualified.B[0], qualified.A[1]], [qualified.D[0], qualified.C[1]],
            [qualified.F[0], qualified.E[1]], [qualified.H[0], qualified.G[1]]
        ];
        wcTournament.knockout.R16 = pairs.map(([home, away]) => ({ home, away, played: false, hg: 0, ag: 0, pen: null, winner: null }));
        wcTournament.stage = 'R16';
        renderTournamentHub();
    } else if (wcTournament.stage === 'R16') {
        const w = wcTournament.knockout.R16.map(f => f.winner);
        wcTournament.knockout.QF = [[w[0], w[1]], [w[2], w[3]], [w[4], w[5]], [w[6], w[7]]]
            .map(([home, away]) => ({ home, away, played: false, hg: 0, ag: 0, pen: null, winner: null }));
        wcTournament.stage = 'QF';
        renderTournamentHub();
    } else if (wcTournament.stage === 'QF') {
        const w = wcTournament.knockout.QF.map(f => f.winner);
        wcTournament.knockout.SF = [[w[0], w[1]], [w[2], w[3]]]
            .map(([home, away]) => ({ home, away, played: false, hg: 0, ag: 0, pen: null, winner: null }));
        wcTournament.stage = 'SF';
        renderTournamentHub();
    } else if (wcTournament.stage === 'SF') {
        const sf = wcTournament.knockout.SF;
        const winners = sf.map(f => f.winner);
        const losers = sf.map(f => f.home === f.winner ? f.away : f.home);
        wcTournament.knockout.FINAL = { home: winners[0], away: winners[1], played: false, hg: 0, ag: 0, pen: null, winner: null };
        wcTournament.knockout.THIRD = { home: losers[0], away: losers[1], played: false, hg: 0, ag: 0, pen: null, winner: null };
        wcTournament.stage = 'FINALS';
        renderTournamentHub();
    } else if (wcTournament.stage === 'FINALS') {
        wcTournament.champion = wcTournament.knockout.FINAL.winner;
        wcTournament.stage = 'DONE';
        showChampionScreen();
    }
}

function showTournamentHub() {
    ['main-menu', 'mode-selection', 'team-selection', 'championship-list', 'wc-mode-selection', 'wc-group-draw', 'br-mode-selection', 'champion-screen', 'stats-screen', 'difficulty-selection', 'formation-selection', 'prematch-settings', 'penalty-panel', 'btn-skip-replay', 'btn-skip-var'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
    speedControlsEl.style.display = 'none';
    hidePauseButton();
    hideTechnicalButton();
    if (technicalPanelEl) technicalPanelEl.style.display = 'none';
    technicalAreaOpen = false;
    document.getElementById('tournament-hub').style.display = 'flex';
    renderTournamentHub();
}

function stageLabel() {
    return {
        GROUPS: 'FASE DE GRUPOS — RODADA ' + wcTournament.groupRound + '/3',
        R16: 'OITAVAS DE FINAL', QF: 'QUARTAS DE FINAL', SF: 'SEMIFINAL', FINALS: 'FINAL & 3º LUGAR'
    }[wcTournament.stage] || '';
}

function matchRowHTML(f, idx, groupLetter, myTeamId) {
    const home = teamsData[f.home].name, away = teamsData[f.away].name;
    let scoreHTML;
    if (f.played) {
        let extra = '';
        if (f.pen) extra = ` <span style="color:#FFEA00;">(pen ${f.pen.h}-${f.pen.a})</span>`;
        scoreHTML = `<span class="wc-score">${f.hg} - ${f.ag}${extra}</span>`;
    } else {
        scoreHTML = `<span class="wc-actions">
            <button class="wc-btn wc-sim" data-idx="${idx}" data-group="${groupLetter || ''}">SIMULAR</button>
            <button class="wc-btn wc-watch" data-idx="${idx}" data-group="${groupLetter || ''}">ASSISTIR</button>
        </span>`;
    }
    const highlight = myTeamId && (f.home === myTeamId || f.away === myTeamId) ? ' wc-my-match' : '';
    return `<div class="wc-match-row${highlight}">
        <span class="wc-team-name">${groupLetter ? `<b>${groupLetter}</b> ` : ''}${home}</span>
        ${scoreHTML}
        <span class="wc-team-name wc-team-away">${away}</span>
    </div>`;
}

function fixtureFromButton(btn) {
    const idx = parseInt(btn.getAttribute('data-idx'), 10);
    const groupLetter = btn.getAttribute('data-group');
    if (wcTournament.stage === 'GROUPS') return wcTournament.groups[groupLetter].fixtures[idx];
    if (wcTournament.stage === 'FINALS') return idx === 0 ? wcTournament.knockout.THIRD : wcTournament.knockout.FINAL;
    return wcTournament.knockout[wcTournament.stage][idx];
}

function renderTournamentHub() {
    if (activeChampionship === 'BR') renderBRHub(); else renderWCHub();
}

function renderWCHub() {
    const el = document.getElementById('tournament-hub-content');
    let html = `<h2 class="menu-title" style="font-size:20px;margin-bottom:20px;">COPA DO MUNDO<br><span class="subtitle">${stageLabel()}</span></h2>`;

    if (wcTournament.stage === 'GROUPS') {
        html += `<div class="wc-groups-wrap">`;
        Object.keys(wcTournament.groups).forEach(letter => {
            const table = groupTable(letter);
            html += `<div class="wc-group-table"><div class="wc-group-title">GRUPO ${letter}</div><table><thead><tr><th></th><th>P</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr></thead><tbody>`;
            table.forEach(row => {
                const mine = wcTournament.myTeamId === row.id ? ' style="color:#FFEA00;"' : '';
                html += `<tr${mine}><td class="wc-tname">${teamsData[row.id].name}</td><td>${row.pts}</td><td>${row.w}</td><td>${row.d}</td><td>${row.l}</td><td>${row.gf - row.ga}</td></tr>`;
            });
            html += `</tbody></table></div>`;
        });
        html += `</div><div class="wc-fixtures-list">`;
        Object.keys(wcTournament.groups).forEach(letter => {
            wcTournament.groups[letter].fixtures.filter(f => f.round === wcTournament.groupRound).forEach(f => {
                const idx = wcTournament.groups[letter].fixtures.indexOf(f);
                html += matchRowHTML(f, idx, letter, wcTournament.myTeamId);
            });
        });
        html += `</div>`;
    } else if (wcTournament.stage === 'FINALS') {
        html += `<div class="wc-fixtures-list">`;
        html += `<div class="wc-fixture-heading">3º LUGAR</div>` + matchRowHTML(wcTournament.knockout.THIRD, 0, '', wcTournament.myTeamId);
        html += `<div class="wc-fixture-heading">FINAL</div>` + matchRowHTML(wcTournament.knockout.FINAL, 1, '', wcTournament.myTeamId);
        html += `</div>`;
    } else {
        html += `<div class="wc-fixtures-list">`;
        wcTournament.knockout[wcTournament.stage].forEach((f, idx) => { html += matchRowHTML(f, idx, '', wcTournament.myTeamId); });
        html += `</div>`;
    }

    const roundDone = allRoundFixturesPlayed();
    html += `<div class="menu-buttons" style="margin-top:24px;">`;
    if (!roundDone) {
        html += `<button id="btn-sim-round" class="menu-btn menu-btn-alt">SIMULAR RODADA TODA</button>`;
    } else {
        const nextLabel = wcTournament.stage === 'FINALS' ? 'VER CAMPEÃO' :
            (wcTournament.stage === 'GROUPS' && wcTournament.groupRound < 3 ? 'PRÓXIMA RODADA' : 'AVANÇAR DE FASE');
        html += `<button id="btn-advance" class="menu-btn">${nextLabel}</button>`;
    }
    html += `</div>`;

    el.innerHTML = html;

    el.querySelectorAll('.wc-sim').forEach(btn => btn.addEventListener('click', () => simulateFixtureAction(fixtureFromButton(btn))));
    el.querySelectorAll('.wc-watch').forEach(btn => btn.addEventListener('click', () => watchFixture(fixtureFromButton(btn))));
    const simRoundBtn = document.getElementById('btn-sim-round');
    if (simRoundBtn) simRoundBtn.addEventListener('click', simulateAllRemainingInRound);
    const advBtn = document.getElementById('btn-advance');
    if (advBtn) advBtn.addEventListener('click', advanceStage);
}

function showChampionScreen() {
    hidePauseButton();
    document.getElementById('tournament-hub').style.display = 'none';
    document.getElementById('champion-screen').style.display = 'flex';
    const championId = activeChampionship === 'BR' ? brTournament.champion : wcTournament.champion;
    const titleEl = document.querySelector('#champion-screen .menu-title');
    titleEl.innerHTML = activeChampionship === 'BR' ? '🇧🇷 CAMPEÃO BRASILEIRO 🇧🇷' : '🏆 CAMPEÃO 🏆';
    document.getElementById('champion-name').innerText = teamsData[championId].name;
}

// ======================================================
// CAMPEONATO BRASILEIRO
// ======================================================


function buildDoubleRoundRobin(teams) {
    const n = teams.length;
    const fixed = teams[0];
    let rotating = teams.slice(1);
    const turno1 = [];
    for (let r = 0; r < n - 1; r++) {
        const roundTeams = [fixed, ...rotating];
        const matches = [];
        for (let i = 0; i < n / 2; i++) {
            let home = roundTeams[i], away = roundTeams[n - 1 - i];
            if (r % 2 === 1) { const t = home; home = away; away = t; }
            matches.push({ home, away, played: false, hg: 0, ag: 0 });
        }
        turno1.push(matches);
        rotating.unshift(rotating.pop());
    }
    const turno2 = turno1.map(round => round.map(m => ({ home: m.away, away: m.home, played: false, hg: 0, ag: 0 })));
    return turno1.concat(turno2);
}

function initBrasileirao(myTeamId) {
    activeChampionship = 'BR';
    const shuffled = shuffleArr(BR_TEAM_IDS);
    brTournament = {
        myTeamId: myTeamId || null,
        currentRound: 1,
        rounds: buildDoubleRoundRobin(shuffled),
        champion: null
    };
    showTournamentHub();
}

function brStandings() {
    const table = {};
    BR_TEAM_IDS.forEach(id => table[id] = { id, pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
    brTournament.rounds.forEach(round => {
        round.filter(f => f.played).forEach(f => {
            const h = table[f.home], a = table[f.away];
            h.pj++; a.pj++; h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg;
            if (f.hg > f.ag) { h.w++; h.pts += 3; a.l++; }
            else if (f.hg < f.ag) { a.w++; a.pts += 3; h.l++; }
            else { h.d++; a.d++; h.pts++; a.pts++; }
        });
    });
    return Object.values(table).sort((x, y) =>
        (y.pts - x.pts) || ((y.gf - y.ga) - (x.gf - x.ga)) || (y.gf - x.gf) || (y.w - x.w) || teamsData[x.id].name.localeCompare(teamsData[y.id].name)
    );
}

function brRoundFixtures() { return brTournament.rounds[brTournament.currentRound - 1]; }
function brRoundDone() { return brRoundFixtures().every(f => f.played); }

function brSimulateFixture(f) { f.hg = simulateScore(); f.ag = simulateScore(); f.played = true; }

function brSimulateAllRemainingInRound() {
    brRoundFixtures().filter(f => !f.played).forEach(f => brSimulateFixture(f));
    renderTournamentHub();
}

function brWatchFixture(f) {
    const playerIsHome = brTournament.myTeamId === f.home;
    const playerIsAway = brTournament.myTeamId === f.away;
    const isMine = playerIsHome || playerIsAway;
    const cvc = isMine ? (tournamentCoachMode ? 'COACH' : false) : true;
    const engineHomeId = playerIsAway ? f.away : f.home;
    const engineAwayId = playerIsAway ? f.home : f.away;
    startVisualMatch(engineHomeId, engineAwayId, cvc, (scoreA, scoreB) => {
        if (playerIsAway) { f.ag = scoreA; f.hg = scoreB; } else { f.hg = scoreA; f.ag = scoreB; }
        f.played = true;
        showTournamentHub();
    }, { kind: 'LEAGUE', knockout: false });
}

function brAdvanceRound() {
    if (brTournament.currentRound < brTournament.rounds.length) {
        brTournament.currentRound++;
        renderTournamentHub();
    } else {
        brTournament.champion = brStandings()[0].id;
        showChampionScreen();
    }
}

function renderBRHub() {
    const el = document.getElementById('tournament-hub-content');
    const standings = brStandings();
    let html = `<h2 class="menu-title" style="font-size:20px;margin-bottom:20px;">CAMPEONATO BRASILEIRO<br><span class="subtitle">RODADA ${brTournament.currentRound}/${brTournament.rounds.length}</span></h2>`;

    html += `<div class="br-table-wrap"><table class="br-standings"><thead><tr><th>#</th><th></th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>SG</th><th>PTS</th></tr></thead><tbody>`;
    standings.forEach((row, i) => {
        const mine = brTournament.myTeamId === row.id ? ' style="color:#FFEA00;"' : '';
        let zoneClass = '';
        if (i < 4) zoneClass = ' class="br-libertadores"';
        else if (i < 6) zoneClass = ' class="br-libertadores2"';
        else if (i >= 16) zoneClass = ' class="br-relegation"';
        html += `<tr${zoneClass}${mine}><td>${i + 1}</td><td class="wc-tname">${teamsData[row.id].name}</td><td>${row.pj}</td><td>${row.w}</td><td>${row.d}</td><td>${row.l}</td><td>${row.gf - row.ga}</td><td><b>${row.pts}</b></td></tr>`;
    });
    html += `</tbody></table></div>`;

    html += `<div class="wc-fixtures-list" style="margin-top:20px;">`;
    brRoundFixtures().forEach((f, idx) => { html += matchRowHTML(f, idx, '', brTournament.myTeamId); });
    html += `</div>`;

    const roundDone = brRoundDone();
    html += `<div class="menu-buttons" style="margin-top:24px;">`;
    if (!roundDone) {
        html += `<button id="btn-sim-round" class="menu-btn menu-btn-alt">SIMULAR RODADA TODA</button>`;
    } else {
        const label = brTournament.currentRound < brTournament.rounds.length ? 'PRÓXIMA RODADA' : 'VER CAMPEÃO';
        html += `<button id="btn-advance" class="menu-btn">${label}</button>`;
    }
    html += `</div>`;

    el.innerHTML = html;
    el.querySelectorAll('.wc-sim').forEach(btn => btn.addEventListener('click', () => {
        brSimulateFixture(brRoundFixtures()[parseInt(btn.getAttribute('data-idx'), 10)]);
        renderTournamentHub();
    }));
    el.querySelectorAll('.wc-watch').forEach(btn => btn.addEventListener('click', () => {
        brWatchFixture(brRoundFixtures()[parseInt(btn.getAttribute('data-idx'), 10)]);
    }));
    const simBtn = document.getElementById('btn-sim-round');
    if (simBtn) simBtn.addEventListener('click', brSimulateAllRemainingInRound);
    const advBtn = document.getElementById('btn-advance');
    if (advBtn) advBtn.addEventListener('click', brAdvanceRound);
}