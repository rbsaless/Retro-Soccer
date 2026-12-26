// ======================================================
// ESCALAÇÃO — ESCOLHA DE TITULARES E SUBSTITUIÇÕES
// ======================================================
// Esta tela é usada em dois momentos:
//  1) PREMATCH: depois de escolher a formação tática (antes de escolher o
//     adversário), o jogador pode trocar qualquer um dos 11 titulares
//     sugeridos automaticamente por outro jogador do elenco de 22.
//  2) INGAME: pausando o jogo a qualquer momento e clicando em "ESCALAÇÃO",
//     o jogador pode substituir titulares em campo pelos reservas do banco.
//     Cada time tem direito a no máximo MAX_SUBSTITUTIONS substituições por
//     partida (a mesma regra vale pras trocas automáticas do intervalo).
// ======================================================

const MAX_SUBSTITUTIONS = 6;
let teamSubsUsed = { 1: 0, 2: 0 };

// Escalação manual salva pelo jogador na tela PREMATCH (array de 11 jogadores
// do elenco, um por slot da formação, na mesma ordem de getFormationCoordinates).
// Só é reaproveitada se ainda for do MESMO time e da MESMA formação escolhidos.
let manualLineup1 = null;
let manualLineupTeamId = null;
let manualLineupFormation = null;

const lineupScreenEl = document.getElementById('lineup-screen');
const lineupTitleEl = document.getElementById('lineup-title');
const lineupSubtitleEl = document.getElementById('lineup-subtitle');
const lineupWrapperEl = document.getElementById('lineup-wrapper');
const lineupActionsEl = document.getElementById('lineup-actions');

let lineupMode = null;          // 'PREMATCH' | 'INGAME'
let lineupOnDone = null;        // callback chamado ao confirmar a escalação (só no PREMATCH)
let lineupSquad = [];           // elenco completo (22) — usado no PREMATCH
let lineupSlots = [];           // slots da formação (role/pos) — usado no PREMATCH
let lineupAssignments = [];     // jogador escolhido por slot — usado no PREMATCH
let lineupPickingIndex = null;  // índice do slot/titular sendo trocado no momento (null = lista normal)

function lineupPosLabel(pos) {
    return { GK: 'GOLEIRO', ZAG: 'ZAGUEIRO', LAT: 'LATERAL', VOL: 'VOLANTE', MEI: 'MEIA', ATA: 'ATACANTE' }[pos] || pos;
}
function lineupPosShort(pos) {
    return { GK: 'GOL' }[pos] || pos;
}
// Cor de destaque por posição (mesmo padrão em toda a tela de Escalação)
function lineupPosColor(pos) {
    return { GK: '#FFC107', ZAG: '#3d6bff', LAT: '#17c3d6', VOL: '#2ecc71', MEI: '#c9b6ff', ATA: '#ff4d4d' }[pos] || '#888';
}

// mode: 'PREMATCH' (escolher os 11 titulares antes da partida) ou
// 'INGAME' (fazer substituições durante o jogo, aberto pela tela de pausa).
// onDone (só usado no PREMATCH) é chamado quando o jogador confirma a escalação.
function openLineupEditor(mode, onDone) {
    lineupMode = mode;
    lineupOnDone = onDone || null;
    lineupPickingIndex = null;

    if (mode === 'PREMATCH') {
        lineupSquad = generateSquadForTeam(myTeamId);
        lineupSlots = getFormationCoordinates(playerFormation, 1);

        const canReuseManual = manualLineup1 && manualLineup1.length === lineupSlots.length &&
            manualLineupTeamId === myTeamId && manualLineupFormation === playerFormation;
        if (canReuseManual) {
            lineupAssignments = manualLineup1.slice();
        } else {
            const auto = pickStartersFromSquad(lineupSquad, lineupSlots);
            lineupAssignments = auto.starters.map(s => s.player);
        }

        lineupTitleEl.innerText = "ESCALAÇÃO";
    } else {
        lineupTitleEl.innerText = "ESCALAÇÃO";
    }

    lineupScreenEl.style.display = 'flex';
    renderLineupScreen();
}

function closeLineupEditor() {
    lineupScreenEl.style.display = 'none';
}

function renderLineupScreen() {
    if (lineupPickingIndex !== null) renderLineupPicker();
    else if (lineupMode === 'PREMATCH') renderLineupPrematchList();
    else renderLineupIngameList();
}

function lineupActionButtons(buttons) {
    lineupActionsEl.innerHTML = '';
    buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.className = 'menu-btn' + (b.alt ? ' menu-btn-alt' : '') + ' lineup-action-btn';
        btn.innerText = b.label;
        if (b.disabled) btn.disabled = true;
        btn.addEventListener('click', b.onClick);
        lineupActionsEl.appendChild(btn);
    });
}

function makeLineupRow(opts) {
    // opts: { pos, name, sub, buttonLabel, onButtonClick, disabled, overall }
    const row = document.createElement('div');
    row.className = 'lineup-row';

    const badge = document.createElement('span');
    badge.className = 'lineup-row-badge';
    const posColor = lineupPosColor(opts.pos);
    badge.style.background = posColor;
    badge.style.color = (typeof isLightColor === 'function' && isLightColor(posColor)) ? '#101010' : '#FFFFFF';
    badge.innerText = lineupPosShort(opts.pos);
    row.appendChild(badge);

    const info = document.createElement('div');
    info.className = 'lineup-row-info';
    const nameEl = document.createElement('span');
    nameEl.className = 'lineup-row-name';
    nameEl.innerText = opts.name;
    const subEl = document.createElement('span');
    subEl.className = 'lineup-row-sub';
    subEl.innerText = opts.sub;
    info.appendChild(nameEl); info.appendChild(subEl);
    row.appendChild(info);

    if (opts.overall !== undefined) {
        const ovr = document.createElement('span');
        ovr.className = 'lineup-row-ovr';
        ovr.style.color = getOverallColor(opts.overall);
        ovr.innerText = opts.overall;
        row.appendChild(ovr);
    }

    if (opts.buttonLabel) {
        const btn = document.createElement('button');
        btn.className = 'lineup-row-btn';
        btn.innerText = opts.buttonLabel;
        btn.disabled = !!opts.disabled;
        btn.addEventListener('click', opts.onButtonClick);
        row.appendChild(btn);
    }
    return row;
}

function makeLineupColumn(title, accentColor, rows) {
    const col = document.createElement('div');
    col.className = 'lineup-col';
    const head = document.createElement('div');
    head.className = 'lineup-col-title';
    head.style.borderColor = accentColor;
    head.innerText = title;
    col.appendChild(head);
    const list = document.createElement('div');
    list.className = 'lineup-list';
    rows.forEach(r => list.appendChild(r));
    col.appendChild(list);
    return col;
}

// ------------------------------------------------------
// PREMATCH: à esquerda os 11 titulares (com destaque colorido por posição),
// à direita os 11 reservas do elenco que não foram escalados
// ------------------------------------------------------
function renderLineupPrematchList() {
    lineupSubtitleEl.innerText = `${myTeamData.name} · ESCOLHA SEUS 11 TITULARES (${playerFormation})`;

    const startersRows = lineupSlots.map((slot, i) => {
        const p = lineupAssignments[i];
        return makeLineupRow({
            pos: slot.pos,
            name: `#${p.number} ${p.name}`,
            sub: lineupPosLabel(slot.pos),
            overall: p.overall,
            buttonLabel: 'TROCAR',
            onButtonClick: () => { lineupPickingIndex = i; renderLineupScreen(); }
        });
    });

    const reserves = lineupSquad.filter(p => lineupAssignments.indexOf(p) === -1)
        .sort((a, b) => b.overall - a.overall);
    const reserveRows = reserves.map(p => makeLineupRow({
        pos: p.pos, name: `#${p.number} ${p.name}`, sub: lineupPosLabel(p.pos), overall: p.overall
    }));

    lineupWrapperEl.innerHTML = '';
    const columns = document.createElement('div');
    columns.className = 'lineup-columns';
    columns.appendChild(makeLineupColumn('TITULARES', '#2ecc71', startersRows));
    columns.appendChild(makeLineupColumn('RESERVAS', '#888', reserveRows));
    lineupWrapperEl.appendChild(columns);

    lineupActionButtons([
        { label: 'AUTOMÁTICO', alt: true, onClick: () => {
            const auto = pickStartersFromSquad(lineupSquad, lineupSlots);
            lineupAssignments = auto.starters.map(s => s.player);
            renderLineupScreen();
        } },
        { label: 'VOLTAR', alt: true, onClick: () => {
            closeLineupEditor();
            document.getElementById('formation-selection').style.display = 'flex';
        } },
        { label: 'CONFIRMAR', onClick: () => {
            manualLineup1 = lineupAssignments.slice();
            manualLineupTeamId = myTeamId;
            manualLineupFormation = playerFormation;
            closeLineupEditor();
            if (lineupOnDone) lineupOnDone();
        } }
    ]);
}

// ------------------------------------------------------
// INGAME: à esquerda os 11 jogadores em campo, à direita o banco de reservas
// ------------------------------------------------------
function renderLineupIngameList() {
    const remaining = Math.max(0, MAX_SUBSTITUTIONS - teamSubsUsed[1]);
    lineupSubtitleEl.innerText = `SUBSTITUIÇÕES DISPONÍVEIS: ${remaining} / ${MAX_SUBSTITUTIONS}`;

    const onField = allPlayers.filter(p => p.teamId === 1);
    const bench = teamBenches[1] || [];
    const canSub = remaining > 0 && bench.length > 0;

    const fieldRows = onField.map((p, i) => makeLineupRow({
        pos: p.pos, name: `#${p.number} ${p.pname}`,
        sub: `${lineupPosLabel(p.pos)} · FÔLEGO ${Math.round(p.stamina)}%`,
        overall: p.overall,
        buttonLabel: 'SUBSTITUIR',
        onButtonClick: () => { lineupPickingIndex = i; renderLineupScreen(); },
        disabled: !canSub
    }));

    const benchRows = bench.length
        ? bench.map(p => makeLineupRow({ pos: p.pos, name: `#${p.number} ${p.name}`, sub: lineupPosLabel(p.pos), overall: p.overall }))
        : [(() => { const empty = document.createElement('div'); empty.className = 'lineup-empty'; empty.innerText = 'BANCO VAZIO'; return empty; })()];

    lineupWrapperEl.innerHTML = '';
    const columns = document.createElement('div');
    columns.className = 'lineup-columns';
    columns.appendChild(makeLineupColumn('EM CAMPO', '#2ecc71', fieldRows));
    columns.appendChild(makeLineupColumn('BANCO', '#888', benchRows));
    lineupWrapperEl.appendChild(columns);

    lineupActionButtons([
        { label: 'VOLTAR', alt: true, onClick: () => {
            closeLineupEditor();
            if (pauseOverlayEl) pauseOverlayEl.style.display = 'flex';
        } }
    ]);
}

// ------------------------------------------------------
// TELA DE ESCOLHA: candidatos disponíveis pro slot/titular selecionado
// (lista única, ordenada por overall)
// ------------------------------------------------------
function renderLineupPicker() {
    lineupWrapperEl.innerHTML = '';
    const list = document.createElement('div');
    list.className = 'lineup-list lineup-list-single';

    if (lineupMode === 'PREMATCH') {
        lineupSubtitleEl.innerText = `ESCOLHA QUEM ENTRA NO LUGAR DE ${lineupAssignments[lineupPickingIndex].name.toUpperCase()}`;
        const usedElsewhere = lineupAssignments.filter((_, idx) => idx !== lineupPickingIndex);
        const candidates = lineupSquad
            .filter(p => usedElsewhere.indexOf(p) === -1)
            .sort((a, b) => b.overall - a.overall);
        candidates.forEach(p => {
            list.appendChild(makeLineupRow({
                pos: p.pos, name: `#${p.number} ${p.name}`, sub: lineupPosLabel(p.pos), overall: p.overall,
                buttonLabel: 'ESCALAR',
                onButtonClick: () => { lineupAssignments[lineupPickingIndex] = p; lineupPickingIndex = null; renderLineupScreen(); }
            }));
        });
    } else {
        const onField = allPlayers.filter(p => p.teamId === 1);
        const outPlayer = onField[lineupPickingIndex];
        lineupSubtitleEl.innerText = outPlayer ? `ESCOLHA QUEM ENTRA NO LUGAR DE ${outPlayer.pname.toUpperCase()}` : 'BANCO DE RESERVAS';
        const bench = teamBenches[1] || [];
        bench.forEach((p, idx) => {
            list.appendChild(makeLineupRow({
                pos: p.pos, name: `#${p.number} ${p.name}`, sub: lineupPosLabel(p.pos), overall: p.overall,
                buttonLabel: 'ESCALAR',
                onButtonClick: () => { performManualSubstitution(lineupPickingIndex, idx); lineupPickingIndex = null; renderLineupScreen(); }
            }));
        });
        if (bench.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'lineup-empty';
            empty.innerText = 'BANCO VAZIO';
            list.appendChild(empty);
        }
    }
    lineupWrapperEl.appendChild(list);

    lineupActionButtons([
        { label: 'CANCELAR', alt: true, onClick: () => { lineupPickingIndex = null; renderLineupScreen(); } }
    ]);
}

// Executa a substituição de fato: o titular em campo (índice fieldIndex, entre
// os jogadores do time 1) sai e o reserva do banco (índice benchIndex) entra
// no lugar dele, mantendo a posição/função tática do titular que saiu — mesma
// lógica usada na troca automática do intervalo (applyHalftimeSubstitutions).
function performManualSubstitution(fieldIndex, benchIndex) {
    const onField = allPlayers.filter(p => p.teamId === 1);
    const outPlayer = onField[fieldIndex];
    const bench = teamBenches[1];
    if (!outPlayer || !bench || !bench[benchIndex]) return false;
    if (teamSubsUsed[1] >= MAX_SUBSTITUTIONS) return false;

    const incoming = bench[benchIndex];
    bench[benchIndex] = { name: outPlayer.pname, number: outPlayer.number, pos: outPlayer.pos, attrs: outPlayer.attrs, overall: outPlayer.overall };

    outPlayer.pname = incoming.name; outPlayer.number = incoming.number;
    outPlayer.pos = incoming.pos; outPlayer.attrs = incoming.attrs; outPlayer.overall = incoming.overall;
    outPlayer.stamina = 100;
    outPlayer.stats.speed = speedFromAttrs(outPlayer.attrs, outPlayer.overall);

    teamSubsUsed[1]++;
    matchMessage = `SUBSTITUIÇÃO: ${incoming.name.toUpperCase()} ENTRA EM CAMPO!`;
    messageTimer = 130;
    return true;
}

const btnPauseLineupEl = document.getElementById('btn-pause-lineup');
if (btnPauseLineupEl) {
    btnPauseLineupEl.addEventListener('click', () => {
        if (pauseOverlayEl) pauseOverlayEl.style.display = 'none';
        openLineupEditor('INGAME', null);
    });
}
