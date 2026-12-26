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
// Configurações do menu (persistidas no navegador): duração de cada tempo,
// som ligado/desligado e dificuldade escolhida. HALF_DURATION continua sendo
// o nome usado pelo resto do jogo, mas agora é variável.
const GAME_SETTINGS = (() => {
    const fallback = { halfDuration: 120, sound: true, difficulty: 'MEDIO', drawMode: 'DRAW', extraDuration: 60 };
    try { return Object.assign({}, fallback, JSON.parse(localStorage.getItem('retroSoccerSettings') || '{}')); }
    catch (e) { return fallback; }
})();
function saveGameSettings() {
    try { localStorage.setItem('retroSoccerSettings', JSON.stringify(GAME_SETTINGS)); } catch (e) {}
}
let HALF_DURATION = [60, 120, 180, 300].includes(GAME_SETTINGS.halfDuration) ? GAME_SETTINGS.halfDuration : 120;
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
let gameMode = 'PVC'; // 'PVC' jogando · 'COACH' treinador (CPU controla) · 'CVC' assistir
let gameSpeed = 1;

let currentDifficulty = 'MEDIO'; // validado logo abaixo, depois da tabela de níveis
let pendingModeForDiff = null;
let playerFormation = '4-4-2';

// Dificuldade = INTELIGÊNCIA da CPU, não velocidade. A velocidade quase não
// muda entre níveis (0,97x a 1,03x); o que escala é: tempo de reação/decisão,
// qualidade das escolhas (ruído de decisão), posicionamento de apoio e de
// cobertura, marcação homem a homem (alcance e firmeza), segundo homem na
// pressão, antecipação do passe/portador, erro de passe e de chute e leitura
// do goleiro. Ver usos em player.js (evaluateAttackOptions e Player.update).
const DIFFICULTY_LEVELS = {
    'FACIL':   { label: 'FÁCIL',        speedMod: 0.97, pressMod: 0.82, shotChance: 0.72,
                 reactionFrames: 34, decisionNoise: 0.34, supportQuality: 0.55, coverQuality: 0.45,
                 markRange: 190, markTightness: 0.35, markGap: 58, secondMan: false, secondManGap: 95,
                 anticipation: 0.15, passErrorMod: 1.9, shotErrorMod: 1.8, tackleMod: 0.72, gkReading: 0.55 },
    'MEDIO':   { label: 'MÉDIO',        speedMod: 0.99, pressMod: 0.96, shotChance: 1.0,
                 reactionFrames: 20, decisionNoise: 0.16, supportQuality: 0.82, coverQuality: 0.75,
                 markRange: 300, markTightness: 0.65, markGap: 38, secondMan: true, secondManGap: 78,
                 anticipation: 0.5, passErrorMod: 1.15, shotErrorMod: 1.1, tackleMod: 0.92, gkReading: 0.82 },
    'DIFICIL': { label: 'DIFÍCIL',      speedMod: 1.01, pressMod: 1.06, shotChance: 1.22,
                 reactionFrames: 11, decisionNoise: 0.06, supportQuality: 1.0, coverQuality: 0.95,
                 markRange: 390, markTightness: 0.85, markGap: 27, secondMan: true, secondManGap: 60,
                 anticipation: 0.85, passErrorMod: 0.72, shotErrorMod: 0.68, tackleMod: 1.08, gkReading: 1.0 },
    'SUPER':   { label: 'SUPERDIFÍCIL', speedMod: 1.03, pressMod: 1.13, shotChance: 1.38,
                 reactionFrames: 6, decisionNoise: 0.015, supportQuality: 1.12, coverQuality: 1.08,
                 markRange: 470, markTightness: 1.0, markGap: 20, secondMan: true, secondManGap: 48,
                 anticipation: 1.15, passErrorMod: 0.45, shotErrorMod: 0.42, tackleMod: 1.2, gkReading: 1.14 }
};
if (DIFFICULTY_LEVELS[GAME_SETTINGS.difficulty]) currentDifficulty = GAME_SETTINGS.difficulty;
function isHumanPlaying() { return gameMode === 'PVC' && !technicalAreaOpen; }
function cpuDifficultyFor(player) {
    return ((gameMode === 'PVC' || gameMode === 'COACH') && player && player.teamId === 2)
        ? DIFFICULTY_LEVELS[currentDifficulty]
        : DIFFICULTY_LEVELS.MEDIO;
}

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

document.getElementById('btn-mode-coach').addEventListener('click', () => {
    gameMode = 'COACH';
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
        GAME_SETTINGS.difficulty = currentDifficulty; saveGameSettings(); refreshMenuSettings();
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
        if (gameMode === 'CVC' || gameMode === 'COACH') {
            gameSpeed = 1;
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            document.getElementById('btn-speed-1').classList.add('active');
            speedControls.style.display = 'flex';
        } else {
            speedControls.style.display = 'none';
        }
        openPreMatchSettings({ kind: 'FRIENDLY', knockout: false }, () => {
            setupMatch();
            startGameLoop();
        }, () => {
            selectionTitle.innerText = gameMode === 'CVC' ? "ESCOLHA O TIME 2" : "ESCOLHA O ADVERSÁRIO";
            selectionTitle.style.color = "#DD0000";
            openTeamSelection(null, { categoriesEnabled: true, categoryIndex: currentCategoryIndex, excludeId: myTeamId });
            document.getElementById('team-selection').style.display = 'flex';
            matchState = 'TEAM_SEL';
        });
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
    if (gameMode === 'PVC' || gameMode === 'COACH') {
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

document.getElementById('btn-next-half').addEventListener('click', () => advanceMatchPeriod());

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
    if (typeof handleReplayPenaltyKey === 'function' && handleReplayPenaltyKey(e)) return;
    if (typeof handleTacticsKey === 'function' && handleTacticsKey(e)) return;
    if (e.code === 'KeyT') {
        e.preventDefault();
        if (!e.repeat) toggleTechnicalArea();
        return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (technicalAreaOpen) { closeTechnicalArea(true); pauseGame(); }
        else if (matchState === 'PAUSED') resumeGame();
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
const PAUSABLE_STATES = ['INTRO_WALK', 'INTRO_LINEUP', 'INTRO_ROSTERS', 'INTRO_DISPERSE', 'PLAYING', 'PENALTIES'];

function canPause() { return PAUSABLE_STATES.indexOf(matchState) !== -1; }
function showPauseButton() { if (pauseBtnEl) pauseBtnEl.style.display = 'flex'; }
function hidePauseButton() { if (pauseBtnEl) pauseBtnEl.style.display = 'none'; }

function pauseGame() {
    if (!canPause()) return;
    if (technicalAreaOpen) closeTechnicalArea(true);
    matchStateBeforePause = matchState;
    matchState = 'PAUSED';
    if (pauseOverlayEl) pauseOverlayEl.style.display = 'flex';
    // Escalação/substituições só fazem sentido pra quem está controlando um time (modo 1 Jogador)
    const btnLineup = document.getElementById('btn-pause-lineup');
    if (btnLineup) btnLineup.style.display = 'none';
    const btnTech = document.getElementById('btn-pause-technical');
    if (btnTech) btnTech.style.display = ((gameMode === 'PVC' || gameMode === 'COACH') && matchStateBeforePause === 'PLAYING') ? 'flex' : 'none';
}

function resumeGame() {
    if (matchState !== 'PAUSED' || !matchStateBeforePause) return;
    matchState = matchStateBeforePause;
    matchStateBeforePause = null;
    if (pauseOverlayEl) pauseOverlayEl.style.display = 'none';
    startGameLoop();
}

if (pauseBtnEl) pauseBtnEl.addEventListener('click', pauseGame);
const btnPauseTechnicalEl = document.getElementById('btn-pause-technical');
if (btnPauseTechnicalEl) btnPauseTechnicalEl.addEventListener('click', () => {
    resumeGame();
    openTechnicalArea();
});
const btnResumeEl = document.getElementById('btn-resume');
if (btnResumeEl) btnResumeEl.addEventListener('click', resumeGame);
const btnPauseExitEl = document.getElementById('btn-pause-exit');
if (btnPauseExitEl) btnPauseExitEl.addEventListener('click', () => {
    audioManager.stop();
    location.reload();
});

let scoreMyTeam = 0, scoreOppTeam = 0;
let lastGoalTeam = 0, lastGoalTimer = 0; // destaque do placar logo após o gol
let isGoalScored = false;
let goalResetTimer = 0; // quadros de comemoração até a saída de bola (watchdog no step)
let messageTimer = 0, matchMessage = "";
let globalPossession = 0;
let activePlayer = null;
let referee = { x: FIELD_MID_X - 260, y: FIELD_MID_Y + 300, vx: 0, vy: 0, facingX: 1, facingY: 0, moving: false, animPhase: 0, whistle: 0, cardFlash: 0, cardColor: '#FFD84D' };
let teamCards = { 1: { yellow: 0, red: 0 }, 2: { yellow: 0, red: 0 } };
// `particles` (papel picado / confete) e as funções que o animam agora moram
// em animacao.js, junto com o resto das animações de celebração do jogo.

function resetReferee() {
    referee = { x: FIELD_MID_X - 260, y: FIELD_MID_Y + 300, vx: 0, vy: 0, facingX: 1, facingY: 0, moving: false, animPhase: 0, whistle: 0, cardFlash: 0, cardColor: '#FFD84D' };
}

// Posicionamento do árbitro: sistema diagonal, PERTO do lance (pedido do
// Rômulo: antes ficava longe demais). Alvo a ~276px da bola e distância
// mínima de 190px: acompanha a jogada de perto, sem ficar colado nela nem
// atrapalhar passe/chute, desviando dos jogadores.
const REFEREE_TARGET_BACK = 185;   // atrás da linha da bola
const REFEREE_TARGET_SIDE = 205;   // deslocado para o lado
const REFEREE_MIN_BALL_DIST = 190; // nunca mais perto que isto da bola
function updateReferee() {
    const focusX = ball.owner ? ball.owner.x : ball.x;
    const focusY = ball.owner ? ball.owner.y : ball.y;
    const attackDir = ball.owner ? ball.owner.attackDir : (focusX > FIELD_MID_X ? 1 : -1);
    // Diagonal: quando a bola está num lado do campo, o juiz fica no quadrante
    // diagonal oposto, olhando o lance de frente e de lado.
    const side = focusY < FIELD_MID_Y ? 1 : -1;
    let targetX = focusX - attackDir * REFEREE_TARGET_BACK;
    let targetY = focusY + side * REFEREE_TARGET_SIDE;
    // Perto das áreas, aproxima-se da entrada da área sem entrar nela.
    if (Math.abs(focusX - FIELD_LEFT) < 430 || Math.abs(focusX - FIELD_RIGHT) < 430) {
        targetX = focusX - attackDir * 150;
        targetY = FIELD_MID_Y + side * 230;
    }
    targetX = clamp(targetX, FIELD_LEFT + 70, FIELD_RIGHT - 70);
    targetY = clamp(targetY, FIELD_TOP + 70, FIELD_BOTTOM - 70);
    // Distância mínima da bola: se o alvo cair perto demais, empurra para fora.
    const dBall = Math.hypot(targetX - focusX, targetY - focusY);
    if (dBall < REFEREE_MIN_BALL_DIST) {
        const push = (REFEREE_MIN_BALL_DIST - Math.max(dBall, 1));
        targetX += ((targetX - focusX) / Math.max(dBall, 1)) * push;
        targetY += ((targetY - focusY) / Math.max(dBall, 1)) * push;
    }
    // Não atravessa jogadores: desvia de quem estiver no caminho.
    allPlayers.forEach(pl => {
        const d = Math.hypot(targetX - pl.x, targetY - pl.y);
        if (d > 0 && d < 70) { targetX += ((targetX - pl.x) / d) * (70 - d); targetY += ((targetY - pl.y) / d) * (70 - d); }
    });
    targetX = clamp(targetX, FIELD_LEFT + 50, FIELD_RIGHT - 50);
    targetY = clamp(targetY, FIELD_TOP + 50, FIELD_BOTTOM - 50);

    const dx = targetX - referee.x, dy = targetY - referee.y;
    const dist = Math.hypot(dx, dy);
    const speed = dist > 420 ? 3.8 : dist > 180 ? 2.9 : 2.0; // corre atrás do lance, anda perto dele
    const wantVx = dist > 14 ? (dx / dist) * Math.min(speed, dist * 0.045 + 0.7) : 0;
    const wantVy = dist > 14 ? (dy / dist) * Math.min(speed, dist * 0.045 + 0.7) : 0;
    referee.vx = lerp(referee.vx, wantVx, 0.08);
    referee.vy = lerp(referee.vy, wantVy, 0.08);
    referee.x += referee.vx; referee.y += referee.vy;
    referee.moving = Math.hypot(referee.vx, referee.vy) > 0.35;
    if (referee.moving) referee.animPhase += 0.32;
    // Olha para a bola, como um árbitro de verdade.
    const look = Math.hypot(focusX - referee.x, focusY - referee.y) || 1;
    referee.facingX = (focusX - referee.x) / look;
    referee.facingY = (focusY - referee.y) / look;
    if (referee.cardFlash > 0) referee.cardFlash--;
}

function awardCard(teamId, player, color) {
    if (!teamId || !player || player.isSentOff) return;
    referee.cardFlash = 150; referee.cardColor = color === 'red' ? '#FF3B3B' : '#FFD84D'; referee.whistle = 70;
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
    // Árbitro no mesmo estilo voxel dos jogadores: camisa preta de árbitro com
    // faixa no peito, calção preto, meião preto, apito no cordão e cartões no
    // bolso (o cartão sobe na mão quando ele aplica um, via referee.cardFlash).
    const s = persp(referee.y) * 1.35;
    const x = referee.x, y = referee.y;
    const swing = referee.moving ? Math.sin(referee.animPhase) * 6 * s : 0;
    const skin = '#c88958', hair = '#241a12';
    const shirt = '#15151c', shorts = '#0b0b10', trim = '#FFEA00';

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(x, y + 17 * s, 13 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();

    const legW = 3.4 * s, legH = 7.6 * s, shoeH = 3.2 * s;
    const legLx = x - 4.7 * s, legLy = y + 6 * s + swing * 0.3;
    const legRx = x + 1.3 * s, legRy = y + 6 * s - swing * 0.3;
    voxelBlock(ctx, legLx, legLy, legW, legH, '#15151c');
    voxelBlock(ctx, legRx, legRy, legW, legH, '#15151c');
    voxelBlock(ctx, legLx - 0.3 * s, legLy + legH, legW + 0.6 * s, shoeH, '#000000', 8, 30);
    voxelBlock(ctx, legRx - 0.3 * s, legRy + legH, legW + 0.6 * s, shoeH, '#000000', 8, 30);

    const bodyW = 14 * s, bodyH = 16 * s, bodyX = x - bodyW / 2, bodyY = y - 12 * s;
    voxelBlock(ctx, bodyX, bodyY, bodyW, bodyH, shirt, 30, 18);
    // faixa de árbitro + escudo no peito
    ctx.fillStyle = trim;
    ctx.fillRect(bodyX, y - 9 * s, bodyW, 2.2 * s);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 2.4 * s, y - 6.4 * s, 3.2 * s, 3.8 * s);
    ctx.fillStyle = '#c40000';
    ctx.fillRect(x + 3.1 * s, y - 5.8 * s, 1.8 * s, 1.4 * s);
    // cordão do apito
    ctx.strokeStyle = '#dddddd'; ctx.lineWidth = Math.max(1, 0.8 * s);
    ctx.beginPath(); ctx.moveTo(x - 2.6 * s, y - 11 * s); ctx.lineTo(x, y - 4.6 * s); ctx.lineTo(x + 2.6 * s, y - 11 * s); ctx.stroke();
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(x - 1.4 * s, y - 4.8 * s, 2.8 * s, 1.8 * s);

    voxelBlock(ctx, x - 6 * s, y + 2 * s, 12 * s, 6 * s, shorts, 26, 16);

    const armW = 3 * s, armH = 9 * s;
    const showingCard = referee.cardFlash > 0;
    const armSwing = referee.moving ? Math.sin(referee.animPhase + Math.PI) * 4 * s : 0;
    const armLx = x - 9.5 * s, armLy = y - 9 * s + armSwing * 0.3;
    voxelBlock(ctx, armLx, armLy, armW, armH, shirt, 30, 18);
    voxelBlock(ctx, armLx, armLy + armH - 1 * s, armW, 3 * s, skin, 18, 20);
    if (showingCard) {
        // braço direito erguido mostrando o cartão
        const armRx = x + 6.5 * s, armRy = y - 21 * s;
        voxelBlock(ctx, armRx, armRy, armW, 12 * s, shirt, 30, 18);
        voxelBlock(ctx, armRx, armRy - 3 * s, armW, 3 * s, skin, 18, 20);
        ctx.fillStyle = referee.cardColor;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1;
        ctx.fillRect(armRx - 0.6 * s, armRy - 10.5 * s, 4.4 * s, 6.4 * s);
        ctx.strokeRect(armRx - 0.6 * s, armRy - 10.5 * s, 4.4 * s, 6.4 * s);
    } else {
        const armRx = x + 6.5 * s, armRy = y - 9 * s - armSwing * 0.3;
        voxelBlock(ctx, armRx, armRy, armW, armH, shirt, 30, 18);
        voxelBlock(ctx, armRx, armRy + armH - 1 * s, armW, 3 * s, skin, 18, 20);
    }

    const headW = 10.5 * s, headH = 9.5 * s;
    const headX = x - headW / 2, headY = y - 21 * s;
    voxelBlock(ctx, headX, headY, headW, headH, skin, 18, 18);
    voxelBlock(ctx, headX - 0.4 * s, headY - 4.2 * s + 0.8 * s, headW + 0.8 * s, 4.2 * s, hair, 22, 24);
    if (s > 0.85) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        const eyeY = headY + headH * 0.52, eyeDx = headW * 0.22;
        ctx.fillRect(x - eyeDx - 0.6 * s, eyeY, 1.2 * s, 1.2 * s);
        ctx.fillRect(x + eyeDx - 0.6 * s, eyeY, 1.2 * s, 1.2 * s);
    }
    if (referee.whistle > 0) {
        referee.whistle--;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `${8 * s}px "Press Start 2P"`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('♪', x + 10 * s, y - 27 * s);
    }
}

// ======================================================
// UNIFORME DO GOLEIRO
// ======================================================
// Camisa e calção do goleiro sempre diferentes do time de linha dele, do
// adversário e do outro goleiro: escolhe da paleta o par com maior distância
// de cor para os uniformes em campo (e para o goleiro já escolhido).
const GK_KIT_PALETTE = [
    { shirt: '#ffe600', shorts: '#111111', sock: '#ffe600', trim: '#111111' },
    { shirt: '#ff7a00', shorts: '#101828', sock: '#ff7a00', trim: '#101828' },
    { shirt: '#00d5ff', shorts: '#071f4d', sock: '#00d5ff', trim: '#071f4d' },
    { shirt: '#ff2fb3', shorts: '#160a24', sock: '#ff2fb3', trim: '#160a24' },
    { shirt: '#7dff00', shorts: '#2b1055', sock: '#7dff00', trim: '#2b1055' },
    { shirt: '#ffffff', shorts: '#c40000', sock: '#ffffff', trim: '#c40000' },
    { shirt: '#6a00ff', shorts: '#ffe600', sock: '#6a00ff', trim: '#ffe600' }, // roxo: preto é do juiz
    { shirt: '#00c853', shorts: '#ffffff', sock: '#00c853', trim: '#ffffff' }
];
function hexRgb(hex) {
    const n = parseInt(String(hex || '#000000').replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function colorDistance(a, b) {
    const x = hexRgb(a), y = hexRgb(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
function goalkeeperKitFor(teamData, oppData, otherGkKit) {
    const avoidShirts = [teamData && teamData.shirt, oppData && oppData.shirt, otherGkKit && otherGkKit.shirt].filter(Boolean);
    const avoidShorts = [teamData && teamData.shorts, oppData && oppData.shorts, otherGkKit && otherGkKit.shorts].filter(Boolean);
    let best = GK_KIT_PALETTE[0], bestScore = -Infinity;
    GK_KIT_PALETTE.forEach(kit => {
        const shirtScore = Math.min(...avoidShirts.map(c => colorDistance(kit.shirt, c)));
        const shortsScore = Math.min(...avoidShorts.map(c => colorDistance(kit.shorts, c)));
        const score = shirtScore * 1.6 + shortsScore;
        if (score > bestScore) { bestScore = score; best = kit; }
    });
    return best;
}
function kitForPlayerSlot(teamData, oppData, role, otherGkKit) {
    return role === 'GK' ? goalkeeperKitFor(teamData, oppData, otherGkKit) : teamData;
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
    resetReplayPenaltyState();
    resetMatchTactics(); // time 1: tática do pré-jogo; time 2: tática própria da CPU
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
    const useManualLineup1 = (gameMode === 'PVC' || gameMode === 'COACH') && manualLineup1 && manualLineup1.length === form1.length &&
        manualLineupTeamId === myTeamId && manualLineupFormation === playerFormation;
    const lineup1 = useManualLineup1 ? pickStartersFromManual(squad1, form1, manualLineup1) : pickStartersFromSquad(squad1, form1);
    const lineup2 = pickStartersFromSquad(squad2, form2);
    teamBenches[1] = lineup1.bench;
    teamBenches[2] = lineup2.bench;
    matchStarters[1] = lineup1.starters.map(e => e.player);
    matchStarters[2] = lineup2.starters.map(e => e.player);
    teamSubsUsed[1] = 0; teamSubsUsed[2] = 0;

    const gkKit1 = goalkeeperKitFor(myTeamData, oppTeamData, null);
    const gkKit2 = goalkeeperKitFor(oppTeamData, myTeamData, gkKit1);
    lineup1.starters.forEach((entry, i) => {
        const f = entry.slot;
        const kit = f.role === 'GK' ? gkKit1 : myTeamData;
        const pl = new Player(kit.shirt, kit.shorts, kit.sock, kit.trim, 1, f.role, f.p[0], f.p[1], entry.player);
        pl.x = FIELD_MID_X - 60; pl.y = WORLD_H + 40 + i * 40;
        pl.slotIndex = i;
        pl.lineupX = FIELD_MID_X - 60; pl.lineupY = fy(0.15) + i * 32;
        allPlayers.push(pl);
    });
    lineup2.starters.forEach((entry, i) => {
        const f = entry.slot;
        const kit = f.role === 'GK' ? gkKit2 : oppTeamData;
        const pl = new Player(kit.shirt, kit.shorts, kit.sock, kit.trim, 2, f.role, f.p[0], f.p[1], entry.player);
        pl.x = FIELD_MID_X + 60; pl.y = WORLD_H + 40 + i * 40;
        pl.slotIndex = i;
        pl.lineupX = FIELD_MID_X + 60; pl.lineupY = fy(0.15) + i * 32;
        allPlayers.push(pl);
    });

    matchState = 'INTRO_WALK';
    matchTimer = HALF_DURATION;
    showPauseButton();
    showTechnicalButton();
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
    if (best) {
        assignBallOwner(best);
        // Saída humana parada não trava a partida: sem tecla por ~6s, o
        // jogador toca a bola sozinho (qualquer tecla zera o relógio).
        if (team === 1 && isHumanPlaying()) ball.kickoffIdleTimer = 360;
    }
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
    clearReplayBuffer();
    if (typeof pendingOffside !== 'undefined') pendingOffside = null;
    allPlayers.forEach(p => {
        p.x = getKickoffX(p.baseX, p.teamId); p.y = p.baseY;
        p.vx = 0; p.vy = 0; p.sprintTrail = []; p.kickCooldown = 0; p.celebSlot = null; p.dribbleTimer = 0; p.makingRun = false; p.runTimer = 0;
    });
    ball.x = FIELD_MID_X; ball.y = FIELD_MID_Y; ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.owner = null; ball.intendedReceiver = null;
    globalPossession = 0; activePlayer = null;
    giveKickoffPossession(kickoffTeam);
}

function showStatsScreen() {
    const endAction = penaltyResult ? 'FULLTIME'
        : periodEndAction(currentHalf, scoreMyTeam, scoreOppTeam, matchDrawMode);
    settleTechnicalAreaForTransition(endAction === 'FULLTIME');
    hidePauseButton();
    hideTechnicalButton();
    document.getElementById('stats-screen').style.display = 'flex';
    document.getElementById('stats-title').innerText = endAction === 'FULLTIME' ? "FIM DE JOGO" : periodEndTitle(currentHalf);
    document.getElementById('btn-next-half').innerText =
        endAction === 'SECOND_HALF' ? "INICIAR 2º TEMPO" :
        endAction === 'EXTRA_1' ? "INICIAR PRORROGAÇÃO" :
        endAction === 'EXTRA_2' ? "2º TEMPO DA PRORROGAÇÃO" :
        endAction === 'PENALTIES' ? "IR PARA OS PÊNALTIS" :
        (tournamentPendingCallback ? "VOLTAR AO TORNEIO" : "NOVA PARTIDA");
    const penaltyRow = document.getElementById('stat-penalty-row');
    const resultRow = document.getElementById('stat-result-row');
    if (penaltyRow) penaltyRow.style.display = penaltyResult ? 'flex' : 'none';
    if (penaltyResult) {
        document.getElementById('stat-penalty1').innerText = penaltyResult.score1;
        document.getElementById('stat-penalty2').innerText = penaltyResult.score2;
    }
    if (resultRow) {
        const winner = penaltyResult ? penaltyResult.winnerTeam
            : scoreMyTeam > scoreOppTeam ? 1 : scoreOppTeam > scoreMyTeam ? 2 : null;
        resultRow.style.display = endAction === 'FULLTIME' ? 'flex' : 'none';
        document.getElementById('stat-result-text').innerText = winner
            ? `${(winner === 1 ? myTeamData : oppTeamData).name} VENCEU${penaltyResult ? ' NOS PÊNALTIS' : extraTimePlayed ? ' NA PRORROGAÇÃO' : ''}!`
            : 'EMPATE!';
    }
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
    if (matchState === 'MENU' || matchState === 'MODE_SEL' || matchState === 'TEAM_SEL' || matchState === 'PREMATCH' || matchState === 'PAUSED') {
        gameLoopRunning = false;
        return;
    }

    const steps = (replayActive || varReview || offsideStoppage || matchState === 'PENALTIES') ? 1 : (gameMode === 'CVC' || gameMode === 'COACH') ? gameSpeed : 1;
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

    // Replay avança antes da câmera/pan p/ o enquadramento ser o do snapshot.
    const replayShowing = matchState === 'PLAYING' && updateGoalReplay();
    // VAR checando / apito de impedimento: jogo parado, relógio parado.
    if (matchState === 'PLAYING' && !replayShowing && !varReview && !offsideStoppage) updateOffsideTimers();
    const varShowing = matchState === 'PLAYING' && updateVarReview();
    const offsideShowing = matchState === 'PLAYING' && !varShowing && updateOffsideStoppage();
    const frozenShowing = replayShowing || varShowing || offsideShowing;
    if (matchState === 'PLAYING' && !frozenShowing) updateCamera(ball.x, ball.y, 0.07);
    else if (matchState === 'INTRO_WALK' || matchState === 'INTRO_LINEUP' || matchState === 'INTRO_ROSTERS' || matchState === 'INTRO_DISPERSE') updateCamera(FIELD_MID_X, fy(0.15) + 150, 0.05);
    else if (matchState !== 'PLAYING') updateCamera(FIELD_MID_X, FIELD_MID_Y, 0.05);

    if (matchState === 'PLAYING' && !frozenShowing) updateReferee();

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
    } else if (matchState === 'PLAYING' && frozenShowing) {
        // Replay do gol / VAR / apito: só os snapshots se mexem; relógio,
        // bola e jogadores da partida de verdade ficam intactos.
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        if (varShowing) drawVarLines();
        updateParticles(); drawParticles();
    } else if (matchState === 'PLAYING') {
        // Esquema novo (área técnica): posição-base desliza, sem teleporte.
        allPlayers.forEach(p => {
            if (p.targetBaseX != null) {
                p.baseX = lerp(p.baseX, p.targetBaseX, 0.035);
                p.baseY = lerp(p.baseY, p.targetBaseY, 0.035);
                if (Math.hypot(p.baseX - p.targetBaseX, p.baseY - p.targetBaseY) < 1.5) {
                    p.baseX = p.targetBaseX; p.baseY = p.targetBaseY;
                    p.targetBaseX = null; p.targetBaseY = null;
                }
            }
        });
        // Watchdogs anti soft-lock (quadros, não relógio de parede):
        if (isGoalScored) {
            if (goalResetTimer > 0) goalResetTimer--;
            // Com replay agendado, a saída espera a comemoração + replay.
            if (goalResetTimer <= 0 && goalCelebrationTimer <= 0 && !replayActive) {
                resetPositionsForKickoff();
                isGoalScored = false;
                celebrationTeamId = null;
            }
        } else if (ball.owner && ball.owner.role === 'GK' && ball.gkHoldTimer > 0) {
            if (--ball.gkHoldTimer <= 0) ball.owner.tryToKickBall('ai');
        } else if (ball.owner && ball.kickoffIdleTimer > 0) {
            const anyKey = keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight || keys.e || keys.s || keys.d || keys.a;
            if (anyKey) ball.kickoffIdleTimer = 0;
            else if (--ball.kickoffIdleTimer <= 0) ball.owner.tryToKickBall('ai');
        }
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

        if (isHumanPlaying()) {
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

        updateMatchTactics(); // contra-ataque (troca de posse) + mentalidade da CPU
        allPlayers.forEach(p => { p.isActive = (p === activePlayer) && !isGoalScored; p.update(p.teamId === globalPossession); });
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        drawChargeBar();
        updateParticles(); drawParticles();
        recordReplayFrame();
    } else if (matchState === 'PENALTIES') {
        updatePenaltyShootout();
        drawReferee();
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        updateParticles(); drawParticles();
    } else if (matchState === 'HALFTIME' || matchState === 'FULLTIME') {
        allPlayers.sort((a, b) => a.y - b.y);
        allPlayers.forEach(p => p.draw(ctx));
        ball.draw(ctx);
        updateParticles(); drawParticles();
    }

    ctx.restore();
    if (matchState === 'INTRO_ROSTERS') drawIntroRosters(ctx);
    else if (matchState === 'PENALTIES') drawScoreBug();
    else drawScreenHUD();
    drawReplayOverlay();
    drawVarOverlay();
}

// ======================================================
// MENU PRINCIPAL V2 — vitrine do jogador + configurações
// ======================================================
// À direita, um jogador grande do próprio jogo troca de camisa a cada 30
// segundos (uniformes reais de seleções/clubes do jogo, com nome e overall).
// À esquerda, além de iniciar/campeonatos, opções que funcionam de verdade:
// dificuldade (inteligência da CPU), duração de cada tempo, som, ajuda e
// rever o trailer. Tudo persistido em localStorage.
const MENU_SHOWCASE_TEAMS = [
    ['brazil', 'SELEÇÃO'], ['flamengo', 'CLUBE'], ['argentina', 'SELEÇÃO'],
    ['palmeiras', 'CLUBE'], ['france', 'SELEÇÃO'], ['corinthians', 'CLUBE'],
    ['spain', 'SELEÇÃO'], ['fluminense', 'CLUBE'], ['germany', 'SELEÇÃO'],
    ['bocajuniors', 'CLUBE'], ['portugal', 'SELEÇÃO'], ['saopaulo', 'CLUBE'],
    ['england', 'SELEÇÃO'], ['riverplate', 'CLUBE'], ['netherlands', 'SELEÇÃO'],
    ['santos', 'CLUBE']
].filter(([id]) => teamsData[id]);
const MENU_SHOWCASE_SECONDS = 30;
let menuShowcaseIndex = 0;
let menuShowcaseElapsed = 0;

function renderMenuShowcase() {
    const wrap = document.getElementById('menu-showcase-player');
    if (!wrap || MENU_SHOWCASE_TEAMS.length === 0) return;
    const [id, kind] = MENU_SHOWCASE_TEAMS[menuShowcaseIndex % MENU_SHOWCASE_TEAMS.length];
    const team = teamsData[id];
    wrap.innerHTML = spriteSvgForTeam(team);
    wrap.classList.remove('swap');
    void wrap.offsetWidth; // reinicia a animação de troca
    wrap.classList.add('swap');
    document.getElementById('menu-showcase-team').textContent = team.name;
    document.getElementById('menu-showcase-meta').textContent = `${kind} · OVR ${team.overall}`;
    const card = document.querySelector('.menu-showcase');
    if (card) card.style.boxShadow = `7px 7px 0 #000, 0 0 34px ${team.shirt}55`;
}
function nextMenuShowcase() {
    menuShowcaseIndex = (menuShowcaseIndex + 1) % MENU_SHOWCASE_TEAMS.length;
    menuShowcaseElapsed = 0;
    renderMenuShowcase();
}
setInterval(() => {
    const menu = document.getElementById('main-menu');
    if (!menu || menu.style.display === 'none') return;
    menuShowcaseElapsed += 0.25;
    const fill = document.getElementById('menu-showcase-progress-fill');
    if (fill) fill.style.width = Math.min(100, (menuShowcaseElapsed / MENU_SHOWCASE_SECONDS) * 100) + '%';
    if (menuShowcaseElapsed >= MENU_SHOWCASE_SECONDS) nextMenuShowcase();
}, 250);
const menuShowcaseEl = document.getElementById('menu-showcase-player');
if (menuShowcaseEl) menuShowcaseEl.addEventListener('click', nextMenuShowcase);

const MENU_DURATION_OPTIONS = [60, 120, 180, 300];
function refreshMenuSettings() {
    const diffEl = document.getElementById('menu-difficulty-value');
    if (diffEl) diffEl.textContent = DIFFICULTY_LEVELS[currentDifficulty].label;
    const durEl = document.getElementById('menu-duration-value');
    if (durEl) durEl.textContent = `${HALF_DURATION / 60} MIN / TEMPO`;
    const soundEl = document.getElementById('menu-sound-value');
    if (soundEl) soundEl.textContent = GAME_SETTINGS.sound ? 'LIGADO' : 'DESLIGADO';
}
function applySoundSetting() {
    audioManager.setMuted(!GAME_SETTINGS.sound);
    refreshMenuSettings();
}
const btnMenuDifficulty = document.getElementById('btn-menu-difficulty');
if (btnMenuDifficulty) btnMenuDifficulty.addEventListener('click', () => {
    const order = ['FACIL', 'MEDIO', 'DIFICIL', 'SUPER'];
    currentDifficulty = order[(order.indexOf(currentDifficulty) + 1) % order.length];
    GAME_SETTINGS.difficulty = currentDifficulty;
    saveGameSettings(); refreshMenuSettings();
});
const btnMenuDuration = document.getElementById('btn-menu-duration');
if (btnMenuDuration) btnMenuDuration.addEventListener('click', () => {
    const i = MENU_DURATION_OPTIONS.indexOf(HALF_DURATION);
    HALF_DURATION = MENU_DURATION_OPTIONS[(i + 1) % MENU_DURATION_OPTIONS.length];
    GAME_SETTINGS.halfDuration = HALF_DURATION;
    saveGameSettings(); refreshMenuSettings();
});
const btnMenuSound = document.getElementById('btn-menu-sound');
if (btnMenuSound) btnMenuSound.addEventListener('click', () => {
    GAME_SETTINGS.sound = !GAME_SETTINGS.sound;
    saveGameSettings(); applySoundSetting();
    if (GAME_SETTINGS.sound) playMenuMusic();
});
const btnMenuControls = document.getElementById('btn-menu-controls');
if (btnMenuControls) btnMenuControls.addEventListener('click', () => {
    document.getElementById('main-menu').style.display = 'none';
    document.getElementById('controls-help').style.display = 'flex';
});
const btnControlsBack = document.getElementById('btn-controls-back');
if (btnControlsBack) btnControlsBack.addEventListener('click', () => {
    document.getElementById('controls-help').style.display = 'none';
    document.getElementById('main-menu').style.display = 'flex';
});
const btnMenuTrailer = document.getElementById('btn-menu-trailer');
if (btnMenuTrailer) btnMenuTrailer.addEventListener('click', () => {
    document.getElementById('main-menu').style.display = 'none';
    if (typeof restartTrailer === 'function') restartTrailer();
});
renderMenuShowcase();
refreshMenuSettings();
applySoundSetting();
