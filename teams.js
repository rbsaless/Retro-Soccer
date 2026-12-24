// ======================================================
// DADOS DOS TIMES, SELEÇÕES, FORMAÇÕES E GRUPOS DA COPA
// ======================================================
// ======================================================
// DADOS DOS TIMES
// ======================================================
// Seleções da Copa do Mundo 2026 (32 equipes)
const teamsData = { 
    // Grupo A
    mexico:      { name: "MEXICO",         shirt: "#006847", shorts: "#FFFFFF", sock: "#006847", trim: "#CE1126" },
    southafrica: { name: "AFRICA DO SUL",  shirt: "#007749", shorts: "#000000", sock: "#FFB612", trim: "#000000" },
    southkorea:  { name: "COREIA DO SUL",  shirt: "#C60C30", shorts: "#002A5C", sock: "#C60C30", trim: "#002A5C" },
    czechia:     { name: "TCHEQUIA",       shirt: "#D7141A", shorts: "#FFFFFF", sock: "#011E41", trim: "#011E41" },
    // Grupo B
    canada:      { name: "CANADA",         shirt: "#FF0000", shorts: "#FFFFFF", sock: "#FF0000", trim: "#FFFFFF" },
    bosnia:      { name: "BOSNIA",         shirt: "#002664", shorts: "#FECB00", sock: "#002664", trim: "#FECB00" },
    qatar:       { name: "CATAR",          shirt: "#8A1538", shorts: "#FFFFFF", sock: "#8A1538", trim: "#FFFFFF" },
    switzerland: { name: "SUICA",          shirt: "#FF0000", shorts: "#FFFFFF", sock: "#FF0000", trim: "#FFFFFF" },
    // Grupo C
    brazil:      { name: "BRASIL",    shirt: "#fce701", shorts: "#0055FF", sock: "#FFFFFF", trim: "#29cf00" },
    morocco:     { name: "MARROCOS",       shirt: "#C1272D", shorts: "#006233", sock: "#C1272D", trim: "#006233" },
    haiti:       { name: "HAITI",          shirt: "#00209F", shorts: "#FFFFFF", sock: "#00209F", trim: "#D21034" },
    scotland:    { name: "ESCOCIA",        shirt: "#0065BD", shorts: "#FFFFFF", sock: "#0065BD", trim: "#FFFFFF" },
    // Grupo D
    usa:         { name: "EUA",       shirt: "#FFFFFF", shorts: "#071f81", sock: "#B0142B", trim: "#0B1E6B" },
    paraguay:    { name: "PARAGUAI",       shirt: "#D52B1E", shorts: "#0038A8", sock: "#D52B1E", trim: "#0038A8" },
    australia:   { name: "AUSTRALIA",      shirt: "#FFCD00", shorts: "#00843D", sock: "#FFCD00", trim: "#00843D" },
    turkey:      { name: "TURQUIA",        shirt: "#E30A17", shorts: "#FFFFFF", sock: "#E30A17", trim: "#FFFFFF" },
    // Grupo E
    germany:     { name: "ALEMANHA",  shirt: "#FFFFFF", shorts: "#0B0B0B", sock: "#FFFFFF", trim: "#DD0000" },
    curacao:     { name: "CURACAO",        shirt: "#002B7F", shorts: "#FFFFFF", sock: "#002B7F", trim: "#FFFFFF" },
    ivorycoast:  { name: "COSTA DO MARFIM",shirt: "#F77F00", shorts: "#FFFFFF", sock: "#F77F00", trim: "#009E60" },
    ecuador:     { name: "EQUADOR",        shirt: "#FFCE00", shorts: "#034EA2", sock: "#FFCE00", trim: "#034EA2" },
    // Grupo F
    netherlands: { name: "HOLANDA",        shirt: "#FF6600", shorts: "#FFFFFF", sock: "#FF6600", trim: "#003399" },
    japan:       { name: "JAPAO",          shirt: "#003399", shorts: "#FFFFFF", sock: "#003399", trim: "#BC002D" },
    sweden:      { name: "SUECIA",         shirt: "#FECC02", shorts: "#005293", sock: "#FECC02", trim: "#005293" },
    tunisia:     { name: "TUNISIA",        shirt: "#E70013", shorts: "#FFFFFF", sock: "#E70013", trim: "#FFFFFF" },
    // Grupo G
    belgium:     { name: "BELGICA",        shirt: "#ED2939", shorts: "#000000", sock: "#ED2939", trim: "#FFD90C" },
    egypt:       { name: "EGITO",          shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#FFFFFF" },
    iran:        { name: "IRA",            shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#239F40" },
    newzealand:  { name: "NOVA ZELANDIA",  shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#000000" },
    // Grupo H
    spain:       { name: "ESPANHA",        shirt: "#C60B1E", shorts: "#1B3F8B", sock: "#C60B1E", trim: "#1B3F8B" },
    capeverde:   { name: "CABO VERDE",     shirt: "#003893", shorts: "#FFFFFF", sock: "#003893", trim: "#CF2027" },
    saudiarabia: { name: "ARABIA SAUDITA", shirt: "#006C35", shorts: "#FFFFFF", sock: "#006C35", trim: "#FFFFFF" },
    uruguay:     { name: "URUGUAI",        shirt: "#6CACE4", shorts: "#000000", sock: "#6CACE4", trim: "#000000" },
    // Grupo I
    france:      { name: "FRANCA",    shirt: "#0B1E6B", shorts: "#FFFFFF", sock: "#0B1E6B", trim: "#ffffff" },
    senegal:     { name: "SENEGAL",        shirt: "#00853F", shorts: "#FFFFFF", sock: "#00853F", trim: "#FDEF42" },
    iraq:        { name: "IRAQUE",         shirt: "#CE1126", shorts: "#FFFFFF", sock: "#CE1126", trim: "#000000" },
    norway:      { name: "NORUEGA",        shirt: "#BA0C2F", shorts: "#FFFFFF", sock: "#BA0C2F", trim: "#00205B" },
    // Grupo J
    argentina:   { name: "ARGENTINA", shirt: "#8FD3F4", shorts: "#0B0B0B", sock: "#8FD3F4", trim: "#ffffff" },
    algeria:     { name: "ARGELIA",        shirt: "#FFFFFF", shorts: "#006233", sock: "#FFFFFF", trim: "#D21034" },
    austria:     { name: "AUSTRIA",        shirt: "#ED2939", shorts: "#FFFFFF", sock: "#ED2939", trim: "#FFFFFF" },
    jordan:      { name: "JORDANIA",       shirt: "#CE1126", shorts: "#000000", sock: "#CE1126", trim: "#007A3D" },
    // Grupo K
    portugal:    { name: "PORTUGAL",       shirt: "#FF0000", shorts: "#006600", sock: "#FF0000", trim: "#006600" },
    drcongo:     { name: "RD CONGO",       shirt: "#0072CE", shorts: "#CE1021", sock: "#0072CE", trim: "#FBDE4A" },
    uzbekistan:  { name: "UZBEQUISTAO",    shirt: "#1EB53A", shorts: "#FFFFFF", sock: "#1EB53A", trim: "#0099B5" },
    colombia:    { name: "COLOMBIA",       shirt: "#FCD116", shorts: "#003893", sock: "#CE1126", trim: "#003893" },
    // Grupo L
    england:     { name: "INGLATERRA",     shirt: "#FFFFFF", shorts: "#00247D", sock: "#FFFFFF", trim: "#CE1124" },
    croatia:     { name: "CROACIA",        shirt: "#FFFFFF", shorts: "#1C2A5B", sock: "#FFFFFF", trim: "#FF0000" },
    ghana:       { name: "GANA",           shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#CE1126" },
    panama:      { name: "PANAMA",         shirt: "#D21034", shorts: "#002868", sock: "#D21034", trim: "#002868" }
};

// Times do Campeonato Brasileiro (mesclados no mesmo dicionário de times)
const BR_TEAMS = {
    palmeiras:    { name: "PALMEIRAS",      shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    saopaulo:     { name: "SAO PAULO",      shirt: "#FFFFFF", shorts: "#FFFFFF", sock: "#FFFFFF", trim: "#C70A0C" },
    corinthians:  { name: "CORINTHIANS",    shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#000000" },
    mirassol:     { name: "MIRASSOL",       shirt: "#FFD400", shorts: "#004225", sock: "#FFD400", trim: "#004225" },
    bragantino:   { name: "BRAGANTINO",     shirt: "#FFFFFF", shorts: "#FFFFFF", sock: "#FFFFFF", trim: "#DA291C" },
    santos:       { name: "SANTOS",         shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#000000" },
    botafogo:     { name: "BOTAFOGO",       shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    flamengo:     { name: "FLAMENGO",       shirt: "#B22222", shorts: "#101010", sock: "#B22222", trim: "#101010" },
    fluminense:   { name: "FLUMINENSE",     shirt: "#7A0C2E", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    vasco:        { name: "VASCO DA GAMA",  shirt: "#101010", shorts: "#101010", sock: "#101010", trim: "#FFFFFF" },
    bahia:        { name: "BAHIA",          shirt: "#004A93", shorts: "#FFFFFF", sock: "#DA291C", trim: "#FFFFFF" },
    vitoria:      { name: "VITORIA",        shirt: "#B22222", shorts: "#101010", sock: "#B22222", trim: "#101010" },
    atleticomg:   { name: "ATLETICO-MG",    shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    cruzeiro:     { name: "CRUZEIRO",       shirt: "#0033A0", shorts: "#FFFFFF", sock: "#0033A0", trim: "#FFFFFF" },
    gremio:       { name: "GREMIO",         shirt: "#0033A0", shorts: "#101010", sock: "#0033A0", trim: "#FFFFFF" },
    internacional:{ name: "INTERNACIONAL",  shirt: "#B22222", shorts: "#FFFFFF", sock: "#B22222", trim: "#FFFFFF" },
    coritiba:     { name: "CORITIBA",       shirt: "#009444", shorts: "#FFFFFF", sock: "#009444", trim: "#FFFFFF" },
    athleticopr:  { name: "ATHLETICO-PR",   shirt: "#B22222", shorts: "#101010", sock: "#B22222", trim: "#101010" },
    chapecoense:  { name: "CHAPECOENSE",    shirt: "#009444", shorts: "#FFFFFF", sock: "#009444", trim: "#FFFFFF" },
    remo:         { name: "REMO",           shirt: "#0033A0", shorts: "#FFFFFF", sock: "#B22222", trim: "#FFFFFF" }
};
Object.assign(teamsData, BR_TEAMS);
const BR_TEAM_IDS = Object.keys(BR_TEAMS);

// Brasileirão Série B 2026
const BR_SERIE_B = {
    botafogosp:    { name: "BOTAFOGO-SP",     shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#C8102E" },
    avai:          { name: "AVAI",            shirt: "#00539F", shorts: "#FFFFFF", sock: "#00539F", trim: "#FFFFFF" },
    operariopr:    { name: "OPERARIO-PR",     shirt: "#FFFFFF", shorts: "#000000", sock: "#046A38", trim: "#046A38" },
    londrina:      { name: "LONDRINA",        shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    goias:         { name: "GOIAS",           shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    athletic:      { name: "ATHLETIC",        shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    criciuma:      { name: "CRICIUMA",        shirt: "#FFD400", shorts: "#000000", sock: "#FFD400", trim: "#000000" },
    fortaleza:     { name: "FORTALEZA",       shirt: "#00539F", shorts: "#FFFFFF", sock: "#00539F", trim: "#C8102E" },
    nautico:       { name: "NAUTICO",         shirt: "#FFFFFF", shorts: "#000000", sock: "#FFFFFF", trim: "#C8102E" },
    vilanova:      { name: "VILA NOVA",       shirt: "#C8102E", shorts: "#000000", sock: "#000000", trim: "#C8102E" },
    ceara:         { name: "CEARA",           shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    sport:         { name: "SPORT",           shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    cuiaba:        { name: "CUIABA",          shirt: "#FFD400", shorts: "#006437", sock: "#FFD400", trim: "#006437" },
    saobernardo:   { name: "SAO BERNARDO",    shirt: "#FFFFFF", shorts: "#003DA5", sock: "#FFFFFF", trim: "#003DA5" },
    pontepreta:    { name: "PONTE PRETA",     shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    crb:           { name: "CRB",             shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    novorizontino: { name: "NOVORIZONTINO",   shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    juventude:     { name: "JUVENTUDE",       shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    atleticogo:    { name: "ATLETICO-GO",     shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    americamg:     { name: "AMERICA-MG",      shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" }
};
Object.assign(teamsData, BR_SERIE_B);
const BR_SERIE_B_IDS = Object.keys(BR_SERIE_B);

// Brasileirão Série C 2026
const BR_SERIE_C = {
    confianca:     { name: "CONFIANCA",       shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    ypiranga:      { name: "YPIRANGA",        shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    maringa:       { name: "MARINGA",         shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    ituano:        { name: "ITUANO",          shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    botafogopb:    { name: "BOTAFOGO-PB",     shirt: "#C8102E", shorts: "#000000", sock: "#C8102E", trim: "#000000" },
    figueirense:   { name: "FIGUEIRENSE",     shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    anapolis:      { name: "ANAPOLIS",        shirt: "#FFD400", shorts: "#000000", sock: "#FFD400", trim: "#000000" },
    itabaiana:     { name: "ITABAIANA",       shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    guarani:       { name: "GUARANI",         shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    floresta:      { name: "FLORESTA",        shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    brusque:       { name: "BRUSQUE",         shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    caxias:        { name: "CAXIAS",          shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    barrasc:       { name: "BARRA-SC",        shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    interlimeira:  { name: "INTER DE LIMEIRA",shirt: "#FFFFFF", shorts: "#101010", sock: "#FFFFFF", trim: "#101010" },
    maranhao:      { name: "MARANHAO",        shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    santacruz:     { name: "SANTA CRUZ",      shirt: "#C8102E", shorts: "#101010", sock: "#101010", trim: "#C8102E" },
    amazonasfc:    { name: "AMAZONAS",        shirt: "#00539F", shorts: "#FFFFFF", sock: "#00539F", trim: "#FFFFFF" },
    ferroviaria:   { name: "FERROVIARIA",     shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    paysandu:      { name: "PAYSANDU",        shirt: "#003DA5", shorts: "#C8102E", sock: "#003DA5", trim: "#FFFFFF" },
    voltaredonda:  { name: "VOLTA REDONDA",   shirt: "#FFD400", shorts: "#101010", sock: "#FFD400", trim: "#101010" }
};
Object.assign(teamsData, BR_SERIE_C);
const BR_SERIE_C_IDS = Object.keys(BR_SERIE_C);

// Brasileirão Série D 2026 (amostra representativa - competição tem 96 clubes)
const BR_SERIE_D = {
    nacionalam:    { name: "NACIONAL-AM",     shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    manausfc:      { name: "MANAUS FC",       shirt: "#FFD400", shorts: "#101010", sock: "#FFD400", trim: "#101010" },
    gamadf:        { name: "GAMA",            shirt: "#FFD400", shorts: "#101010", sock: "#FFD400", trim: "#101010" },
    brasiliense:   { name: "BRASILIENSE",     shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    tunaluso:      { name: "TUNA LUSO",       shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    sampaioma:     { name: "SAMPAIO CORREA-MA", shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    motoclub:      { name: "MOTO CLUB",       shirt: "#C8102E", shorts: "#101010", sock: "#C8102E", trim: "#101010" },
    ferroviarioce: { name: "FERROVIARIO-CE",  shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    altospi:       { name: "ALTOS-PI",        shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    abcrn:         { name: "ABC-RN",          shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    americarn:     { name: "AMERICA-RN",      shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    retrope:       { name: "RETRO-PE",        shirt: "#FFD400", shorts: "#101010", sock: "#FFD400", trim: "#101010" },
    asaal:         { name: "ASA-AL",          shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    csaal:         { name: "CSA-AL",          shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    uberlandia:    { name: "UBERLANDIA",      shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    betim:         { name: "BETIM",           shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    tombense:      { name: "TOMBENSE",        shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    democratagv:   { name: "DEMOCRATA GV",    shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    madureira:     { name: "MADUREIRA",       shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    americarj:     { name: "AMERICA-RJ",      shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" }
};
Object.assign(teamsData, BR_SERIE_D);
const BR_SERIE_D_IDS = Object.keys(BR_SERIE_D);

// Liga Profesional Argentina 2026 (30 equipes)
const ARG_TEAMS = {
    bocajuniors:      { name: "BOCA JUNIORS",       shirt: "#0A3B8C", shorts: "#0A3B8C", sock: "#FFD400", trim: "#FFD400" },
    riverplate:       { name: "RIVER PLATE",        shirt: "#FFFFFF", shorts: "#101010", sock: "#FFFFFF", trim: "#C8102E" },
    racingclub:       { name: "RACING CLUB",        shirt: "#87CEEB", shorts: "#FFFFFF", sock: "#87CEEB", trim: "#101010" },
    independiente:    { name: "INDEPENDIENTE",      shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    huracan:          { name: "HURACAN",            shirt: "#FFFFFF", shorts: "#FFFFFF", sock: "#FF6B00", trim: "#FF6B00" },
    sanlorenzo:       { name: "SAN LORENZO",        shirt: "#00205B", shorts: "#00205B", sock: "#C8102E", trim: "#C8102E" },
    newells:          { name: "NEWELLS OLD BOYS",   shirt: "#C8102E", shorts: "#101010", sock: "#101010", trim: "#101010" },
    rosariocentral:   { name: "ROSARIO CENTRAL",    shirt: "#FFD400", shorts: "#003DA5", sock: "#003DA5", trim: "#003DA5" },
    estudianteslp:    { name: "ESTUDIANTES LP",     shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    gimnasialp:       { name: "GIMNASIA LP",        shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    indrivadavia:     { name: "IND. RIVADAVIA",     shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    gimnasiamza:      { name: "GIMNASIA MZA",       shirt: "#FFFFFF", shorts: "#101010", sock: "#FFFFFF", trim: "#101010" },
    banfield:         { name: "BANFIELD",           shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    lanus:            { name: "LANUS",              shirt: "#800020", shorts: "#FFFFFF", sock: "#800020", trim: "#FFFFFF" },
    belgranoc:        { name: "BELGRANO",           shirt: "#87CEEB", shorts: "#FFFFFF", sock: "#87CEEB", trim: "#FFFFFF" },
    talleresc:        { name: "TALLERES",           shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    argentinosjrs:    { name: "ARGENTINOS JRS",     shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    platense:         { name: "PLATENSE",           shirt: "#101010", shorts: "#FFFFFF", sock: "#800020", trim: "#800020" },
    tigre:            { name: "TIGRE",              shirt: "#003DA5", shorts: "#FFFFFF", sock: "#003DA5", trim: "#FFFFFF" },
    velez:            { name: "VELEZ SARSFIELD",    shirt: "#FFFFFF", shorts: "#FFFFFF", sock: "#003DA5", trim: "#003DA5" },
    estudiantesrc:    { name: "ESTUDIANTES RC",     shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    instituto:        { name: "INSTITUTO",          shirt: "#800020", shorts: "#FFFFFF", sock: "#800020", trim: "#FFFFFF" },
    atleticotucuman:  { name: "ATLETICO TUCUMAN",   shirt: "#87CEEB", shorts: "#FFFFFF", sock: "#87CEEB", trim: "#FFFFFF" },
    centralcordobasde:{ name: "CENTRAL CORDOBA",    shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    barracascentral:  { name: "BARRACAS CENTRAL",   shirt: "#C8102E", shorts: "#FFFFFF", sock: "#C8102E", trim: "#FFFFFF" },
    riestra:          { name: "DEP. RIESTRA",       shirt: "#101010", shorts: "#FFFFFF", sock: "#101010", trim: "#FFFFFF" },
    union:            { name: "UNION SF",           shirt: "#C8102E", shorts: "#FFFFFF", sock: "#FFFFFF", trim: "#C8102E" },
    sarmientoj:       { name: "SARMIENTO",          shirt: "#006437", shorts: "#FFFFFF", sock: "#006437", trim: "#FFFFFF" },
    aldosivi:         { name: "ALDOSIVI",           shirt: "#FFD400", shorts: "#006437", sock: "#FFD400", trim: "#006437" },
    defensayjusticia: { name: "DEFENSA Y JUSTICIA", shirt: "#800020", shorts: "#00539F", sock: "#800020", trim: "#00539F" }
};
Object.assign(teamsData, ARG_TEAMS);
const ARG_TEAM_IDS = Object.keys(ARG_TEAMS);

// ======================================================
// OVERALL (FORÇA) DOS TIMES
// Nota de qualidade de 0 a 100 — quanto mais alta, melhor a equipe.
// Times conhecidos têm valores definidos manualmente; os demais recebem
// uma nota consistente (baseada no próprio id) dentro da faixa da sua divisão.
// ======================================================
function hashSeed(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) >>> 0; }
    return h;
}
function seededRange(id, min, max) {
    const h = hashSeed(id);
    return min + (h % 1000) / 999 * (max - min);
}
function getOverallColor(overall) {
    if (overall >= 84) return '#2ecc71';
    if (overall >= 76) return '#FFEA00';
    if (overall >= 68) return '#f39c12';
    return '#e74c3c';
}

const OVERALL_OVERRIDES = {
    // Seleções de elite
    brazil: 91, argentina: 90, france: 89, england: 87, spain: 87, portugal: 86,
    germany: 86, netherlands: 85, belgium: 83, croatia: 82, uruguay: 82, colombia: 81,
    morocco: 80, usa: 78, mexico: 78, japan: 78, senegal: 79, switzerland: 78,
    sweden: 76, ecuador: 77, austria: 76, iran: 74, egypt: 76, ghana: 75, tunisia: 74,
    // Grandes clubes brasileiros (Série A)
    flamengo: 87, palmeiras: 87, saopaulo: 82, corinthians: 81, gremio: 80,
    internacional: 80, atleticomg: 81, cruzeiro: 79, fluminense: 79, botafogo: 80,
    santos: 77, bahia: 75, vasco: 75, bragantino: 76, mirassol: 74, vitoria: 72,
    coritiba: 71, athleticopr: 74, chapecoense: 68, remo: 66,
    // Grandes clubes argentinos
    bocajuniors: 86, riverplate: 86, racingclub: 80, independiente: 77,
    velez: 78, talleresc: 76, huracan: 73, sanlorenzo: 76, estudianteslp: 75
};

Object.keys(teamsData).forEach(id => {
    if (OVERALL_OVERRIDES[id] !== undefined) {
        teamsData[id].overall = OVERALL_OVERRIDES[id];
    } else if (BR_TEAM_IDS.includes(id)) {
        teamsData[id].overall = Math.round(seededRange(id, 70, 81));
    } else if (BR_SERIE_B_IDS.includes(id)) {
        teamsData[id].overall = Math.round(seededRange(id, 63, 74));
    } else if (BR_SERIE_C_IDS.includes(id)) {
        teamsData[id].overall = Math.round(seededRange(id, 55, 67));
    } else if (BR_SERIE_D_IDS.includes(id)) {
        teamsData[id].overall = Math.round(seededRange(id, 48, 60));
    } else if (ARG_TEAM_IDS.includes(id)) {
        teamsData[id].overall = Math.round(seededRange(id, 65, 79));
    } else {
        // Seleções nacionais não listadas acima
        teamsData[id].overall = Math.round(seededRange(id, 68, 84));
    }
});

// ======================================================
// SPRITE PIXELADO DO JOGADOR (TELA DE SELEÇÃO DE TIME)
// ======================================================
// Um "boneco" de jogador em pixel art (16x20), recolorido nas cores de
// cada time (camisa, calção, meião, detalhe) para a nova tela de seleção
// estilo "carrossel". Mantém o visual retrô: sem imagens externas, só
// blocos de cor desenhados via SVG com bordas nítidas (crispEdges).
const PLAYER_SPRITE_ROWS = [
    "................",
    "....hhhhhh......",
    "...hssssssh.....",
    "...ssssssss.....",
    "...ssssssss.....",
    "....ssssss......",
    "...tjjjjjjt.....",
    "..jjjjjjjjjjjj..",
    ".sjjjjjjjjjjjjs.",
    ".sjjjjjjjjjjjjs.",
    ".sjjjjjjjjjjjjs.",
    "..jjjjjjjjjjjj..",
    "...jjjjjjjjjj...",
    "...pppppppppp...",
    "...pppppppppp...",
    "...pp......pp...",
    "...kk......kk...",
    "...kk......kk...",
    "...kk......kk...",
    "...bbb....bbb..."
];
function spriteSvgForTeam(team) {
    const colors = {
        h: '#241a12', s: '#e8b382',
        j: team.shirt, t: team.trim || '#000000',
        p: team.shorts, k: team.sock, b: '#161616'
    };
    const cols = PLAYER_SPRITE_ROWS[0].length;
    const rows = PLAYER_SPRITE_ROWS.length;
    let rects = '';
    PLAYER_SPRITE_ROWS.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
            const c = row[x];
            if (c === '.') continue;
            rects += `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${colors[c]}"/>`;
        }
    });
    return `<svg viewBox="0 0 ${cols} ${rows}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
}

// Grupos oficiais (potes) da Copa do Mundo — usados como base do sorteio
const WC_GROUPS = {
    A: ['mexico', 'southafrica', 'southkorea', 'czechia'],
    B: ['canada', 'bosnia', 'qatar', 'switzerland'],
    C: ['brazil', 'morocco', 'haiti', 'scotland'],
    D: ['usa', 'paraguay', 'australia', 'turkey'],
    E: ['germany', 'curacao', 'ivorycoast', 'ecuador'],
    F: ['netherlands', 'japan', 'sweden', 'tunisia'],
    G: ['belgium', 'egypt', 'iran', 'newzealand'],
    H: ['spain', 'capeverde', 'saudiarabia', 'uruguay']
};

// Nomes genéricos usados pelos jogadores em campo
const NAME_POOL = ["Maurilio", "Marcio C", "Claudinh", "Ronaldao", "Saulo", "Mancuso", "Everton", "Gilmar", "Paulinho", "Rogerio", "Adilson",
    "Robertao", "Cassiano", "Wagner", "Julinho", "Marcelo", "Alexandre", "Fabinho", "Denilson", "Vanderlei", "Sergio", "Rivaldo"];
function shuffledNames() {
    const arr = NAME_POOL.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
}

// Traduz o "role" tático (usado pela IA em campo) pra categoria do elenco
// (GK/ZAG/LAT/VOL/MEI/ATA), com base na posição vertical (y) do jogador na
// formação: zagueiros centrais x laterais abertos, e alas/wing-backs em
// formações de 3 zagueiros contam como laterais.
function squadPosFor(role, y, formStr) {
    if (role === 'GK') return 'GK';
    if (role === 'CDM') return 'VOL';
    if (role === 'FWD') return 'ATA';
    if (role === 'DEF') return (y <= 0.22 || y >= 0.78) ? 'LAT' : 'ZAG';
    // role === 'MID': em esquemas de 3 zagueiros, os meias mais abertos fazem função de ala
    const isWingback = (formStr === '3-5-2' || formStr === '3-4-3') && (y <= 0.22 || y >= 0.78);
    return isWingback ? 'LAT' : 'MEI';
}
function attachSquadPos(slots, formStr) {
    slots.forEach(s => { s.pos = squadPosFor(s.role, s.p[1], formStr); });
    return slots;
}
function getFormationCoordinates(formStr, team) {
    return attachSquadPos(getFormationCoordinatesRaw(formStr, team), formStr);
}

// Coordenadas das formações táticas (posições relativas ao campo, 0..1)
function getFormationCoordinatesRaw(formStr, team) {
    const isHome = (team === 1);
    
    if (formStr === '4-3-3') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.22 : 0.78, 0.18], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.82], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.38], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.62], role: 'DEF' },
            { p: [isHome ? 0.40 : 0.60, 0.35], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.65], role: 'MID' }, { p: [isHome ? 0.45 : 0.55, 0.5], role: 'MID' },
            { p: [isHome ? 0.62 : 0.38, 0.22], role: 'FWD' }, { p: [isHome ? 0.65 : 0.35, 0.5], role: 'FWD' }, { p: [isHome ? 0.62 : 0.38, 0.78], role: 'FWD' }
        ];
    } else if (formStr === '4-2-4') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.22 : 0.78, 0.18], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.82], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.38], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.62], role: 'DEF' },
            { p: [isHome ? 0.38 : 0.62, 0.38], role: 'CDM' }, { p: [isHome ? 0.38 : 0.62, 0.62], role: 'CDM' },
            { p: [isHome ? 0.58 : 0.42, 0.18], role: 'FWD' }, { p: [isHome ? 0.60 : 0.40, 0.38], role: 'FWD' }, { p: [isHome ? 0.60 : 0.40, 0.62], role: 'FWD' }, { p: [isHome ? 0.58 : 0.42, 0.82], role: 'FWD' }
        ];
    } else if (formStr === '4-5-1') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.22 : 0.78, 0.18], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.82], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.38], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.62], role: 'DEF' },
            { p: [isHome ? 0.38 : 0.62, 0.18], role: 'MID' }, { p: [isHome ? 0.38 : 0.62, 0.82], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.38], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.62], role: 'MID' }, { p: [isHome ? 0.45 : 0.55, 0.5], role: 'MID' },
            { p: [isHome ? 0.62 : 0.38, 0.5], role: 'FWD' }
        ];
    } else if (formStr === '5-4-1') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.22 : 0.78, 0.15], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.38], role: 'DEF' }, { p: [isHome ? 0.20 : 0.80, 0.5], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.62], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.85], role: 'DEF' },
            { p: [isHome ? 0.42 : 0.58, 0.25], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.42], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.58], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.75], role: 'MID' },
            { p: [isHome ? 0.62 : 0.38, 0.5], role: 'FWD' }
        ];
    } else if (formStr === '3-5-2') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.20 : 0.80, 0.30], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.5], role: 'DEF' }, { p: [isHome ? 0.20 : 0.80, 0.70], role: 'DEF' },
            { p: [isHome ? 0.38 : 0.62, 0.15], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.35], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.5], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.65], role: 'MID' }, { p: [isHome ? 0.38 : 0.62, 0.85], role: 'MID' },
            { p: [isHome ? 0.60 : 0.40, 0.40], role: 'FWD' }, { p: [isHome ? 0.60 : 0.40, 0.60], role: 'FWD' }
        ];
    } else if (formStr === '3-4-3') {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.20 : 0.80, 0.30], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.5], role: 'DEF' }, { p: [isHome ? 0.20 : 0.80, 0.70], role: 'DEF' },
            { p: [isHome ? 0.40 : 0.60, 0.22], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.40], role: 'MID' }, { p: [isHome ? 0.42 : 0.58, 0.60], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.78], role: 'MID' },
            { p: [isHome ? 0.62 : 0.38, 0.25], role: 'FWD' }, { p: [isHome ? 0.65 : 0.35, 0.5], role: 'FWD' }, { p: [isHome ? 0.62 : 0.38, 0.75], role: 'FWD' }
        ];
    } else {
        return [
            { p: [isHome ? 0.045 : 0.955, 0.5], role: 'GK' },
            { p: [isHome ? 0.22 : 0.78, 0.18], role: 'DEF' }, { p: [isHome ? 0.22 : 0.78, 0.82], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.38], role: 'DEF' }, { p: [isHome ? 0.18 : 0.82, 0.62], role: 'DEF' },
            { p: [isHome ? 0.40 : 0.60, 0.20], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.40], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.60], role: 'MID' }, { p: [isHome ? 0.40 : 0.60, 0.80], role: 'MID' },
            { p: [isHome ? 0.60 : 0.40, 0.40], role: 'FWD' }, { p: [isHome ? 0.60 : 0.40, 0.60], role: 'FWD' }
        ];
    }
}
