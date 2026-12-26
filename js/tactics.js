// ======================================================
// TÁTICAS — uma tática só, no pré-jogo e na Área Técnica
// ======================================================
// A MESMA aba Táticas aparece no pré-jogo (monta a tática inicial) e dentro
// da Área Técnica durante a partida (muda e só vale ao fechar, como as
// substituições/esquema). Nela, tudo junto: estilo de jogo, mentalidade e
// ajustes finos. Escolher um estilo preenche os ajustes; mexer num ajuste
// marca Personalizado. A mentalidade desloca o comportamento inteiro para
// mais defensivo ou mais ofensivo sobre essa base, e também muda rápido
// pelas teclas Q (mais defensivo) e W (mais ofensivo) durante a partida.
//
// A CPU adversária tem estilo/mentalidade próprios e muda a mentalidade
// conforme placar e relógio. No CPU vs CPU, os dois times têm tática
// própria (o time 1 parte da tática montada no pré-jogo e a CPU comanda;
// o time 2 sorteia a dele). A dificuldade inteligente continua valendo
// para a CPU adversária — tática não substitui dificuldade.

const TACTIC_STYLES = {
    POSSE:    { label: 'POSSE DE BOLA',   line: 55, width: 55, press: 45, tempo: 30, box: 3 },
    CONTRA:   { label: 'CONTRA-ATAQUE',   line: 30, width: 45, press: 35, tempo: 85, box: 3 },
    PRESSAO:  { label: 'PRESSÃO ALTA',    line: 75, width: 60, press: 95, tempo: 65, box: 4 },
    PONTAS:   { label: 'JOGO PELAS PONTAS', line: 55, width: 95, press: 50, tempo: 60, box: 5 },
    RETRANCA: { label: 'RETRANCA',        line: 15, width: 30, press: 20, tempo: 70, box: 2 }
};
const TACTIC_STYLE_KEYS = Object.keys(TACTIC_STYLES);
const MENTALITY_LABELS = ['RETRANCA', 'DEFENSIVO', 'EQUILIBRADO', 'OFENSIVO', 'TUDO OU NADA'];
const TACTIC_ADJUSTMENTS = [
    { key: 'line',  label: 'LINHA DE DEFESA', low: 'BAIXA', high: 'ALTA', min: 0, max: 100, step: 5 },
    { key: 'width', label: 'LARGURA DO TIME', low: 'FECHADO', high: 'ABERTO', min: 0, max: 100, step: 5 },
    { key: 'press', label: 'PRESSÃO NA BOLA', low: 'ESPERA', high: 'SUFOCO', min: 0, max: 100, step: 5 },
    { key: 'tempo', label: 'RITMO DE PASSE', low: 'CURTO/SEGURO', high: 'DIRETO/RÁPIDO', min: 0, max: 100, step: 5 },
    { key: 'box',   label: 'JOGADORES NA ÁREA', low: 'POUCOS', high: 'MUITOS', min: 1, max: 6, step: 1 }
];

function clampTacticValue(v, min, max, fallback) {
    const n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
}
function normalizeTactics(raw) {
    const base = TACTIC_STYLES.POSSE;
    const t = raw && typeof raw === 'object' ? raw : {};
    const style = (TACTIC_STYLES[t.style] || t.style === 'PERSONALIZADO') ? t.style : 'POSSE';
    const preset = TACTIC_STYLES[style] || base;
    return {
        style,
        mentality: Math.round(clampTacticValue(t.mentality, 0, 4, 2)),
        line: clampTacticValue(t.line, 0, 100, preset.line),
        width: clampTacticValue(t.width, 0, 100, preset.width),
        press: clampTacticValue(t.press, 0, 100, preset.press),
        tempo: clampTacticValue(t.tempo, 0, 100, preset.tempo),
        box: Math.round(clampTacticValue(t.box, 1, 6, preset.box))
    };
}
function cloneTactics(t) { return normalizeTactics(JSON.parse(JSON.stringify(t || {}))); }
function tacticsEqual(a, b) {
    const x = normalizeTactics(a), y = normalizeTactics(b);
    return x.style === y.style && x.mentality === y.mentality &&
        x.line === y.line && x.width === y.width && x.press === y.press &&
        x.tempo === y.tempo && x.box === y.box;
}
function applyStyleToTactics(tactics, styleKey) {
    const preset = TACTIC_STYLES[styleKey];
    if (!preset) return tactics;
    tactics.style = styleKey;
    tactics.line = preset.line; tactics.width = preset.width;
    tactics.press = preset.press; tactics.tempo = preset.tempo; tactics.box = preset.box;
    return tactics;
}
function setTacticAdjustment(tactics, key, value) {
    const def = TACTIC_ADJUSTMENTS.find(a => a.key === key);
    if (!def) return tactics;
    tactics[key] = key === 'box'
        ? Math.round(clampTacticValue(value, def.min, def.max, tactics[key]))
        : clampTacticValue(value, def.min, def.max, tactics[key]);
    const preset = TACTIC_STYLES[tactics.style];
    if (preset && (tactics.line !== preset.line || tactics.width !== preset.width ||
        tactics.press !== preset.press || tactics.tempo !== preset.tempo || tactics.box !== preset.box)) {
        tactics.style = 'PERSONALIZADO';
    }
    return tactics;
}
function tacticStyleLabel(tactics) {
    return tactics.style === 'PERSONALIZADO' ? 'PERSONALIZADO' : TACTIC_STYLES[tactics.style].label;
}
function tacticSummary(tactics) {
    const t = normalizeTactics(tactics);
    return `${tacticStyleLabel(t)} · ${MENTALITY_LABELS[t.mentality]}`;
}

// Tática do usuário (persistida) e tática viva de cada time na partida.
let userTactics = normalizeTactics(
    (typeof GAME_SETTINGS !== 'undefined' && GAME_SETTINGS.tactics) || null);
let teamTactics = {
    1: cloneTactics(userTactics),
    2: applyStyleToTactics(normalizeTactics(null), 'CONTRA')
};
let cpuBaseMentality = { 1: userTactics.mentality, 2: 2 };
let tacticsFrame = 0;
let lastPossessionTeamForTactics = 0;
let counterAttackUntilFrame = { 1: -1, 2: -1 };

function persistUserTactics() {
    if (typeof GAME_SETTINGS !== 'undefined') {
        GAME_SETTINGS.tactics = cloneTactics(userTactics);
        if (typeof saveGameSettings === 'function') saveGameSettings();
    }
}
function applyUserTactics(tactics, persist) {
    userTactics = cloneTactics(tactics);
    teamTactics[1] = cloneTactics(userTactics);
    cpuBaseMentality[1] = userTactics.mentality;
    if (persist) persistUserTactics();
    return userTactics;
}
function randomCpuTactics(excludeStyle) {
    const choices = TACTIC_STYLE_KEYS.filter(k => k !== excludeStyle);
    const style = choices[Math.floor(Math.random() * choices.length)] || 'POSSE';
    const t = applyStyleToTactics(normalizeTactics(null), style);
    t.mentality = 2;
    return t;
}
// Começo de partida: time 1 com a tática do usuário/pré-jogo, time 2 com
// tática própria sorteada. No CPU vs CPU os dois são comandados pela CPU
// (mentalidade adaptativa nos dois), cada um com a sua.
function resetMatchTactics() {
    teamTactics[1] = cloneTactics(userTactics);
    teamTactics[2] = randomCpuTactics(teamTactics[1].style);
    cpuBaseMentality = { 1: teamTactics[1].mentality, 2: teamTactics[2].mentality };
    lastPossessionTeamForTactics = 0;
    counterAttackUntilFrame = { 1: -1, 2: -1 };
}

// Parâmetros efetivos: ajustes + deslocamento da mentalidade, já em
// escalas prontas para a IA (0..100 e -1..1).
function effectiveTactics(teamId) {
    const t = normalizeTactics(teamTactics[teamId] || userTactics);
    const m = t.mentality - 2; // -2 retranca ... +2 tudo ou nada
    const line = clampTacticValue(t.line + m * 9, 0, 100, 50);
    const width = clampTacticValue(t.width + m * 4, 0, 100, 50);
    const press = clampTacticValue(t.press + m * 10, 0, 100, 50);
    const tempo = clampTacticValue(t.tempo + m * 8, 0, 100, 50);
    const box = Math.round(clampTacticValue(t.box + m, 1, 6, 3));
    return {
        style: t.style, mentality: t.mentality, m,
        line, width, press, tempo, box,
        lineN: (line - 50) / 50, widthN: (width - 50) / 50,
        pressN: (press - 50) / 50, tempoN: (tempo - 50) / 50,
        counterActive: tacticsFrame <= (counterAttackUntilFrame[teamId] || -1)
    };
}
function tacticsForPlayer(player) {
    return effectiveTactics(player ? player.teamId : 1);
}

// Mentalidade rápida Q/W: só para o time do usuário jogando/treinando,
// sem painel aberto. Vale na hora e fica salva como última tática.
function changeUserMentality(delta) {
    if (typeof gameMode !== 'undefined' && gameMode !== 'PVC' && gameMode !== 'COACH') return false;
    if (typeof matchState !== 'undefined' && matchState !== 'PLAYING') return false;
    if (typeof technicalAreaOpen !== 'undefined' && technicalAreaOpen) return false;
    const next = Math.max(0, Math.min(4, teamTactics[1].mentality + delta));
    if (next === teamTactics[1].mentality) return false;
    teamTactics[1].mentality = next;
    userTactics = cloneTactics(teamTactics[1]);
    cpuBaseMentality[1] = next;
    persistUserTactics();
    if (typeof matchMessage !== 'undefined') {
        matchMessage = `MENTALIDADE: ${MENTALITY_LABELS[next]}`;
        messageTimer = Math.max(messageTimer || 0, 90);
    }
    return true;
}
function handleTacticsKey(e) {
    if (!e || e.repeat) return false;
    if (e.code === 'KeyQ') { if (changeUserMentality(-1)) { e.preventDefault(); return true; } }
    if (e.code === 'KeyW') { if (changeUserMentality(1)) { e.preventDefault(); return true; } }
    return false;
}

// Fração da partida já jogada (0..1), contando prorrogação como reta final.
function matchProgressFraction() {
    const half = typeof currentHalf === 'number' ? currentHalf : 1;
    const timer = typeof matchTimer === 'number' ? matchTimer : 0;
    const halfLen = (typeof HALF_DURATION === 'number' && HALF_DURATION > 0) ? HALF_DURATION : 120;
    const extraLen = (typeof matchExtraDuration === 'number' && matchExtraDuration > 0) ? matchExtraDuration : 60;
    if (half <= 1) return clampTacticValue((1 - timer / halfLen) * 0.5, 0, 1, 0);
    if (half === 2) return clampTacticValue(0.5 + (1 - timer / halfLen) * 0.5, 0, 1, 0.5);
    if (half === 3) return clampTacticValue(0.92 + (1 - timer / extraLen) * 0.04, 0, 1, 0.92);
    return clampTacticValue(0.96 + (1 - timer / extraLen) * 0.04, 0, 1, 0.96);
}
// Mentalidade que a CPU deveria ter agora, dado placar e relógio.
function cpuMentalityForScore(scoreDiff, progress, baseMentality) {
    const base = Math.round(clampTacticValue(baseMentality, 0, 4, 2));
    if (scoreDiff < 0) {
        if (progress >= 0.82) return 4;        // perdendo no fim: tudo ou nada
        if (progress >= 0.62) return Math.max(base, 3);
        return Math.max(base, 2);
    }
    if (scoreDiff > 0) {
        if (progress >= 0.82) return scoreDiff >= 2 ? 0 : 1; // ganhando no fim: fecha
        if (progress >= 0.62) return Math.min(base, 1);
        return base;
    }
    if (progress >= 0.9) return Math.max(base, 3); // empate no fim: busca o gol
    return base;
}
function isCpuControlledTeam(teamId) {
    if (typeof gameMode === 'undefined') return teamId === 2;
    if (gameMode === 'CVC') return true;
    return teamId === 2; // PVC/COACH: adversário é CPU; time 1 é do usuário
}
// Chamado a cada quadro do step(): detecta troca de posse (contra-ataque)
// e ajusta a mentalidade dos times da CPU conforme placar/relógio.
function updateMatchTactics() {
    tacticsFrame++;
    const ownerTeam = (typeof ball !== 'undefined' && ball.owner) ? ball.owner.teamId : 0;
    if (ownerTeam && lastPossessionTeamForTactics && ownerTeam !== lastPossessionTeamForTactics) {
        // Roubou a bola: janela de contra-ataque para quem recuperou.
        counterAttackUntilFrame[ownerTeam] = tacticsFrame + 260;
    }
    if (ownerTeam) lastPossessionTeamForTactics = ownerTeam;
    if (tacticsFrame % 45 !== 0) return;
    if (typeof matchState !== 'undefined' && matchState !== 'PLAYING') return;
    const progress = matchProgressFraction();
    [1, 2].forEach(teamId => {
        if (!isCpuControlledTeam(teamId)) return;
        const my = teamId === 1 ? scoreMyTeam : scoreOppTeam;
        const opp = teamId === 1 ? scoreOppTeam : scoreMyTeam;
        const next = cpuMentalityForScore(my - opp, progress, cpuBaseMentality[teamId]);
        if (next !== teamTactics[teamId].mentality) {
            teamTactics[teamId].mentality = next;
            if (teamId === 2 && typeof gameMode !== 'undefined' && gameMode !== 'CVC' &&
                typeof matchMessage !== 'undefined') {
                matchMessage = `ADVERSÁRIO: ${MENTALITY_LABELS[next]}!`;
                messageTimer = Math.max(messageTimer || 0, 100);
            }
        }
    });
}

// ------------------------------------------------------
// EDITOR DA ABA TÁTICAS (mesmo componente nos dois lugares)
// ------------------------------------------------------
// Renderiza estilo + mentalidade + ajustes dentro de `container`, mexendo
// no objeto `tactics` (rascunho do pré-jogo ou pendente da Área Técnica) e
// chamando onChange a cada mudança para o dono redesenhar o que precisar.
function renderTacticsEditor(container, tactics, onChange) {
    if (!container || typeof document === 'undefined' || !document.createElement) return;
    const notify = () => { if (typeof onChange === 'function') onChange(tactics); };
    container.innerHTML = '';
    container.classList.add('tactics-editor');

    const styleTitle = document.createElement('div');
    styleTitle.className = 'tactics-title';
    styleTitle.innerText = 'ESTILO DE JOGO';
    container.appendChild(styleTitle);
    const styleRow = document.createElement('div');
    styleRow.className = 'tactics-btn-row';
    TACTIC_STYLE_KEYS.forEach(key => {
        const btn = document.createElement('button');
        btn.className = 'tactics-btn' + (tactics.style === key ? ' active' : '');
        btn.innerText = TACTIC_STYLES[key].label;
        btn.addEventListener('click', () => {
            applyStyleToTactics(tactics, key);
            renderTacticsEditor(container, tactics, onChange);
            notify();
        });
        styleRow.appendChild(btn);
    });
    if (tactics.style === 'PERSONALIZADO') {
        const tag = document.createElement('span');
        tag.className = 'tactics-custom-tag';
        tag.innerText = 'PERSONALIZADO';
        styleRow.appendChild(tag);
    }
    container.appendChild(styleRow);

    const mentalityTitle = document.createElement('div');
    mentalityTitle.className = 'tactics-title';
    mentalityTitle.innerText = 'MENTALIDADE';
    container.appendChild(mentalityTitle);
    const mentalityRow = document.createElement('div');
    mentalityRow.className = 'tactics-btn-row tactics-mentality-row';
    MENTALITY_LABELS.forEach((label, i) => {
        const btn = document.createElement('button');
        btn.className = 'tactics-btn' + (tactics.mentality === i ? ' active' : '');
        btn.innerText = label;
        btn.addEventListener('click', () => {
            tactics.mentality = i;
            renderTacticsEditor(container, tactics, onChange);
            notify();
        });
        mentalityRow.appendChild(btn);
    });
    container.appendChild(mentalityRow);

    TACTIC_ADJUSTMENTS.forEach(def => {
        const row = document.createElement('div');
        row.className = 'tactics-slider-row';
        const label = document.createElement('label');
        label.className = 'tactics-slider-label';
        const valueText = def.key === 'box' ? `${tactics.box} jogadores` : `${tactics[def.key]}`;
        label.innerText = `${def.label}: ${valueText}`;
        row.appendChild(label);
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'tactics-slider';
        slider.min = def.min; slider.max = def.max; slider.step = def.step;
        slider.value = tactics[def.key];
        slider.setAttribute('aria-label', def.label);
        slider.addEventListener('input', () => {
            setTacticAdjustment(tactics, def.key, slider.value);
            label.innerText = `${def.label}: ${def.key === 'box' ? tactics.box + ' jogadores' : tactics[def.key]}`;
            // Atualiza só a marca de estilo, sem reconstruir o slider no meio do arrasto.
            const customTag = container.querySelector('.tactics-custom-tag');
            if (tactics.style === 'PERSONALIZADO' && !customTag) {
                styleRow.querySelectorAll('.tactics-btn').forEach(b => b.classList.remove('active'));
                const tag = document.createElement('span');
                tag.className = 'tactics-custom-tag';
                tag.innerText = 'PERSONALIZADO';
                styleRow.appendChild(tag);
            }
            notify();
        });
        slider.addEventListener('change', () => {
            renderTacticsEditor(container, tactics, onChange);
            notify();
        });
        row.appendChild(slider);
        const ends = document.createElement('div');
        ends.className = 'tactics-slider-ends';
        ends.innerHTML = `<span>${def.low}</span><span>${def.high}</span>`;
        row.appendChild(ends);
        container.appendChild(row);
    });

    const hint = document.createElement('div');
    hint.className = 'tactics-hint';
    hint.innerText = 'Q / W mudam a mentalidade durante o jogo, sem abrir painel.';
    container.appendChild(hint);
}
