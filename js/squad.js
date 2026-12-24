// ======================================================
// SISTEMA DE ELENCO E OVERALL POR POSIÇÃO
// ======================================================
// Cada time tem um elenco de 22 jogadores, distribuídos por posição.
// Cada jogador tem 6 atributos gerais (PAS, PAC, CHU, DRI, DEF, FIS) e um
// 7º atributo exclusivo do goleiro (GOL). O "overall" de cada jogador é a
// média ponderada desses atributos, com pesos que mudam de acordo com a
// posição — um zagueiro é avaliado sobretudo pela DEF, um atacante pelo
// CHU/PAC/DRI, e o goleiro majoritariamente pelo GOL.
// ======================================================

// Pesos por posição (soma sempre 1.0)
const POSITION_WEIGHTS = {
    GK:  { PAS: 0.10, PAC: 0.05, CHU: 0.00, DRI: 0.00, DEF: 0.15, FIS: 0.10, GOL: 0.60 },
    ZAG: { PAS: 0.15, PAC: 0.10, CHU: 0.05, DRI: 0.05, DEF: 0.55, FIS: 0.10, GOL: 0.00 },
    LAT: { PAS: 0.20, PAC: 0.25, CHU: 0.05, DRI: 0.15, DEF: 0.25, FIS: 0.10, GOL: 0.00 },
    VOL: { PAS: 0.25, PAC: 0.10, CHU: 0.10, DRI: 0.15, DEF: 0.30, FIS: 0.10, GOL: 0.00 },
    MEI: { PAS: 0.30, PAC: 0.15, CHU: 0.15, DRI: 0.20, DEF: 0.10, FIS: 0.10, GOL: 0.00 },
    ATA: { PAS: 0.10, PAC: 0.25, CHU: 0.30, DRI: 0.20, DEF: 0.05, FIS: 0.10, GOL: 0.00 }
};

// Estrutura do elenco: 3 GK + 4 ZAG + 4 LAT + 3 VOL + 4 MEI + 4 ATA = 22 jogadores
const SQUAD_COMPOSITION = [
    { pos: 'GK',  count: 3 },
    { pos: 'ZAG', count: 4 },
    { pos: 'LAT', count: 4 },
    { pos: 'VOL', count: 3 },
    { pos: 'MEI', count: 4 },
    { pos: 'ATA', count: 4 }
];

// Overall = Σ (atributo × peso da posição)
function calcOverall(attrs, pos) {
    const w = POSITION_WEIGHTS[pos] || POSITION_WEIGHTS.MEI;
    let total = 0;
    Object.keys(w).forEach(key => { total += (attrs[key] || 0) * w[key]; });
    return Math.round(clamp(total, 0, 99));
}

// Gera os 6 (ou 7, se goleiro) atributos de um jogador, mirando um "nível" alvo
// (targetOverall) coerente com a força do time. Atributos que pesam muito pra
// função do jogador ficam mais próximos desse nível; os irrelevantes pra
// posição variam bem mais pra baixo (o jogador simplesmente não é treinado nisso).
function generatePlayerAttrs(seed, pos, targetOverall) {
    const w = POSITION_WEIGHTS[pos];
    const attrs = {};
    ['PAS', 'PAC', 'CHU', 'DRI', 'DEF', 'FIS'].forEach(key => {
        const weight = w[key];
        const bias = weight >= 0.2 ? 5 : (weight >= 0.1 ? -2 : -16);
        attrs[key] = Math.round(clamp(targetOverall + bias + seededRange(seed + key, -9, 9), 25, 99));
    });
    attrs.GOL = (pos === 'GK') ? Math.round(clamp(targetOverall + 10 + seededRange(seed + 'GOL', -8, 8), 40, 99)) : 0;
    return attrs;
}

// Gera (ou recupera do cache) o elenco completo de 22 jogadores de um time.
// Se o time tiver um elenco específico salvo em SQUADS_DATA (squads-data.js),
// usa ele — cada time tem seus próprios 22 jogadores, com posição, atributos
// e overall individuais, sem repetir elenco com nenhum outro time. Só cai na
// geração automática/procedural se o time não estiver em SQUADS_DATA (ex.:
// algum time novo adicionado depois sem elenco definido ainda).
function generateSquadForTeam(teamId) {
    const team = teamsData[teamId];
    if (!team) return [];
    if (team.squad) return team.squad;

    if (typeof SQUADS_DATA !== 'undefined' && SQUADS_DATA[teamId]) {
        // clona pra não deixar o time mexer no dado "mestre" compartilhado
        team.squad = SQUADS_DATA[teamId].map(p => ({ name: p.name, number: p.number, pos: p.pos, attrs: { ...p.attrs }, overall: p.overall }));
        return team.squad;
    }

    const baseOverall = team.overall || 70;
    const names = shuffledNames(); // NAME_POOL tem exatamente 22 nomes — um pra cada jogador do elenco
    const squad = [];
    let nameIdx = 0, shirtNumber = 1;

    SQUAD_COMPOSITION.forEach(group => {
        for (let i = 0; i < group.count; i++) {
            const seed = `${teamId}_${group.pos}_${i}`;
            // meta de overall do jogador: varia em torno da força do time, criando
            // diferença real entre prováveis titulares e reservas do elenco
            const target = clamp(baseOverall + seededRange(seed + '_t', -14, 8), 40, 99);
            const attrs = generatePlayerAttrs(seed, group.pos, target);
            const overall = calcOverall(attrs, group.pos);
            squad.push({ name: names[nameIdx % names.length], number: shirtNumber, pos: group.pos, attrs, overall });
            nameIdx++; shirtNumber++;
        }
    });

    team.squad = squad;
    return squad;
}

// Caso uma formação precise de mais jogadores numa posição do que o elenco tem
// disponível (ex.: 4-5-1 pede 5 MEI, mas o elenco só tem 4), busca o mais parecido
// funcionalmente antes de recorrer a qualquer jogador sobrando.
const POS_FALLBACK_ORDER = {
    GK:  [],
    ZAG: ['LAT', 'VOL'],
    LAT: ['ZAG', 'VOL', 'MEI'],
    VOL: ['MEI', 'ZAG', 'LAT'],
    MEI: ['VOL', 'LAT', 'ATA'],
    ATA: ['MEI', 'LAT']
};

// Monta a escalação titular: pra cada posição exigida pela formação tática,
// escolhe o jogador de melhor overall disponível do elenco naquela posição.
// O resto do elenco vira banco de reservas (ordenado por overall).
function pickStartersFromSquad(squad, formation) {
    const byPos = { GK: [], ZAG: [], LAT: [], VOL: [], MEI: [], ATA: [] };
    squad.forEach(p => byPos[p.pos].push(p));
    Object.keys(byPos).forEach(k => byPos[k].sort((a, b) => b.overall - a.overall));

    const used = new Set();
    const starters = formation.map(slot => {
        const pool = byPos[slot.pos] || [];
        let chosen = pool.find(p => !used.has(p));
        if (!chosen) {
            const fallbackPositions = POS_FALLBACK_ORDER[slot.pos] || [];
            for (const fp of fallbackPositions) {
                chosen = (byPos[fp] || []).find(p => !used.has(p));
                if (chosen) break;
            }
        }
        if (!chosen) chosen = squad.find(p => !used.has(p)); // último recurso: nunca deveria faltar jogador
        used.add(chosen);
        return { slot, player: chosen };
    });
    const bench = squad.filter(p => !used.has(p)).sort((a, b) => b.overall - a.overall);
    return { starters, bench };
}

// Monta a escalação titular a partir de uma escolha MANUAL do jogador (tela de
// Escalação): `assignments` é um array com um jogador do elenco por slot da
// formação, na mesma ordem/índice de `formation`. O resto do elenco (quem não
// foi escalado) vira banco de reservas, igual ao fluxo automático.
function pickStartersFromManual(squad, formation, assignments) {
    const starters = formation.map((slot, i) => ({ slot, player: assignments[i] }));
    const used = new Set(assignments);
    const bench = squad.filter(p => !used.has(p)).sort((a, b) => b.overall - a.overall);
    return { starters, bench };
}
