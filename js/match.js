// Este arquivo contém a lógica principal do jogo, incluindo o loop de atualização e renderização, gerenciamento de estados da partida, entrada do jogador e configuração inicial.
// Detalhando TUDO QUE ELE FAZ, basicamente ele define o canvas, configura o campo, gerencia o estado do jogo (menu, seleção de time, partida em andamento), lida com a entrada do teclado, atualiza a câmera, desenha o público e o estádio, e configura os jogadores em campo. Ele também gerencia a música de fundo e as estatísticas da partida.
const canvas = document.getElementById('pitchCanvas');
const ctx = canvas.getContext('2d');

// ======================================================
// MUNDO / CAMPO
// ======================================================
//const WORLD_W = 1800, WORLD_H = 1100;
// Campo aumentado em ~30% (mantendo a mesma proporção/moldura de arquibancada
// ao redor) em relação ao tamanho original, a pedido do usuário.
const WORLD_W = 2960, WORLD_H = 1960;
const FIELD_LEFT = 100, FIELD_RIGHT = 2860, FIELD_TOP = 100, FIELD_BOTTOM = 1760;

const FIELD_W = FIELD_RIGHT - FIELD_LEFT, FIELD_H = FIELD_BOTTOM - FIELD_TOP;
const FIELD_MID_X = FIELD_LEFT + FIELD_W / 2, FIELD_MID_Y = FIELD_TOP + FIELD_H / 2;

const GOAL_HALF = 104;
const GOAL_TOP = FIELD_MID_Y - GOAL_HALF, GOAL_BOTTOM = FIELD_MID_Y + GOAL_HALF;

// ------------------------------------------------------
// Marcações do campo (círculo central, grande área, pequena área etc.)
// Todas escaladas ~30% maiores que o tamanho original, na mesma proporção
// entre si (regra oficial de campo: raio do círculo = distância até a marca
// do pênalti, então o "arco" da grande área continua batendo certinho).
// ------------------------------------------------------
const CENTER_CIRCLE_RADIUS = 182;   // era 140
const PENALTY_BOX_DEPTH = 312;      // era 240 — profundidade da grande área
const PENALTY_BOX_HALF_H = 338;     // era 260 — meia-altura da grande área
const GOAL_BOX_DEPTH = 104;         // era 80  — profundidade da pequena área
const GOAL_BOX_HALF_H = 143;        // era 110 — meia-altura da pequena área
const PENALTY_SPOT_DIST = 208;      // era 160 — distância da marca do pênalti
const CORNER_ARC_RADIUS = 20;       // era 15
const GOAL_NET_DEPTH = 42;          // era 32  — profundidade visual da rede do gol
const fx = (p) => FIELD_LEFT + p * FIELD_W;
const fy = (p) => FIELD_TOP + p * FIELD_H;
const persp = (y) => 0.78 + 0.34 * clamp((y - FIELD_TOP) / FIELD_H, 0, 1);

const camera = { x: FIELD_MID_X, y: FIELD_MID_Y };
function updateCamera(targetX, targetY, ease) {
    camera.x = lerp(camera.x, targetX, ease);
    camera.y = lerp(camera.y, targetY, ease);
    camera.x = clamp(camera.x, canvas.width / 2, WORLD_W - canvas.width / 2);
    camera.y = clamp(camera.y, canvas.height / 2, WORLD_H - canvas.height / 2);
}

let myTeamData = null;
let oppTeamData = null;
let myTeamId = null;
let oppTeamId = null;
let teamDefendingLeft = 1; // qual time (1 ou 2) está defendendo o lado ESQUERDO do campo nesta etapa
let kickoffTeam = 1;       // qual time começa com a bola no próximo pontapé inicial (definido pelo cara-ou-coroa)

// ======================================================
// ESTADO DA PARTIDA
// ======================================================
let matchState = 'MENU';
const HALF_DURATION = 120;
let matchTimer = 0;
let currentHalf = 1;
let introTimer = 0;
let screenShake = 0;
let celebrationTeamId = null;

let stats = { possession1: 0, possession2: 0, possessionNeutral: 0, shots1: 0, shots2: 0 };

const audioManager = new AudioManager();
window.audioManager = audioManager;

function playMenuMusic() {
    audioManager.playMenu();
}

function playWorldCupMusic() {
    audioManager.playWorldCup();
}

function playBrasileiraoMusic() {
    audioManager.playBrasileirao();
}

function playMatchMusic() {
    if (matchState !== 'PLAYING') return;
    audioManager.playMatch();
}

document.body.addEventListener('click', () => {
    if (matchState === 'MENU') playMenuMusic();
}, { once: true });

window.addEventListener('keydown', (e) => {
    const key = e.key ? e.key.toLowerCase() : '';
    const isNextMenuTrack = key === 'ç' || e.code === 'Semicolon' || e.code === 'KeyC';
    const isPreviousMenuTrack = key === 'l' || e.code === 'KeyL';

    if (isNextMenuTrack) {
        e.preventDefault();
        if (audioManager && typeof audioManager.nextMenuTrack === 'function') {
            audioManager.nextMenuTrack();
        }
    }

    if (isPreviousMenuTrack) {
        e.preventDefault();
        if (audioManager && typeof audioManager.previousMenuTrack === 'function') {
            audioManager.previousMenuTrack();
        }
    }
});

// ======================================================
// MENUS, DIFICULDADE E FORMAÇÃO TÁTICA
// ======================================================
let gameMode = 'PVC'; 
let gameSpeed = 1;

let currentDifficulty = 'MEDIO';
let pendingModeForDiff = null;
let playerFormation = '4-4-2';

const DIFFICULTY_LEVELS = {
    'FACIL': { speedMod: 0.65, pressMod: 0.7, shotChance: 0.5 },
    'MEDIO': { speedMod: 1.0, pressMod: 1.0, shotChance: 1.0 },
    'DIFICIL': { speedMod: 1.3, pressMod: 1.25, shotChance: 1.4 },
    'SUPER': { speedMod: 1.6, pressMod: 1.7, shotChance: 2.0 }
};

const speedControls = document.getElementById('speed-controls');
document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', function () {
        gameSpeed = parseInt(this.getAttribute('data-speed'), 10);
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});

document.getElementById('btn-start').addEventListener('click', () => {
    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('mode-selection').style.display = 'flex';
    matchState = 'MODE_SEL';
});

document.getElementById('btn-about').addEventListener('click', (e) => {
    e.stopPropagation();
    alert("RETRO SOCCER — WORLD EDITION PRO\n\nControles:\nSetas = Mover/Dirigir\nS = Tocar\nD = Chutar (segure para carregar força/efeito)\nE = Correr");
});

document.getElementById('btn-mode-pvc').addEventListener('click', () => {
    gameMode = 'PVC';
    pendingModeForDiff = 'FRIENDLY';
    document.getElementById('mode-selection').style.display = 'none';
    document.getElementById('difficulty-selection').style.display = 'flex';
});

document.getElementById('btn-mode-back').addEventListener('click', () => {
    document.getElementById('mode-selection').style.display = 'none';
    document.getElementById('main-menu').style.display = 'flex';
    matchState = 'MENU';
    audioManager.stop();
    playMenuMusic();
});

document.getElementById('btn-mode-cvc').addEventListener('click', () => {
    gameMode = 'CVC';
    teamSelectionMode = 'FRIENDLY';
    selectionStep = 1;
    selectionTitle.innerText = "ESCOLHA SEU TIME";
    selectionTitle.style.color = "#FFEA00";
    openTeamSelection(null, { categoriesEnabled: true, categoryIndex: 0 }); // aqui monta o carrossel de seleção de time...
    // Você pode se perguntar, como sabemos EXATAMENTE qual time/seleção foi escolhida para tirarmos da segunda escolha? Bom, aqui é onde a lógica de seleção de time entra em ação. Quando o jogador escolhe o primeiro time,...
    //  ele é armazenado em `myTeamData`/`myTeamId`, e então a interface muda para permitir que o jogador escolha o segundo time. A função `openTeamSelection` é chamada novamente para montar o carrossel com os times disponíveis (excluindo o já escolhido), e a seleção do segundo time é tratada em `handleTeamChosen`, com a verificação de `selectionStep` para determinar se estamos na primeira ou segunda escolha.
    document.getElementById('mode-selection').style.display = 'none'; // aqui oculta a seleção de modo e mostra a seleção de time...
    document.getElementById('team-selection').style.display = 'flex'; // Aqui mostra a seleção de time, e o estado do jogo muda para 'TEAM_SEL', indicando que estamos na fase de seleção de time.
    matchState = 'TEAM_SEL'; // Aqui o estado do jogo muda para 'TEAM_SEL', indicando que estamos na fase de seleção de time.
});

document.getElementById('btn-diff-back').addEventListener('click', () => {
    document.getElementById('difficulty-selection').style.display = 'none';
    if (pendingModeForDiff === 'FRIENDLY') document.getElementById('mode-selection').style.display = 'flex';
    else if (pendingModeForDiff === 'WC') document.getElementById('wc-mode-selection').style.display = 'flex';
    else if (pendingModeForDiff === 'BR') document.getElementById('br-mode-selection').style.display = 'flex';
});

document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        currentDifficulty = this.getAttribute('data-diff');
        document.getElementById('difficulty-selection').style.display = 'none';
        teamSelectionMode = pendingModeForDiff;
        selectionStep = 1;
        
        if (teamSelectionMode === 'WC') {
            selectionTitle.innerText = "ESCOLHA SUA SELEÇÃO";
            selectionTitle.style.color = "#FFEA00";
            const wcIds = Object.keys(WC_GROUPS).reduce((arr, l) => arr.concat(WC_GROUPS[l]), []);
            openTeamSelection(wcIds, { categoriesEnabled: false, leagueLabel: 'COPA DO MUNDO · 32 SELEÇÕES' });
        } else if (teamSelectionMode === 'BR') {
            selectionTitle.innerText = "ESCOLHA SEU TIME";
            selectionTitle.style.color = "#FFEA00";
            openTeamSelection(BR_TEAM_IDS, { categoriesEnabled: false, leagueLabel: 'BRASILEIRÃO SÉRIE A' });
        } else {
            selectionTitle.innerText = "ESCOLHA SEU TIME";
            selectionTitle.style.color = "#FFEA00";
            openTeamSelection(null, { categoriesEnabled: true, categoryIndex: 0 });
        }
        document.getElementById('team-selection').style.display = 'flex';
        matchState = 'TEAM_SEL';
    });
});

let selectionStep = 1;
let teamSelectionMode = 'FRIENDLY'; 
const selectionTitle = document.getElementById('selection-title');

// ======================================================
// SELEÇÃO DE TIME — CARROSSEL ESTILO "PARTIDA CLÁSSICA"
// ======================================================
// Em vez de uma grade de botões, a tela agora mostra um único card com um
// jogador (sprite pixelado) vestindo o uniforme do time. Apertando pro
// lado (setas ← → ou os botões ao lado do card) troca de time dentro da
// liga atual. Apertando pra cima (seta ↑) foca a linha da liga no topo;
// com o foco lá, ← → trocam de liga/campeonato (seta ↓ ou clique no card
// volta o foco para os times).
const TEAM_CATEGORIES = [
    { key: 'wc',  label: 'SELEÇÕES (COPA DO MUNDO)', ids: () => Object.keys(WC_GROUPS).reduce((arr, l) => arr.concat(WC_GROUPS[l]), []) },
    { key: 'bra', label: 'BRASILEIRÃO SÉRIE A',       ids: () => BR_TEAM_IDS },
    { key: 'brb', label: 'BRASILEIRÃO SÉRIE B',       ids: () => BR_SERIE_B_IDS },
    { key: 'brc', label: 'BRASILEIRÃO SÉRIE C',       ids: () => BR_SERIE_C_IDS },
    { key: 'brd', label: 'BRASILEIRÃO SÉRIE D',       ids: () => BR_SERIE_D_IDS },
    { key: 'arg', label: 'ARGENTINA',                 ids: () => ARG_TEAM_IDS }
];

const leagueSwitchEl = document.getElementById('league-switch');
const leagueNameEl = document.getElementById('league-name');
const leaguePrevBtn = document.getElementById('league-prev');
const leagueNextBtn = document.getElementById('league-next');
const teamPrevBtn = document.getElementById('team-prev');
const teamNextBtn = document.getElementById('team-next');
const teamCardNameEl = document.getElementById('team-card-name');
const teamSpriteEl = document.getElementById('team-sprite');
const teamStarsEl = document.getElementById('team-stars');
const teamCardFooterEl = document.getElementById('team-card-footer');
const statAtaEl = document.getElementById('stat-ata');
const statMeiEl = document.getElementById('stat-mei');
const statDefEl = document.getElementById('stat-def');
const btnTeamConfirm = document.getElementById('btn-team-confirm');
const btnTeamRandom = document.getElementById('btn-team-random');

let categoriesEnabled = true;  // false nos fluxos de Copa/Brasileirão (lista fixa, sem trocar de liga)
let fixedLeagueLabel = '';     // rótulo mostrado quando categoriesEnabled = false
let currentCategoryIndex = 0;
let currentIds = [];
let currentIndex = 0;
let excludedTeamId = null;     // impede escolher de novo o time já escolhido (2º time, no modo CPU vs CPU / adversário)
let leagueFocused = false;

function currentCategory() { return TEAM_CATEGORIES[currentCategoryIndex]; }

function idsForCurrentCategory() {
    const ids = categoriesEnabled ? currentCategory().ids() : currentIds;
    return excludedTeamId ? ids.filter(id => id !== excludedTeamId) : ids;
}

function teamFooterLabelFor(id) {
    if (categoriesEnabled) {
        const cat = currentCategory();
        if (cat.key === 'wc') {
            const group = Object.keys(WC_GROUPS).find(g => WC_GROUPS[g].indexOf(id) !== -1);
            return group ? `COPA DO MUNDO · GRUPO ${group}` : 'COPA DO MUNDO';
        }
        return cat.label;
    }
    return fixedLeagueLabel;
}

function teamSubStats(id, overall) {
    const a = Math.round(clamp(overall + seededRange(id + 'a', -6, 6), 40, 99));
    const m = Math.round(clamp(overall + seededRange(id + 'm', -6, 6), 40, 99));
    const d = Math.round(clamp(overall + seededRange(id + 'd', -6, 6), 40, 99));
    return { ata: a, mei: m, def: d };
}

function setLeagueUI() {
    if (categoriesEnabled) {
        leagueNameEl.textContent = currentCategory().label;
        leaguePrevBtn.disabled = false;
        leagueNextBtn.disabled = false;
    } else {
        leagueNameEl.textContent = fixedLeagueLabel;
        leaguePrevBtn.disabled = true;
        leagueNextBtn.disabled = true;
    }
}

function refreshTeamCard() {
    const ids = idsForCurrentCategory();
    if (ids.length === 0) return;
    currentIndex = ((currentIndex % ids.length) + ids.length) % ids.length;
    const id = ids[currentIndex];
    const t = teamsData[id];

    teamCardNameEl.textContent = t.name;
    teamCardNameEl.style.color = getOverallColor(t.overall);
    teamSpriteEl.innerHTML = spriteSvgForTeam(t);
    teamCardFooterEl.textContent = teamFooterLabelFor(id);

    const starCount = clamp(Math.round(t.overall / 20), 1, 5);
    teamStarsEl.innerHTML = '';
    for (let i = 0; i < 5; i++) {
        const s = document.createElement('span');
        s.textContent = '★';
        s.className = i < starCount ? 'star-on' : 'star-off';
        teamStarsEl.appendChild(s);
    }

    const sub = teamSubStats(id, t.overall);
    statAtaEl.textContent = sub.ata; statAtaEl.style.color = getOverallColor(sub.ata);
    statMeiEl.textContent = sub.mei; statMeiEl.style.color = getOverallColor(sub.mei);
    statDefEl.textContent = sub.def; statDefEl.style.color = getOverallColor(sub.def);
}

function stepTeam(dir) {
    const ids = idsForCurrentCategory();
    if (ids.length === 0) return;
    currentIndex = ((currentIndex + dir) % ids.length + ids.length) % ids.length;
    refreshTeamCard();
}

function stepLeague(dir) {
    if (!categoriesEnabled) return;
    currentCategoryIndex = ((currentCategoryIndex + dir) % TEAM_CATEGORIES.length + TEAM_CATEGORIES.length) % TEAM_CATEGORIES.length;
    currentIndex = 0;
    setLeagueUI();
    refreshTeamCard();
}

function setLeagueFocused(focused) {
    leagueFocused = focused && categoriesEnabled;
    if (leagueSwitchEl) leagueSwitchEl.classList.toggle('focused', leagueFocused);
}

// ids: lista fixa de ids (usada quando categoriesEnabled = false); ignorada quando categoriesEnabled = true
function openTeamSelection(ids, opts) {
    opts = opts || {};
    categoriesEnabled = !!opts.categoriesEnabled;
    fixedLeagueLabel = opts.leagueLabel || '';
    currentIds = ids || [];
    excludedTeamId = opts.excludeId || null;
    currentCategoryIndex = opts.categoryIndex != null ? opts.categoryIndex : 0;
    currentIndex = 0;
    setLeagueFocused(false);
    setLeagueUI();
    refreshTeamCard();
}

leaguePrevBtn.addEventListener('click', () => stepLeague(-1));
leagueNextBtn.addEventListener('click', () => stepLeague(1));
teamPrevBtn.addEventListener('click', () => stepTeam(-1));
teamNextBtn.addEventListener('click', () => stepTeam(1));

btnTeamRandom.addEventListener('click', () => {
    if (categoriesEnabled) currentCategoryIndex = Math.floor(Math.random() * TEAM_CATEGORIES.length);
    const ids = idsForCurrentCategory();
    if (ids.length === 0) return;
    currentIndex = Math.floor(Math.random() * ids.length);
    setLeagueUI();
    refreshTeamCard();
});

function handleTeamChosen(id) {
    if (teamSelectionMode === 'WC') {
        document.getElementById('team-selection').style.display = 'none';
        teamSelectionMode = 'FRIENDLY';
        selectionStep = 1;
        initWorldCup(id);
        playWorldCupMusic();
        return;
    }
    if (teamSelectionMode === 'BR') {
        document.getElementById('team-selection').style.display = 'none';
        teamSelectionMode = 'FRIENDLY';
        selectionStep = 1;
        initBrasileirao(id);
        playBrasileiraoMusic();
        return;
    }

    if (selectionStep === 1) {
        myTeamData = teamsData[id];
        myTeamId = id;
        // Time diferente do escolhido antes: qualquer escalação manual salva não vale mais.
        manualLineup1 = null; manualLineupFormation = null; manualLineupTeamId = null;
        if (gameMode === 'CVC') {
            selectionTitle.innerText = "ESCOLHA O TIME 2";
            selectionTitle.style.color = "#DD0000";
            selectionStep = 2;
            openTeamSelection(null, { categoriesEnabled: true, categoryIndex: currentCategoryIndex, excludeId: id });
        } else {
            document.getElementById('team-selection').style.display = 'none';
            document.getElementById('formation-selection').style.display = 'flex';
            return;
        }
    } else {
        oppTeamData = teamsData[id];
        oppTeamId = id;
        document.getElementById('team-selection').style.display = 'none';
        if (gameMode === 'CVC') {
            gameSpeed = 1;
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            document.getElementById('btn-speed-1').classList.add('active');
            speedControls.style.display = 'flex';
        } else {
            speedControls.style.display = 'none';
        }
        setupMatch();
        startGameLoop();
    }
}

function confirmTeamSelection() {
    const ids = idsForCurrentCategory();
    if (ids.length === 0) return;
    handleTeamChosen(ids[currentIndex]);
}
btnTeamConfirm.addEventListener('click', confirmTeamSelection);

document.getElementById('btn-team-back').addEventListener('click', () => {
    document.getElementById('team-selection').style.display = 'none';

    // Veio do fluxo de Copa do Mundo ou Brasileirão (escolha única de seleção/time)
    if (teamSelectionMode === 'WC' || teamSelectionMode === 'BR') {
        document.getElementById('difficulty-selection').style.display = 'flex';
        return;
    }

    // Fluxo amistoso (FRIENDLY)
    if (selectionStep === 2) {
        if (gameMode === 'CVC') {
            // Volta para a escolha do 1º time, remontando o carrossel sem exclusão
            selectionStep = 1;
            myTeamData = null;
            myTeamId = null;
            selectionTitle.innerText = "ESCOLHA SEU TIME";
            selectionTitle.style.color = "#FFEA00";
            openTeamSelection(null, { categoriesEnabled: true, categoryIndex: currentCategoryIndex });
            document.getElementById('team-selection').style.display = 'flex';
        } else {
            // Modo 1 jogador: a escolha do adversário veio depois da formação tática
            // e da escalação — volta pra tela de escalação, não pra de formação.
            openLineupEditor('PREMATCH', () => {
                selectionTitle.innerText = "ESCOLHA O ADVERSÁRIO";
                selectionTitle.style.color = "#DD0000";
                openTeamSelection(null, { categoriesEnabled: true, categoryIndex: currentCategoryIndex, excludeId: myTeamId });
                document.getElementById('team-selection').style.display = 'flex';
            });
        }
        return;
    }

    // selectionStep === 1
    if (gameMode === 'PVC') {
        document.getElementById('difficulty-selection').style.display = 'flex';
    } else {
        document.getElementById('mode-selection').style.display = 'flex';
    }
});

document.getElementById('btn-form-back').addEventListener('click', () => {
    document.getElementById('formation-selection').style.display = 'none';
    document.getElementById('team-selection').style.display = 'flex';
});

document.querySelectorAll('.form-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        playerFormation = this.getAttribute('data-form');
        document.getElementById('formation-selection').style.display = 'none';
        // Antes de escolher o adversário, deixa o jogador escalar seus 11 titulares.
        openLineupEditor('PREMATCH', () => {
            selectionTitle.innerText = "ESCOLHA O ADVERSÁRIO";
            selectionTitle.style.color = "#DD0000";
            openTeamSelection(null, { categoriesEnabled: true, categoryIndex: currentCategoryIndex, excludeId: myTeamId });
            document.getElementById('team-selection').style.display = 'flex';
            selectionStep = 2;
        });
    });
});

document.getElementById('btn-next-half').addEventListener('click', () => {
    if (currentHalf === 1) {
        currentHalf = 2;
        matchTimer = HALF_DURATION;

        // Troca de lado de campo no intervalo: cada time passa a defender o lado oposto,
        // e quem não bateu o primeiro pontapé inicial começa o 2º tempo com a bola.
        teamDefendingLeft = teamDefendingLeft === 1 ? 2 : 1;
        kickoffTeam = kickoffTeam === 1 ? 2 : 1;
        allPlayers.forEach(p => {
            p.baseX = FIELD_LEFT + FIELD_RIGHT - p.baseX;
            p.attackDir = (p.teamId === teamDefendingLeft) ? 1 : -1;
        });

        applyHalftimeSubstitutions();
        resetPositionsForKickoff();
        document.getElementById('stats-screen').style.display = 'none';
        matchState = 'PLAYING';
    } else {
        if (tournamentPendingCallback) {
            const cb = tournamentPendingCallback;
            tournamentPendingCallback = null;
            matchState = 'MENU';
            speedControls.style.display = 'none';
            document.getElementById('stats-screen').style.display = 'none';
            cb(scoreMyTeam, scoreOppTeam);
        } else {
            location.reload();
        }
    }
});

// ======================================================
// TECLADO
// ======================================================
const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, e: false, s: false, d: false, a: false };
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyS', 'KeyD', 'KeyA'];

window.addEventListener('keydown', (e) => {
    // Navegação pelo carrossel de seleção de time: ← → troca de time, ↑ foca a
    // liga (e então ← → trocam de liga), ↓ ou Enter volta/confirma.
    if (matchState === 'TEAM_SEL') {
        if (e.code === 'ArrowUp') { e.preventDefault(); setLeagueFocused(true); return; }
        if (e.code === 'ArrowDown') { e.preventDefault(); setLeagueFocused(false); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); leagueFocused ? stepLeague(-1) : stepTeam(-1); return; }
        if (e.code === 'ArrowRight') { e.preventDefault(); leagueFocused ? stepLeague(1) : stepTeam(1); return; }
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); confirmTeamSelection(); return; }
    }
    if (GAME_KEYS.indexOf(e.code) !== -1) e.preventDefault();
    if (e.code === 'ArrowUp') keys.ArrowUp = true;
    if (e.code === 'ArrowDown') keys.ArrowDown = true;
    if (e.code === 'ArrowLeft') keys.ArrowLeft = true;
    if (e.code === 'ArrowRight') keys.ArrowRight = true;
    if (e.code === 'KeyE') keys.e = true;
    if (e.code === 'KeyS') keys.s = true;
    if (e.code === 'KeyD') keys.d = true;
    if (e.code === 'KeyA') keys.a = true;
    if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (matchState === 'PAUSED') resumeGame();
        else if (canPause()) pauseGame();
    }
});
window.addEventListener('keyup', (e) => {
    if (GAME_KEYS.indexOf(e.code) !== -1) e.preventDefault();
    if (e.code === 'ArrowUp') keys.ArrowUp = false;
    if (e.code === 'ArrowDown') keys.ArrowDown = false;
    if (e.code === 'ArrowLeft') keys.ArrowLeft = false;
    if (e.code === 'ArrowRight') keys.ArrowRight = false;
    if (e.code === 'KeyE') keys.e = false;
    if (e.code === 'KeyS') keys.s = false;
    if (e.code === 'KeyD') keys.d = false;
    if (e.code === 'KeyA') keys.a = false;
});

function lerp(a, b, f) { return a + (b - a) * f; }
function clamp(v, mn, mx) { return Math.max(mn, Math.min(mx, v)); }

// ======================================================
// PAUSA
// ======================================================
let matchStateBeforePause = null;
const pauseOverlayEl = document.getElementById('pause-overlay');
const pauseBtnEl = document.getElementById('btn-pause');
const PAUSABLE_STATES = ['INTRO_WALK', 'INTRO_LINEUP', 'INTRO_ROSTERS', 'INTRO_DISPERSE', 'PLAYING'];

function canPause() { return PAUSABLE_STATES.indexOf(matchState) !== -1; }
function showPauseButton() { if (pauseBtnEl) pauseBtnEl.style.display = 'flex'; }
function hidePauseButton() { if (pauseBtnEl) pauseBtnEl.style.display = 'none'; }

function pauseGame() {
    if (!canPause()) return;
    matchStateBeforePause = matchState;
    matchState = 'PAUSED';
    if (pauseOverlayEl) pauseOverlayEl.style.display = 'flex';
    // Escalação/substituições só fazem sentido pra quem está controlando um time (modo 1 Jogador)
    const btnLineup = document.getElementById('btn-pause-lineup');
    if (btnLineup) btnLineup.style.display = (gameMode === 'PVC' && allPlayers.length > 0) ? 'flex' : 'none';
}

function resumeGame() {
    if (matchState !== 'PAUSED' || !matchStateBeforePause) return;
    matchState = matchStateBeforePause;
    matchStateBeforePause = null;
    if (pauseOverlayEl) pauseOverlayEl.style.display = 'none';
    startGameLoop();
}

if (pauseBtnEl) pauseBtnEl.addEventListener('click', pauseGame);
const btnResumeEl = document.getElementById('btn-resume');
if (btnResumeEl) btnResumeEl.addEventListener('click', resumeGame);
const btnPauseExitEl = document.getElementById('btn-pause-exit');
if (btnPauseExitEl) btnPauseExitEl.addEventListener('click', () => {
    audioManager.stop();
    location.reload();
});

let scoreMyTeam = 0, scoreOppTeam = 0;
let isGoalScored = false;
let messageTimer = 0, matchMessage = "";
let globalPossession = 0;
let activePlayer = null;
let referee = { x: FIELD_MID_X, y: FIELD_MID_Y, whistle: 0 };
let teamCards = { 1: { yellow: 0, red: 0 }, 2: { yellow: 0, red: 0 } };
// `particles` (papel picado / confete) e as funções que o animam agora moram
// em animacao.js, junto com o resto das animações de celebração do jogo.

function resetReferee() {
    referee = { x: FIELD_MID_X, y: FIELD_MID_Y, whistle: 0 };
}

function awardCard(teamId, player, color) {
    if (!teamId || !player || player.isSentOff) return;
    if (!player.cardState) player.cardState = { yellow: 0, red: false };
    if (color === 'yellow') {
        player.cardState.yellow += 1;
        teamCards[teamId].yellow += 1;
        if (player.cardState.yellow >= 2 || teamCards[teamId].yellow >= 2) {
            player.cardState.red = true;
            player.isSentOff = true;
            teamCards[teamId].red += 1;
            matchMessage = `${player.pname.toUpperCase()} FOI EXPULSO!`;
            messageTimer = 140;
            player.x = FIELD_LEFT - 200;
            player.y = FIELD_MID_Y;
            return;
        }
        matchMessage = `${player.pname.toUpperCase()} CARTÃO AMARELO!`;
        messageTimer = 100;
    } else {
        player.cardState.red = true;
        player.isSentOff = true;
        teamCards[teamId].red += 1;
        matchMessage = `${player.pname.toUpperCase()} CARTÃO VERMELHO!`;
        messageTimer = 140;
        player.x = FIELD_LEFT - 200;
        player.y = FIELD_MID_Y;
    }
}

function applyFoul(tackler, victim, kind) {
    if (!tackler || !victim) return;
    const foulPack = {
        tackle: { msg: `${tackler.pname.toUpperCase()} COMETEU FALTA!`, card: 'yellow' }
    };
    const cfg = foulPack[kind] || foulPack.tackle;
    matchMessage = cfg.msg;
    messageTimer = 100;
    ball.owner = null;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    if (victim && victim.teamId !== tackler.teamId) {
        const dirX = (victim.x - tackler.x) || 1;
        const dirY = (victim.y - tackler.y) || 0;
        const len = Math.hypot(dirX, dirY) || 1;
        ball.x = victim.x + (dirX / len) * 18;
        ball.y = victim.y + (dirY / len) * 18;
    }
    awardCard(tackler.teamId, tackler, cfg.card);
    tackler.kickCooldown = 30;
    victim.kickCooldown = 14;
}

let crowdFans = [];
function generateCrowd() {
    crowdFans = [];
    const rows = [
        { y0: 14, y1: FIELD_TOP - 16, side: 'top' },
        { y0: FIELD_BOTTOM + 16, y1: WORLD_H - 14, side: 'bottom' }
    ];
    rows.forEach(row => {
        for (let x = 0; x < WORLD_W; x += 7) {
            for (let y = row.y0; y < row.y1; y += 7) {
                const r = Math.random();
                const color = r < 0.28 ? '#ffd23f' : r < 0.5 ? '#eeeeee' : r < 0.72 ? '#3366cc' : r < 0.88 ? '#cc3333' : '#22aa55';
                crowdFans.push({ x: x + Math.random() * 3, y: y + Math.random() * 3, color, phase: Math.random() * Math.PI * 2, speed: 0.06 + Math.random() * 0.08 });
            }
        }
    });
}

function drawCrowd(time) {
    const waveX = ((time * 90) % (WORLD_W + 500)) - 250;
    ctx.save();
    crowdFans.forEach(f => {
        const distToWave = Math.abs(f.x - waveX);
        const waveBoost = distToWave < 140 ? (1 - distToWave / 140) : 0;
        const bounce = Math.sin(time * f.speed * 20 + f.phase) * 1.4 + waveBoost * 7;
        ctx.globalAlpha = 0.75 + waveBoost * 0.25;
        ctx.fillStyle = waveBoost > 0.5 ? '#ffffff' : f.color;
        ctx.fillRect(f.x, f.y - Math.abs(bounce), 3, 3 + Math.abs(bounce) * 0.5);
    });
    ctx.globalAlpha = 1;
    ctx.restore();
}

// ======================================================
// TEXTURA DO GRAMADO
// ======================================================
let pitchTexture = null;
function buildPitchTexture() {
    const off = document.createElement('canvas');
    off.width = WORLD_W; off.height = WORLD_H;
    const c = off.getContext('2d');

    const skyGrad = c.createLinearGradient(0, 0, 0, WORLD_H);
    skyGrad.addColorStop(0, '#0d3d20');
    skyGrad.addColorStop(1, '#0a2e18');
    c.fillStyle = skyGrad;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    function crowdBase(yStart, yEnd) {
        c.fillStyle = '#132a1c';
        c.fillRect(0, yStart, WORLD_W, yEnd - yStart);
        for (let i = 0; i < 8; i++) {
            c.strokeStyle = `rgba(0,0,0,${0.12 + i * 0.02})`;
            c.beginPath(); c.moveTo(0, yStart + i * ((yEnd - yStart) / 8)); c.lineTo(WORLD_W, yStart + i * ((yEnd - yStart) / 8)); c.stroke();
        }
    }
    crowdBase(0, FIELD_TOP - 16);
    crowdBase(FIELD_BOTTOM + 16, WORLD_H);

    [[100, 20], [WORLD_W - 100, 20]].forEach(([x, y]) => {
        const g = c.createRadialGradient(x, y, 0, x, y, 320);
        g.addColorStop(0, 'rgba(255,255,220,0.22)');
        g.addColorStop(1, 'rgba(255,255,220,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, WORLD_W, WORLD_H);
    });

    c.fillStyle = '#111';
    c.fillRect(0, FIELD_TOP - 16, WORLD_W, 16);
    c.fillRect(0, FIELD_BOTTOM, WORLD_W, 16);
    c.fillStyle = '#FFEA00';
    c.font = '9px "Press Start 2P"';
    c.textBaseline = 'middle';
    const adText = "★ WORLD EDITION PRO ★ RETRO SOCCER ★ ";
    c.fillText(adText.repeat(10), 0, FIELD_TOP - 8);
    c.fillText(adText.repeat(10), 0, FIELD_BOTTOM + 8);

    c.save();
    c.beginPath(); c.rect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H); c.clip();
    c.fillStyle = '#1b7a41';
    c.fillRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);
    const diag = FIELD_W + FIELD_H;
    const stripeW = 46;
    c.fillStyle = '#1f8a49';
    for (let i = -FIELD_H; i < diag; i += stripeW * 2) {
        c.beginPath();
        c.moveTo(FIELD_LEFT + i, FIELD_TOP);
        c.lineTo(FIELD_LEFT + i + stripeW, FIELD_TOP);
        c.lineTo(FIELD_LEFT + i + stripeW - FIELD_H, FIELD_BOTTOM);
        c.lineTo(FIELD_LEFT + i - FIELD_H, FIELD_BOTTOM);
        c.closePath();
        c.fill();
    }
    c.restore();
    const lightG = c.createRadialGradient(FIELD_MID_X, FIELD_MID_Y, 60, FIELD_MID_X, FIELD_MID_Y, FIELD_W * 0.7);
    lightG.addColorStop(0, 'rgba(255,255,255,0.06)');
    lightG.addColorStop(1, 'rgba(0,0,0,0.14)');
    c.fillStyle = lightG;
    c.fillRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);

    const vig = c.createLinearGradient(0, FIELD_TOP, 0, FIELD_BOTTOM);
    vig.addColorStop(0, 'rgba(0,0,0,0.3)');
    vig.addColorStop(0.15, 'rgba(0,0,0,0)');
    vig.addColorStop(0.85, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.06)');
    c.fillStyle = vig;
    c.fillRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);

    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 3;
    c.strokeRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);
    c.beginPath(); c.moveTo(FIELD_MID_X, FIELD_TOP); c.lineTo(FIELD_MID_X, FIELD_BOTTOM); c.stroke();
    
    c.beginPath(); c.arc(FIELD_MID_X, FIELD_MID_Y, CENTER_CIRCLE_RADIUS, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(FIELD_MID_X, FIELD_MID_Y, 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();

    [FIELD_LEFT, FIELD_RIGHT].forEach((gx, side) => {
        const dir = side === 0 ? 1 : -1;
        c.strokeRect(gx, FIELD_MID_Y - PENALTY_BOX_HALF_H, PENALTY_BOX_DEPTH * dir, PENALTY_BOX_HALF_H * 2);
        c.strokeRect(gx, FIELD_MID_Y - GOAL_BOX_HALF_H, GOAL_BOX_DEPTH * dir, GOAL_BOX_HALF_H * 2);
        c.beginPath(); c.arc(gx + PENALTY_SPOT_DIST * dir, FIELD_MID_Y, 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();

        const arcOffset = PENALTY_BOX_DEPTH - PENALTY_SPOT_DIST;
        const arcAngle = Math.acos(arcOffset / CENTER_CIRCLE_RADIUS);
        c.beginPath();
        c.arc(gx + PENALTY_SPOT_DIST * dir, FIELD_MID_Y, CENTER_CIRCLE_RADIUS, side === 0 ? -arcAngle : Math.PI - arcAngle, side === 0 ? arcAngle : Math.PI + arcAngle);
        c.stroke();
        
        c.beginPath(); c.arc(gx, FIELD_TOP, CORNER_ARC_RADIUS, 0, Math.PI / 2); c.stroke();
        c.beginPath(); c.arc(gx, FIELD_BOTTOM, CORNER_ARC_RADIUS, -Math.PI / 2, 0); c.stroke();
    });

    pitchTexture = off;
}

function drawGoals() {
    [FIELD_LEFT, FIELD_RIGHT].forEach((gx, side) => {
        const dir = side === 0 ? -1 : 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        const depth = GOAL_NET_DEPTH;
        for (let i = 0; i <= 7; i++) {
            const yy = GOAL_TOP + i * (GOAL_HALF * 2 / 7);
            ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + depth * dir, yy); ctx.stroke();
        }
        for (let i = 0; i <= 5; i++) {
            const xx = gx + (depth * i / 5) * dir;
            ctx.beginPath(); ctx.moveTo(xx, GOAL_TOP); ctx.lineTo(xx, GOAL_BOTTOM); ctx.stroke();
        }
        ctx.fillStyle = '#eeeeee';
        ctx.fillRect(gx + (dir < 0 ? -4 : 0), GOAL_TOP - 5, 4, GOAL_BOTTOM - GOAL_TOP + 10);
        ctx.fillRect(gx - (dir < 0 ? 4 : 0), GOAL_TOP - 5, dir * depth, 4);
        ctx.fillRect(gx - (dir < 0 ? 4 : 0), GOAL_BOTTOM, dir * depth, 4);
    });
}

function drawReferee() {
    const refX = referee.x;
    const refY = referee.y;
    const armSwing = Math.sin(Date.now() / 160) * 5;

    ctx.save();
    ctx.translate(refX, refY);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 9, 9, 4, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#f7f5ec';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -12, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(-12, 4 + armSwing * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -3); ctx.lineTo(12, 4 - armSwing * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, 10); ctx.lineTo(-7, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 10); ctx.lineTo(7, 20); ctx.stroke();

    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -12, 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -10); ctx.lineTo(13, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -12); ctx.lineTo(13, -16); ctx.stroke();
    ctx.restore();
}

// ======================================================
// SETUP DA PARTIDA (ESCALAÇÃO EM CAMPO)
// ======================================================
let allPlayers = [];
let closestToBall = { 1: null, 2: null };
let teamBenches = { 1: [], 2: [] };
// Titulares de cada time nesta partida (dados "de elenco": nome/número/pos/overall),
// guardados na ordem da formação — usados pelo painel de escalações antes do jogo.
let matchStarters = { 1: [], 2: [] }; // reservas do elenco (22 - 11 titulares) de cada time nesta partida

function setupMatch() {
    // Antes de rolar a bola, faz o sorteio de cara ou coroa (define lado do campo e quem começa com a bola)
    showCoinToss(() => {
        finishMatchSetup();
        startGameLoop();
    });
}

function finishMatchSetup() {
    // Partida nova começa do zero: sem isto, amistoso herdava placar,
    // estatísticas, tempo e cartões da partida anterior (só o fluxo de
    // torneio resetava).
    scoreMyTeam = 0; scoreOppTeam = 0;
    stats = { possession1: 0, possession2: 0, possessionNeutral: 0, shots1: 0, shots2: 0 };
    currentHalf = 1;
    matchTimer = HALF_DURATION;
    teamCards = { 1: { yellow: 0, red: 0 }, 2: { yellow: 0, red: 0 } };
    isGoalScored = false;
    globalPossession = 0;
    resetReferee();
    if (!pitchTexture) buildPitchTexture();
    if (crowdFans.length === 0) generateCrowd();
    allPlayers = []; activePlayer = null; ball.owner = null;
    ball.x = FIELD_MID_X; ball.y = FIELD_MID_Y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
    camera.x = FIELD_MID_X; camera.y = FIELD_MID_Y;

    // Gera (ou recupera, se já gerado antes) o elenco de 22 jogadores de cada time.
    const squad1 = generateSquadForTeam(myTeamId);
    const squad2 = generateSquadForTeam(oppTeamId);

    // teamDefendingLeft (definido no cara-ou-coroa) decide se o time 1 fica com a formação do lado
    // esquerdo (padrão) ou espelhada do lado direito do campo.
    const form1 = getFormationCoordinates(playerFormation, teamDefendingLeft === 1 ? 1 : 2);
    const oppFormChoices = ['4-4-2', '4-3-3', '3-5-2'];
    const oppForm = oppFormChoices[Math.floor(Math.random() * oppFormChoices.length)];
    const form2 = getFormationCoordinates(oppForm, teamDefendingLeft === 1 ? 2 : 1);

    // Escala os 11 titulares de cada time. Se o jogador escalou manualmente o
    // time 1 na tela de Escalação (pra esta mesma formação/time), usa a escolha
    // dele; caso contrário (CPU vs CPU, torneios, ou nenhuma escalação salva),
    // cai no automático: melhor jogador do elenco por posição exigida na formação.
    const useManualLineup1 = gameMode === 'PVC' && manualLineup1 && manualLineup1.length === form1.length &&
        manualLineupTeamId === myTeamId && manualLineupFormation === playerFormation;
    const lineup1 = useManualLineup1 ? pickStartersFromManual(squad1, form1, manualLineup1) : pickStartersFromSquad(squad1, form1);
    const lineup2 = pickStartersFromSquad(squad2, form2);
    teamBenches[1] = lineup1.bench;
    teamBenches[2] = lineup2.bench;
    matchStarters[1] = lineup1.starters.map(e => e.player);
    matchStarters[2] = lineup2.starters.map(e => e.player);
    teamSubsUsed[1] = 0; teamSubsUsed[2] = 0;

    lineup1.starters.forEach((entry, i) => {
        const f = entry.slot;
        const pl = new Player(myTeamData.shirt, myTeamData.shorts, myTeamData.sock, myTeamData.trim, 1, f.role, f.p[0], f.p[1], entry.player);
        pl.x = FIELD_MID_X - 60; pl.y = WORLD_H + 40 + i * 40;
        pl.lineupX = FIELD_MID_X - 60; pl.lineupY = fy(0.15) + i * 32;
        allPlayers.push(pl);
    });
    lineup2.starters.forEach((entry, i) => {
        const f = entry.slot;
        const pl = new Player(oppTeamData.shirt, oppTeamData.shorts, oppTeamData.sock, oppTeamData.trim, 2, f.role, f.p[0], f.p[1], entry.player);
        pl.x = FIELD_MID_X + 60; pl.y = WORLD_H + 40 + i * 40;
        pl.lineupX = FIELD_MID_X + 60; pl.lineupY = fy(0.15) + i * 32;
        allPlayers.push(pl);
    });

    matchState = 'INTRO_WALK';
    matchTimer = HALF_DURATION;
    showPauseButton();
}

// Garante que, no momento do pontapé inicial, nenhum jogador de linha fique no campo de ataque
// (regra do impedimento no início de jogo): cada time fica no seu próprio lado do campo.
function getKickoffX(baseX, teamId) {
    const margin = 20;
    const defendsLeft = (teamId === teamDefendingLeft);
    return defendsLeft ? Math.min(baseX, FIELD_MID_X - margin) : Math.max(baseX, FIELD_MID_X + margin);
}

// Dá a posse de bola ao time que tem direito ao pontapé inicial (jogador de linha mais perto do centro)
function giveKickoffPossession(team) {
    let best = null, bestDist = Infinity;
    allPlayers.forEach(p => {
        if (p.teamId === team && p.role !== 'GK') {
            const d = Math.hypot(p.x - FIELD_MID_X, p.y - FIELD_MID_Y);
            if (d < bestDist) { bestDist = d; best = p; }
        }
    });
    if (best) assignBallOwner(best);
}

// Substituição automática de intervalo: o titular de linha mais desgastado (menor
// stamina) é trocado pelo melhor reserva do elenco na mesma posição, se houver um
// disponível. Usa a profundidade do elenco (banco) que o resto do jogo não usava.
function applyHalftimeSubstitutions() {
    allPlayers.forEach(p => { p.stamina = clamp(p.stamina + 12, 0, 100); }); // descanso no intervalo

    [1, 2].forEach(teamId => {
        // Respeita o limite de substituições da partida (o mesmo limite usado na
        // tela de Escalação, MAX_SUBSTITUTIONS substituições por time por jogo).
        if (teamSubsUsed[teamId] >= MAX_SUBSTITUTIONS) return;

        const bench = teamBenches[teamId];
        if (!bench || bench.length === 0) return;

        const outfieldStarters = allPlayers.filter(p => p.teamId === teamId && p.role !== 'GK');
        let mostTired = null;
        outfieldStarters.forEach(p => { if (!mostTired || p.stamina < mostTired.stamina) mostTired = p; });
        if (!mostTired || mostTired.stamina > 78) return; // só substitui quem realmente está desgastado

        const candidateIdx = bench.findIndex(b => b.pos === mostTired.pos);
        if (candidateIdx === -1) return;
        const incoming = bench[candidateIdx];

        // devolve o titular cansado ao banco (dados "crus", sem desgaste acumulado)
        bench[candidateIdx] = { name: mostTired.pname, number: mostTired.number, pos: mostTired.pos, attrs: mostTired.attrs, overall: mostTired.overall };

        // aplica os dados do jogador que entra, mantendo a posição em campo do titular saído
        mostTired.pname = incoming.name; mostTired.number = incoming.number;
        mostTired.attrs = incoming.attrs; mostTired.overall = incoming.overall;
        mostTired.stamina = 100;
        mostTired.stats.speed = speedFromAttrs(mostTired.attrs, mostTired.overall);

        teamSubsUsed[teamId]++;
        matchMessage = `SUBSTITUIÇÃO: ${incoming.name.toUpperCase()} ENTRA EM CAMPO!`;
        messageTimer = 130;
    });
}

function resetPositionsForKickoff() {
    allPlayers.forEach(p => {
        p.x = getKickoffX(p.baseX, p.teamId); p.y = p.baseY;
        p.vx = 0; p.vy = 0; p.sprintTrail = []; p.kickCooldown = 0; p.celebSlot = null; p.dribbleTimer = 0; p.makingRun = false; p.runTimer = 0;
    });
    ball.x = FIELD_MID_X; ball.y = FIELD_MID_Y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.owner = null; ball.intendedReceiver = null;
    globalPossession = 0; activePlayer = null;
    giveKickoffPossession(kickoffTeam);
}

function showStatsScreen() {
    hidePauseButton();
    document.getElementById('stats-screen').style.display = 'flex';
    document.getElementById('stats-title').innerText = currentHalf === 1 ? "FIM DO 1º TEMPO" : "FIM DE JOGO";
    document.getElementById('btn-next-half').innerText = currentHalf === 1 ? "INICIAR 2º TEMPO" : (tournamentPendingCallback ? "VOLTAR AO TORNEIO" : "NOVA PARTIDA");
    document.getElementById('stat-team1-name').innerText = myTeamData.name;
    document.getElementById('stat-team2-name').innerText = oppTeamData.name;

    let total = stats.possession1 + stats.possession2 + stats.possessionNeutral || 1;
    const p1 = Math.round((stats.possession1 / total) * 100);
    document.getElementById('stat-poss1').innerText = p1 + "%";
    document.getElementById('stat-poss2').innerText = Math.round((stats.possession2 / total) * 100) + "%";
    document.getElementById('stat-possN').innerText = Math.round((stats.possessionNeutral / total) * 100) + "%";
    document.getElementById('poss-bar-fill1').style.width = p1 + "%";
    document.getElementById('poss-bar-fill2').style.width = (100 - p1) + "%";
    document.getElementById('stat-shots1').innerText = stats.shots1;
    document.getElementById('stat-shots2').innerText = stats.shots2;
    document.getElementById('stat-score1').innerText = scoreMyTeam;
    document.getElementById('stat-score2').innerText = scoreOppTeam;
}

function handleIntroAnimation() {
    if (matchState === 'INTRO_WALK') {
        let done = true;
        allPlayers.forEach(p => {
            if (p.y > p.lineupY) {
                p.y -= 2.4; p.facingX = 0; p.facingY = -1; done = false;
                p.x += Math.floor(Date.now() / 150) % 2 === 0 ? 0.4 : -0.4;
            } else { p.y = p.lineupY; p.facingX = p.teamId === 1 ? 1 : -1; }
        });
        if (done) { matchState = 'INTRO_LINEUP'; introTimer = 70; }
    } else if (matchState === 'INTRO_LINEUP') {
        allPlayers.forEach(p => { p.facingX = 0; p.facingY = 1; });
        introTimer--;
        if (introTimer <= 0) { matchState = 'INTRO_ROSTERS'; introTimer = 260; }
    } else if (matchState === 'INTRO_ROSTERS') {
        // Times perfilados e apresentados: mostra a escalação dos 11 titulares
        // de cada equipe antes de liberar o pontapé inicial.
        allPlayers.forEach(p => { p.facingX = 0; p.facingY = 1; });
        introTimer--;
        if (introTimer <= 0) matchState = 'INTRO_DISPERSE';
    } else if (matchState === 'INTRO_DISPERSE') {
        let done = true;
        allPlayers.forEach(p => {
            const kx = getKickoffX(p.baseX, p.teamId);
            p.x = lerp(p.x, kx, 0.06); p.y = lerp(p.y, p.baseY, 0.06);
            p.facingX = (kx - p.x > 0) ? 1 : -1;
            if (Math.hypot(p.x - kx, p.y - p.baseY) > 5) done = false;
            else { p.x = kx; p.y = p.baseY; }
        });
        if (done) {
            matchState = 'PLAYING';
            giveKickoffPossession(kickoffTeam);
            playMatchMusic();
        }
    }
}

// ======================================================
// GAME LOOP
// ======================================================
// ======================================================
// GAME LOOP
// ======================================================
let gameLoopRunning = false;
function startGameLoop() {
    // Vários fluxos pedem o loop (escolha de time, cara-ou-coroa, retomar da
    // pausa, torneio). Sem esta trava, cada pedido criava um loop paralelo e
    // o jogo rodava 2x, 3x... mais rápido a cada partida.
    if (gameLoopRunning) return;
    gameLoopRunning = true;
    requestAnimationFrame(gameLoop);
}

function gameLoop() {
    if (matchState === 'MENU' || matchState === 'MODE_SEL' || matchState === 'TEAM_SEL' || matchState === 'PAUSED') {
        gameLoopRunning = false;
        return;
    }

    const steps = (gameMode === 'CVC') ? gameSpeed : 1;
    for (let i = 0; i < steps; i++) step();

    requestAnimationFrame(gameLoop);
}

function step() {
    const time = Date.now() / 1000;

    let dEng = Infinity, dFla = Infinity, cEng = null, cFla = null;
    allPlayers.forEach(p => {
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (p.teamId === 1 && d < dEng) { dEng = d; cEng = p; }
        if (p.teamId === 2 && d < dFla) { dFla = d; cFla = p; }
    });
    closestToBall[1] = cEng; closestToBall[2] = cFla;

    if (matchState === 'PLAYING') updateCamera(ball.x, ball.y, 0.07);
    else if (matchState === 'INTRO_WALK' || matchState === 'INTRO_LINEUP' || matchState === 'INTRO_ROSTERS' || matchState === 'INTRO_DISPERSE') updateCamera(FIELD_MID_X, fy(0.15) + 150, 0.05);
    else updateCamera(FIELD_MID_X, FIELD_MID_Y, 0.05);

    if (matchState === 'PLAYING') {
        const targetRefX = ball.owner ? ball.owner.x : ball.x;
        const targetRefY = ball.owner ? ball.owner.y : ball.y;
        referee.x = lerp(referee.x, clamp(targetRefX, FIELD_LEFT + 120, FIELD_RIGHT - 120), 0.04);
        referee.y = lerp(referee.y, clamp(targetRefY, FIELD_TOP + 120, FIELD_BOTTOM - 120), 0.04);
    }

    ctx.save();
    let shakeDx = 0, shakeDy = 0;
    if (screenShake > 0) {
        shakeDx = (Math.random() - 0.5) * screenShake; shakeDy = (Math.random() - 0.5) * screenShake;
        screenShake *= 0.85; if (screenShake < 0.5) screenShake = 0;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const panX = canvas.width / 2 - camera.x + shakeDx, panY = canvas.height / 2 - camera.y + shakeDy;
    ctx.translate(panX, panY);

    if (!pitchTexture) buildPitchTexture();
    ctx.drawImage(pitchTexture, 0, 0);
    drawCrowd(time);
    drawGoals();
    if (matchState === 'PLAYING' || matchState === 'INTRO_WALK' || matchState === 'INTRO_LINEUP' || matchState === 'INTRO_ROSTERS' || matchState === 'INTRO_DISPERSE') {
        drawReferee();
    }

    if (matchState === 'INTRO_WALK' || matchState === 'INTRO_LINEUP' || matchState === 'INTRO_ROSTERS' || matchState === 'INTRO_DISPERSE') {
        handleIntroAnimation();
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
    } else if (matchState === 'PLAYING') {
        ball.update();

        if (!isGoalScored) {
            matchTimer -= 1 / 60;
            if (ball.owner) { if (ball.owner.teamId === 1) stats.possession1++; else stats.possession2++; }
            else if (ball.intendedReceiver) { if (ball.intendedReceiver.teamId === 1) stats.possession1++; else stats.possession2++; }
            else stats.possessionNeutral++;
            if (matchTimer <= 0) {
                matchTimer = 0;
                matchState = currentHalf === 1 ? 'HALFTIME' : 'FULLTIME';
                showStatsScreen();
            }
        }

        if (gameMode === 'PVC') {
            if (ball.owner && ball.owner.teamId === 1) { activePlayer = ball.owner; globalPossession = 1; }
            else {
                if (dEng < 30) globalPossession = 1; else if (dFla < 30) globalPossession = 2;
                const cEngHuman = (cEng && cEng.role === 'GK') ? null : cEng;
                if (!activePlayer && cEngHuman) activePlayer = cEngHuman;
                if (globalPossession === 1) { if (dEng < 20 && cEngHuman) activePlayer = cEngHuman; }
                else if (activePlayer) {
                    const distActive = Math.hypot(ball.x - activePlayer.x, ball.y - activePlayer.y);
                    if (dEng < distActive - 50 && cEngHuman) activePlayer = cEngHuman;
                }
            }
        } else {
            activePlayer = null; 
            if (ball.owner) globalPossession = ball.owner.teamId;
            else if (dEng < 30) globalPossession = 1; else if (dFla < 30) globalPossession = 2;
        }

        allPlayers.forEach(p => { p.isActive = (p === activePlayer) && !isGoalScored; p.update(p.teamId === globalPossession); });
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        drawChargeBar();
        updateParticles(); drawParticles();
    } else if (matchState === 'HALFTIME' || matchState === 'FULLTIME') {
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        updateParticles(); drawParticles();
    }

    ctx.restore();
    if (matchState === 'INTRO_ROSTERS') drawIntroRosters(ctx);
    else drawScreenHUD();
}
