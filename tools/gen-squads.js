// ======================================================
// GERADOR DE squads-data.js
// (script de apoio — roda uma vez no Node, não faz parte do jogo)
// ======================================================
// Reaproveita a lógica de atributos/overall já existente em squad.js (mesmos
// pesos por posição, mesmo cálculo de overall), só troca a forma de escolher
// o NOME de cada jogador: em vez de reembaralhar sempre o mesmo pool de 22
// nomes pra todos os times, cada time sorteia (de forma determinística, via
// seed do próprio id do time) 22 nomes distintos de um pool temático bem
// maior — um pool "BR" pro Brasil e clubes brasileiros, um pool "ARG" pra
// Argentina e clubes argentinos, e um pool "INTL" pras demais seleções da
// Copa. Isso garante que cada time tenha um elenco específico, sem repetir o
// mesmo grupo de 22 nomes que hoje se repete (só embaralhado) em todo mundo.
const vm = require('vm');
const fs = require('fs');

// --- pools de nomes fictícios (não correspondem a jogadores reais) ---
const BR_POOL = [
    "Maurilio","Marcio C","Claudinh","Ronaldao","Saulo","Mancuso","Everton","Gilmar","Paulinho","Rogerio","Adilson",
    "Robertao","Cassiano","Wagner","Julinho","Marcelo","Alexandre","Fabinho","Denilson","Vanderlei","Sergio","Rivaldo",
    "Cae","Vini J","Guiga","Raizinho","Dudu","Bino","Igao","Diego S","Rodriguinho","Thiaguinho","Felipao",
    "Lucao","Matheuzinho","Gabigol J","Danielzin","Vitinho","Renatinho","Andersinho","Weslinho","Elias P","Jonasinho",
    "Kauê","Nathanzin","Otavinho","Pablito","Tales F","Ulisses M","Valterzao","Zequinha","Xandão","Yago P",
    "Betinho","Carlao","Deco Jr","Edmilson","Fabricio","Geraldinho","Hilton J","Ismael R","Josuel","Kleber M",
    "Leandrão","Moises F","Natan Reis","Osnir","Pedrinho V","Quintino","Radaelli","Sandrão","Tarcisio","Umbertinho",
    "Valdomiro","Waldemar","Xavier P","Yuri Lima","Zilmar","Anderson G","Bruninho","Cicero F","Douglinho","Edilson C",
    "Fabao","Gustavinho","Heitor S","Isaias N","Jefinho","Kaiky M","Laercio","Milton R","Neco","Osvaldinho",
    "Paulao","Quirino","Ramon C","Silvinho","Tiaguinho","Ubirajara","Valdirene","Wanderley","Ximenes","Yves M",
    "Zeh Gordo","Alan Preto","Breno R","Caetano F","Domingos R","Erasmo T","Firmino J","Gilsinho","Heleno M","Ivo Vieira",
    "Joel Cruz","Kelvinho","Lucio Baiano","Moreira J","Nilsinho","Osmar Jr","Pio Duarte"
];

const ARG_POOL = [
    "Facundo A","Gonzalo P","Emiliano R","Franco M","Nahuel S","Bautista V","Ignacio F","Lautaro D","Tomas B","Agustin R",
    "Ezequiel T","Federico N","Rodrigo A","Matias Q","Cristian L","Alejandro U","Pablo E","Sebastian H","Marcelo G","Ramiro C",
    "Diego Q","Julian S","Santiago V","Maximiliano R","Leandro B","Guillermo F","Hernan D","Nicolas W","Damian T","Gaston L",
    "Braian O","Ciro M","Dario K","Elias F","Fabricio R","Gaspar N","Horacio D","Imanol B","Joaquin R","Kevin A",
    "Leonel V","Mauricio S","Nazareno F","Octavio L","Pedro C","Quimey N","Roque F","Sergio N","Tobias P","Ulises M",
    "Valentino F","Wenceslao T","Ximo Diaz","Yamil R","Zenon Q","Andres R","Bruno Q","Cesar Vega","Dante F","Emanuel N",
    "Franco Q","German T","Hugo Solis","Ivan Nuñez","Javier Q","Kaleb S","Lisandro F","Marco T","Nahuel Q","Osvaldo Z",
    "Patricio R","Quique F","Ruben Q","Sixto Q","Tadeo N","Uriel F","Vicente L","Walter N","Yago R","Zacarias Q",
    "Alexis Q","Benjamin S","Cayetano R","Donato Q","Esteban N","Fermin R","Gino T","Homero S","Isidro R","Jeronimo Q"
];

const INTL_POOL = [
    "Muller","Kowalski","Andersen","Dubois","Rossi","VanDyk","Novak","Petrov","Larsen","Fischer",
    "Silvera","Berger","Kowalczyk","Hansen","Moreau","Bianchi","Jensen","Kuznetsov","Weber","Schneider",
    "Meier","Rasmussen","Nowak","Ivanov","Dumont","Bergstrom","Costa J","Ferreira","Almeida R","Duarte",
    "Petit","Renner","Halvorsen","Sorensen","Lindqvist","Karlsson","Eriksen","Nilsson","Johansson","Svensson",
    "Kim Jr","Park H","Tanaka","Sato K","Ito Y","Watanabe","Suzuki M","Nakamura","Kobayashi","Yamamoto",
    "El-Sayed","Hassan M","Ali R","Farouk","Mansour","Bakr","Traore","Diallo","Toure Y","Camara J",
    "Osei","Boateng","Mensah K","Owusu","Adjei","Keita M","Sissoko","Konate","Coulibaly","Dembele J",
    "MacLeod","O'Brien","Murphy J","Kelly R","Reyes P","Torres J","Navarro D","Ramirez K","Ortega F","Herrera V",
    "Vidal N","Munoz A","Castillo R","Aguirre","Salazar","Zambrano","Delgado M","Espinoza","Guzman R","Paredes",
    "Kucera","Prochazka","Horvat","Balog","Kovac","Petrovic","Radic","Mihajlovic","Yildiz","Demir K",
    "Ozturk","Sahin K","Aydin M","Celik B","Kaya S","Al-Otaibi","Al-Harbi","Al-Ghamdi","Al-Zahrani","Rahman",
    "Chowdhury","Iqbal","Haidari","Karimi R","Rezaei","Hosseini","Moradi K","Nguyen V","Tran D","Pham H"
];

function hashSeed(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) >>> 0; }
    return h;
}
// PRNG determinístico (mulberry32) — mesmo id de time sempre gera o mesmo elenco
function mulberry32(seed) {
    return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function seededShuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// --- carrega teams.js + squad.js num sandbox pra reaproveitar a lógica de atributos ---
const ctx = {};
vm.createContext(ctx);
let src = 'function clamp(v,mn,mx){return Math.max(mn,Math.min(mx,v));}\n';
src += fs.readFileSync('../js/data/teams.js', 'utf8') + '\n';
src += fs.readFileSync('../js/squad.js', 'utf8') + '\n';
src += 'globalThis.__teamsData = teamsData; globalThis.__generateSquadForTeam = generateSquadForTeam;';
src += 'globalThis.__BR_TEAM_IDS = BR_TEAM_IDS; globalThis.__BR_SERIE_B_IDS = BR_SERIE_B_IDS;';
src += 'globalThis.__BR_SERIE_C_IDS = BR_SERIE_C_IDS; globalThis.__BR_SERIE_D_IDS = BR_SERIE_D_IDS;';
src += 'globalThis.__ARG_TEAM_IDS = ARG_TEAM_IDS;';
vm.runInContext(src, ctx);

const teamsData = ctx.__teamsData;
const brIds = new Set([...ctx.__BR_TEAM_IDS, ...ctx.__BR_SERIE_B_IDS, ...ctx.__BR_SERIE_C_IDS, ...ctx.__BR_SERIE_D_IDS, 'brazil']);
const argIds = new Set([...ctx.__ARG_TEAM_IDS, 'argentina']);

function poolFor(teamId) {
    if (brIds.has(teamId)) return BR_POOL;
    if (argIds.has(teamId)) return ARG_POOL;
    return INTL_POOL;
}

const SQUADS_DATA = {};
Object.keys(teamsData).forEach(teamId => {
    const squad = ctx.__generateSquadForTeam(teamId); // usa a lógica original pra number/pos/attrs/overall
    const pool = poolFor(teamId);
    const rng = mulberry32(hashSeed('names_' + teamId));
    const names = seededShuffle(pool, rng).slice(0, squad.length);
    SQUADS_DATA[teamId] = squad.map((p, i) => ({
        name: names[i], number: p.number, pos: p.pos, attrs: p.attrs, overall: p.overall
    }));
});

const lines = [];
lines.push('// ======================================================');
lines.push('// ELENCOS ESPECÍFICOS POR TIME (22 JOGADORES CADA)');
lines.push('// ======================================================');
lines.push('// Gerado por gen-squads.js. Cada time (seleção ou clube) tem seu próprio');
lines.push('// elenco de 22 jogadores fictícios, cada um com posição, número, atributos');
lines.push('// e overall específicos — nada é reaproveitado/embaralhado de outro time.');
lines.push('// squad.js usa este arquivo como fonte principal do elenco; se algum time');
lines.push('// novo não estiver aqui, ele cai de volta na geração automática antiga.');
lines.push('const SQUADS_DATA = ' + JSON.stringify(SQUADS_DATA, null, 4).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1:') + ';');
lines.push('');

fs.writeFileSync('../js/data/squads-data.js', lines.join('\n'));
console.log('squads-data.js gerado com', Object.keys(SQUADS_DATA).length, 'times.');
