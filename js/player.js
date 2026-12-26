// ======================================================
// CLASSE JOGADOR
// ======================================================
// ======================================================
// JOGADOR
// ======================================================
// A velocidade base do jogador vem sobretudo do PAC (pace/velocidade) do seu
// atributo individual, com o overall geral entrando como um ajuste secundário.
function speedFromAttrs(attrs, overall) {
    const pac = (attrs && attrs.PAC != null) ? attrs.PAC : (overall || 78);
    const ovr = overall || 78;
    return clamp(58 + pac * 0.34 + ovr * 0.08 + (Math.random() * 6 - 3), 50, 99);
}

// ======================================================
// UTILITY AI — decisão de ataque do bot (segurar / chutar / passar)
// ======================================================
// Antes, essa decisão era um if/else fixo em cascata: "se ainda dá pra segurar
// a bola, segura; senão chuta OU passa, nessa ordem de prioridade fixa". Aqui,
// em vez disso, cada ação possível (SEGURAR, CHUTAR, PASSAR, CHUTÃO) recebe uma
// nota de utilidade calculada com o contexto real da jogada (distância do gol,
// marcação em cima, abertura do companheiro, atributos do jogador, dificuldade),
// e a ação com maior nota é a escolhida. Isso deixa as ações competindo entre
// si a cada instante, em vez de o bot seguir sempre a mesma ordem de decisão.
function mateDistToGoalCross(mate, enemyGoalX) { return Math.abs(enemyGoalX - mate.x); }
function evaluateAttackOptions(player, nearestOppDist) {
    const enemyGoalX = (player.teamId === teamDefendingLeft) ? FIELD_RIGHT : FIELD_LEFT;
    const distToGoal = Math.abs(enemyGoalX - player.x);

    const diff = cpuDifficultyFor(player);
    const diffShot = diff.shotChance;
    const tac = tacticsForPlayer(player); // tática do time (estilo+mentalidade+ajustes)

    if (nearestOppDist == null) {
        nearestOppDist = Infinity;
        allPlayers.forEach(o => { if (o.teamId !== player.teamId) nearestOppDist = Math.min(nearestOppDist, Math.hypot(player.x - o.x, player.y - o.y)); });
    }

    const chu = (player.attrs && player.attrs.CHU) || 60;
    const pas = (player.attrs && player.attrs.PAS) || 60;
    const dri = (player.attrs && player.attrs.DRI) || 55;

    const options = [];

    // ---- SEGURAR: continuar carregando a bola em vez de decidir agora ----
    // Caminho até o gol livre? É o que decide entre chutar de longe e
    // entrar com a bola: com a pista aberta, carregar vale mais que o
    // chute de fora; com a área povoada, o chute de longe ganha sentido.
    let goalLaneClearance = Infinity;
    {
        const segDx = enemyGoalX - player.x, segDy = FIELD_MID_Y - player.y;
        const segLen2 = segDx * segDx + segDy * segDy || 1;
        allPlayers.forEach(o => {
            if (o.teamId === player.teamId) return;
            const t = clamp(((o.x - player.x) * segDx + (o.y - player.y) * segDy) / segLen2, 0, 1);
            const px = player.x + segDx * t, py = player.y + segDy * t;
            goalLaneClearance = Math.min(goalLaneClearance, Math.hypot(o.x - px, o.y - py));
        });
    }
    const laneOpen = goalLaneClearance > 75;
    const closeToGoal = distToGoal < 130;
    const tightSpace = clamp(30 - dri * 0.12, 14, 30);
    if (player.dribbleTimer > 0 && (!closeToGoal || (laneOpen && nearestOppDist > 65 && distToGoal > 85))) {
        // Mais espaço livre e mais DRI = mais vontade de segurar; perto do gol,
        // segurar vale cada vez menos (é hora de decidir a jogada).
        // Segurar é a ação padrão enquanto há espaço: o time precisa de tempo
        // pra subir junto e oferecer opção. Só perde força sob pressão real
        // (marcador colado) ou já perto do gol, onde é hora de decidir.
        let holdScore = 0.72 + clamp(nearestOppDist - 70, -70, 180) * 0.0016 + dri * 0.002;
        // Tática: posse/ritmo baixo segura e toca curto; ritmo alto e
        // contra-ataque soltam a bola rápido pra frente.
        holdScore += (tac.style === 'POSSE' ? 0.16 : 0) - tac.tempoN * 0.14
            - (tac.style === 'CONTRA' && tac.counterActive ? 0.30 : 0)
            - (tac.style === 'RETRANCA' ? 0.10 : 0);
        if (laneOpen && distToGoal < 460) holdScore += 0.22; // pista livre: entra com a bola
        if (nearestOppDist < tightSpace + 25) holdScore -= 0.38;
        holdScore -= (300 - Math.min(distToGoal, 300)) * 0.0002;
        options.push({ type: 'HOLD', score: holdScore + (Math.random() * 2 - 1) * diff.decisionNoise });
    }

    // ---- CHUTAR: finalizar a jogada com um chute a gol ----
    const shootRange = chu >= 78 ? 360 : 300; // quem tem chute forte arrisca de longe
    if (distToGoal < shootRange) {
        const roleBonus = player.role === 'FWD' ? 0.35 : 0;
        const rangeFactor = clamp(1 - distToGoal / shootRange, 0, 1); // quanto mais perto, melhor a nota
        // Ângulo importa: da ponta, sem ângulo, chutar vale bem menos que
        // cruzar/tocar pra quem chega de frente pro gol.
        const centrality = 1 - Math.min(1, Math.abs(player.y - FIELD_MID_Y) / 520);
        let shootScore = (0.15 + roleBonus + rangeFactor * 0.45 + chu * 0.003) * (0.5 + 0.5 * centrality) * diffShot;
        shootScore += tac.m * 0.045 + tac.tempoN * 0.03
            - (tac.style === 'PONTAS' && centrality < 0.45 ? 0.16 : 0); // pontas: cruza, não chuta sem ângulo
        if (distToGoal > 300 && laneOpen && nearestOppDist > 80) shootScore -= 0.18; // dá pra chegar mais perto
        if (!laneOpen && distToGoal > 220 && chu >= 75) shootScore += 0.12; // área povoada: chute de fora
        options.push({
            type: 'SHOOT', score: shootScore + (Math.random() * 2 - 1) * diff.decisionNoise,
            build: () => {
                // Mira no canto (±75) com erro angular: CHU baixo e chute de
                // longe erram o alvo, inclusive pra fora. Antes a mira era o
                // meio do gol com espalhamento máximo de 45, nunca pra fora.
                const cornerY = FIELD_MID_Y + (Math.random() < 0.5 ? -82 : 82);
                const ang = Math.atan2(cornerY - player.y, enemyGoalX - player.x);
                const err = ((100 - chu) * 0.003 + distToGoal * 0.00024) * diff.shotErrorMod;
                const finalAng = ang + (Math.random() * 2 - 1) * err;
                return { tx: player.x + Math.cos(finalAng) * distToGoal, ty: player.y + Math.sin(finalAng) * distToGoal, power: 12 + chu * 0.045, loft: 4 };
            }
        });
    }

    // ---- PASSAR: procura o companheiro mais bem posicionado pra receber ----
    let bestMate = null, bestMateScore = -Infinity;
    allPlayers.forEach(p => {
        if (p.teamId === player.teamId && p !== player && p.role !== 'GK') {
            const dist = Math.hypot(p.x - player.x, p.y - player.y);
            if (dist > 420) return;
            const forward = (p.x - player.x) * player.attackDir;
            let nearestOpp = Infinity;
            allPlayers.forEach(o => { if (o.teamId !== player.teamId) nearestOpp = Math.min(nearestOpp, Math.hypot(o.x - p.x, o.y - p.y)); });
            const openness = Math.min(220, nearestOpp);
            // Linha de passe: distância do adversário mais próximo do segmento
            // portador -> companheiro. Passe com marcador no meio do caminho
            // é interceptação quase certa, então a nota despenca.
            let laneClearance = Infinity;
            const segDx = p.x - player.x, segDy = p.y - player.y;
            const segLen2 = segDx * segDx + segDy * segDy || 1;
            allPlayers.forEach(o => {
                if (o.teamId === player.teamId) return;
                const t = clamp(((o.x - player.x) * segDx + (o.y - player.y) * segDy) / segLen2, 0, 1);
                const px = player.x + segDx * t, py = player.y + segDy * t;
                laneClearance = Math.min(laneClearance, Math.hypot(o.x - px, o.y - py));
            });
            // Ritmo baixo: passe curto e seguro vale mais; ritmo alto:
            // passe pra frente/direto vale mais, mesmo mais longo.
            let mateScore = forward * (0.75 + tac.tempoN * 1.5) + openness * (0.35 - tac.tempoN * 0.08)
                - dist * (0.20 - tac.tempoN * 0.14) + Math.min(160, laneClearance) * (0.5 - tac.tempoN * 0.15);
            if (tac.style === 'POSSE' && dist < 300) mateScore += 240; // toque curto, recicla a posse
            if (tac.tempo < 45 && dist > 330) mateScore -= (dist - 330) * 1.15; // ritmo baixo não rifa passe longo
            if (tac.style === 'CONTRA' && forward > 120) mateScore += tac.counterActive ? 220 : 110;
            if (tac.style === 'PONTAS' && Math.abs(p.y - FIELD_MID_Y) > 430) mateScore += 150; // abre nas pontas
            if (tac.style === 'PONTAS' && Math.abs(player.y - FIELD_MID_Y) > 430 &&
                Math.abs(p.y - FIELD_MID_Y) < 260 && mateDistToGoalCross(p, enemyGoalX) < 520) mateScore += 170; // cruzamento pra área
            if (laneClearance < 50) mateScore -= 280;
            if (forward < -60) mateScore += forward * 0.8; // recuar só em último caso
            // Objetividade: passe que coloca o companheiro no terço final ou
            // nas costas da defesa vale mais; virada de jogo pro lado livre
            // também, quando o lado da bola está congestionado.
            const mateDistToGoal = Math.abs(enemyGoalX - p.x);
            const directBonus = 0.35 + tac.tempo / 100 * 1.1; // ritmo baixo não força a enfiada
            if (mateDistToGoal < FIELD_W / 3 && forward > 40) mateScore += 130 * directBonus;
            if (forward > 150 && openness > 110) mateScore += 110 * directBonus; // bola enfiada no espaço
            if (Math.abs(p.y - player.y) > 330 && openness > 130) mateScore += 70; // virada de jogo
            // Impedimento: companheiro à frente da linha no momento do passe
            // perde muita nota; lance milimétrico também é evitado.
            if (typeof evaluateOffsidePosition === 'function') {
                const off = evaluateOffsidePosition(player, p, allPlayers, ball.x);
                if (off.offside && !off.marginal) mateScore -= 680;
                else if (off.offside) mateScore -= 280;
                else if (off.marginal) mateScore -= 70;
            }
            mateScore += (Math.random() * 2 - 1) * diff.decisionNoise * 260;
            if (mateScore > bestMateScore) { bestMateScore = mateScore; bestMate = p; }
        }
    });
    if (bestMate) {
        let passScore = 0.25 + clamp(bestMateScore / 400, -0.3, 0.5) + pas * 0.002
            + (tac.style === 'POSSE' ? 0.14 : 0) + tac.tempoN * 0.05
            + (tac.style === 'CONTRA' && tac.counterActive ? 0.16 : 0);
        // Tocar a bola é a regra, mas sem forçar: se a melhor opção está
        // longe demais e não há pressão, espera o apoio encurtar.
        const bestMateDist = Math.hypot(bestMate.x - player.x, bestMate.y - player.y);
        if (bestMateDist > 310 && nearestOppDist > 85) passScore -= 0.22;
        if (nearestOppDist < 60) passScore += 0.18; // sob pressão, toca rápido
        options.push({
            type: 'PASS', score: passScore + (Math.random() * 2 - 1) * diff.decisionNoise,
            build: () => {
                // Força proporcional à distância e antecipação do movimento de
                // quem recebe: passe curto sai macio, passe longo chega firme.
                const d = Math.hypot(bestMate.x - player.x, bestMate.y - player.y);
                const power = clamp(d * 0.045 * (1 + tac.tempoN * 0.22), 7, 18);
                const lead = clamp(d / power, 6, 26) * (0.35 + diff.anticipation * 0.65);
                let tx = bestMate.x + bestMate.vx * lead, ty = bestMate.y + bestMate.vy * lead;
                // Erro de passe: PAS baixo e marcador colado espalham a bola.
                const passErr = (100 - pas) * 0.0015 * (nearestOppDist < 60 ? 1.6 : 1) * diff.passErrorMod;
                const ang = Math.atan2(ty - player.y, tx - player.x) + (Math.random() * 2 - 1) * passErr;
                tx = player.x + Math.cos(ang) * d; ty = player.y + Math.sin(ang) * d;
                return { tx, ty, power, loft: 1.8, mate: bestMate };
            }
        });
    }

    // ---- CHUTÃO: última opção, quando nada melhor se destacou ----
    const ownThird = (player.x - FIELD_MID_X) * player.attackDir < -FIELD_W / 6;
    options.push({
        type: 'CLEAR',
        // Retranca/mentalidade defensiva no próprio campo: chutão pra frente.
        score: 0.05 + (ownThird ? 0.10 : 0) + (tac.style === 'RETRANCA' ? 0.30 : 0)
            - tac.m * 0.06 + (tac.lineN < -0.4 && ownThird ? 0.12 : 0),
        build: () => {
            // Mira o atacante mais adiantado (saída da retranca/contra-ataque).
            let outlet = null, outletScore = -Infinity;
            allPlayers.forEach(p => {
                if (p.teamId === player.teamId && p !== player && p.role !== 'GK') {
                    const sc = (p.x - player.x) * player.attackDir - Math.abs(p.y - FIELD_MID_Y) * 0.2;
                    if (sc > outletScore) { outletScore = sc; outlet = p; }
                }
            });
            if (outlet && (tac.style === 'RETRANCA' || tac.style === 'CONTRA')) {
                return { tx: outlet.x + player.attackDir * 120, ty: outlet.y, power: 16, loft: 4, mate: outlet };
            }
            return { tx: player.x + player.attackDir * 340, ty: player.y, power: 14, loft: 3.5 };
        }
    });

    // Features pro cérebro treinado por reforço (rl-brain.js) escolher a ação —
    // mesmo vetor usado no treino (rl-training/sim.js: extractFeatures), na
    // mesma ordem. Só é usado se window.RLBrain estiver carregado e ligado;
    // caso contrário chooseAttackOption() cai de volta no score escrito à mão.
    const mateDistForRL = bestMate ? Math.hypot(bestMate.x - player.x, bestMate.y - player.y) : 0;
    const myScore = player.teamId === 1 ? scoreMyTeam : scoreOppTeam;
    const oppScore = player.teamId === 1 ? scoreOppTeam : scoreMyTeam;
    options.rlFeatures = [
        clamp(distToGoal / FIELD_W, 0, 1),
        clamp(nearestOppDist / 400, 0, 1),
        clamp(player.dribbleTimer / 40, 0, 1),
        chu / 99,
        pas / 99,
        dri / 99,
        bestMate ? 1 : 0,
        bestMate ? clamp(bestMateScore / 400, -1, 1) : 0,
        bestMate ? clamp(mateDistForRL / 420, 0, 1) : 1,
        player.role === 'FWD' ? 1 : 0,
        clamp((myScore - oppScore) / 3, -1, 1)
    ];

    return options;
}

// Escolhe a ação entre as `options` disponíveis (SEGURAR/CHUTAR/PASSAR/CHUTÃO).
// Se o cérebro treinado por reforço (rl-brain.js) estiver carregado e ligado,
// usa ele; senão (ou se ele pedir uma ação que não está disponível nesse
// contexto) cai de volta no score fixo original (evaluateAttackOptions).
function chooseAttackOption(options) {
    if (window.RLBrain && window.RLBrain.enabled && window.RLBrain.ready && options.rlFeatures) {
        const mask = [
            options.some(o => o.type === 'HOLD'),
            options.some(o => o.type === 'SHOOT'),
            options.some(o => o.type === 'PASS'),
            options.some(o => o.type === 'CLEAR')
        ];
        const pickedType = window.RLBrain.pickActionType(options.rlFeatures, mask);
        const match = options.find(o => o.type === pickedType);
        if (match) return match;
    }
    return options.reduce((a, b) => (b.score > a.score ? b : a));
}

class Player {
    // squadPlayer: { name, number, pos, attrs: {PAS,PAC,CHU,DRI,DEF,FIS,GOL}, overall }
    // vem do elenco de 22 jogadores gerado em squad.js (generateSquadForTeam)
    constructor(shirt, shorts, sock, trim, teamId, role, px, py, squadPlayer) {
        this.baseX = fx(px); this.baseY = fy(py);
        this.x = this.baseX; this.y = this.baseY;
        this.vx = 0; this.vy = 0;
        this.shirt = shirt; this.shorts = shorts; this.sock = sock; this.trim = trim;
        this.teamId = teamId; this.role = role;
        this.number = squadPlayer.number;
        this.pname = squadPlayer.name;
        this.pos = squadPlayer.pos;
        this.attrs = squadPlayer.attrs;
        this.overall = squadPlayer.overall;
        this.stamina = 100; // 0-100, cai ao longo da partida conforme o FIS do jogador
        this.lineupX = 0; this.lineupY = 0;
        this.isActive = false;
        this.stats = { speed: speedFromAttrs(this.attrs, this.overall) };
        this.facingX = (teamId === teamDefendingLeft) ? 1 : -1; this.facingY = 0;
        this.sprintTrail = [];
        this.isChargingShoot = false; this.chargeAmount = 0;
        this.shootKeyWasDown = false; this.passKeyWasDown = false; this.launchKeyWasDown = false; this.tackleKeyWasDown = false;
        this.kickCooldown = 0;
        this.attackDir = (teamId === teamDefendingLeft) ? 1 : -1;
        this.cardState = { yellow: 0, red: false };
        this.isSentOff = false;
        this.isChargingLongPass = false;
        this.animPhase = Math.random() * 10;
        this.moving = false;
        this.celebSlot = null;
        this.dribbleTimer = 0;
        this.makingRun = false;
        this.decisionCooldown = 0;
        this.runTimer = 0;
        this.runTargetX = 0; this.runTargetY = 0;

        // Pequena variação de tom de pele/cabelo por jogador (determinística pelo
        // número + time, pra cada um manter sempre a mesma aparência) — deixa o
        // elenco visualmente mais variado no estilo voxel, em vez de todo mundo
        // com a mesma cor de pele/cabelo.
        const SKIN_TONES = ['#e0a97a', '#c88958', '#8d5a3b', '#f2c9a0', '#6e4028'];
        const HAIR_COLORS = ['#3a2a1a', '#161311', '#5a3a20', '#1c1c1c', '#7a4a22'];
        const seed = (this.teamId * 97 + this.number * 13) % 100;
        this.skinTone = SKIN_TONES[seed % SKIN_TONES.length];
        this.hairColor = HAIR_COLORS[Math.floor(seed / 7) % HAIR_COLORS.length];
    }

    update(teamHasPossession) {
        if (matchState !== 'PLAYING' && matchState !== 'HALFTIME' && matchState !== 'FULLTIME') return;

        if (isGoalScored) { this.updateCelebration(); return; }

        // Fadiga: jogadores com FIS mais baixo perdem stamina mais rápido durante a
        // partida, o que reduz sua velocidade efetiva em campo.
        if (matchState === 'PLAYING') {
            const fis = (this.attrs && this.attrs.FIS) || 60;
            this.stamina = clamp(this.stamina - (105 - fis) * 0.00030, 55, 100);
        }

        let targetVx = 0, targetVy = 0;
        let moveSpeed = (this.stats.speed / 100) * 2.8 * (0.78 + 0.22 * (this.stamina / 100));
        let isSprinting = false;
        const distToBall = Math.hypot(ball.x - this.x, ball.y - this.y);

        const captureRadius = ball.intendedReceiver === this ? 32 : (this.role === 'GK' ? 28 : 21);
        if (!ball.owner && ball.z < 26 && distToBall < captureRadius && this.kickCooldown <= 0) {
            assignBallOwner(this);
        }
      
        if (ball.owner && ball.owner.teamId !== this.teamId && ball.owner.role !== 'GK' && this.kickCooldown <= 0) {
            const d = Math.hypot(ball.owner.x - this.x, ball.owner.y - this.y);
            if (d < 16 && ball.owner.kickCooldown <= 0) {
                // Duelo individual: DEF de quem marca vs DRI de quem carrega a bola
                // decide se o desarme sai (conforme pedido: "DRI do atacante vs DEF
                // do zagueiro decide se ele passa pelo marcador").
                const defSkill = (this.attrs && this.attrs.DEF) || 55;
                const driSkill = (ball.owner.attrs && ball.owner.attrs.DRI) || 55;
                const tackleChance = clamp((0.35 + (defSkill - driSkill) * 0.012) * cpuDifficultyFor(this).tackleMod, 0.05, 0.88);
                if (Math.random() < tackleChance) {
                    ball.owner.kickCooldown = 40; assignBallOwner(this);
                } else {
                    this.kickCooldown = 12;
                }
            }
        }
        if (ball.owner === this) moveSpeed *= 0.85;

        const humanControlled = this.isActive && this.teamId === 1 && isHumanPlaying() && (this.role !== 'GK' || ball.owner === this);

        if (humanControlled) {
            isSprinting = keys.e;
            if (isSprinting) moveSpeed *= 1.5;
            let ix = 0, iy = 0;
            if (keys.ArrowUp) iy = -1;
            if (keys.ArrowDown) iy = 1;
            if (keys.ArrowLeft) ix = -1;
            if (keys.ArrowRight) ix = 1;
            if (ix !== 0 || iy !== 0) {
                // Em vez de virar instantaneamente para a direção do input (o que fazia
                // qualquer combinação de teclas virar direto pra diagonal), giramos o
                // "facing" do jogador aos poucos, como uma curva de direção suave.
                const len = Math.hypot(ix, iy);
                const inputAngle = Math.atan2(iy / len, ix / len);
                const curAngle = Math.atan2(this.facingY, this.facingX);
                let diff = inputAngle - curAngle;
                if (diff > Math.PI) diff -= Math.PI * 2;
                else if (diff < -Math.PI) diff += Math.PI * 2;

                const withBall = ball.owner === this;
                const maxTurnRate = isSprinting ? (withBall ? 0.04 : 0.05) : (withBall ? 0.055 : 0.07); // curva em arco, não ângulo seco
                const turnStep = clamp(diff, -maxTurnRate, maxTurnRate);
                const newAngle = curAngle + turnStep;

                this.facingX = Math.cos(newAngle); this.facingY = Math.sin(newAngle);
                targetVx = this.facingX * moveSpeed; targetVy = this.facingY * moveSpeed;
            }
            if (keys.d) { this.isChargingShoot = true; this.chargeAmount++; this.shootKeyWasDown = true; }
            else if (this.shootKeyWasDown) {
                this.tryToKickBall('shoot');
                this.isChargingShoot = false; this.chargeAmount = 0; this.shootKeyWasDown = false;
            }
            if (keys.a) {
                if (ball.owner === this) {
                    this.isChargingLongPass = true; this.chargeAmount++; this.launchKeyWasDown = true;
                } else if (!this.tackleKeyWasDown) {
                    this.tryTackle();
                    this.tackleKeyWasDown = true;
                }
            } else if (this.launchKeyWasDown) {
                this.tryToKickBall('launch');
                this.isChargingLongPass = false; this.chargeAmount = 0; this.launchKeyWasDown = false;
            } else if (this.tackleKeyWasDown) {
                this.tackleKeyWasDown = false;
            }
            if (keys.s) this.passKeyWasDown = true;
            else if (this.passKeyWasDown) { this.tryToKickBall('pass'); this.passKeyWasDown = false; }
        } else {
            const diff = cpuDifficultyFor(this);
            const tac = tacticsForPlayer(this);
            const diffPress = diff.pressMod * (0.72 + tac.press / 100 * 0.55);
            moveSpeed *= diff.speedMod; // velocidade quase igual: dificuldade é inteligência

            let targetX = this.baseX, targetY = this.baseY;

            // O bloco inteiro desliza com a bola, mais forte no ataque do que
            // na defesa: quem está na frente sobe junto, a linha de trás
            // acompanha sem se expor. Antes o deslocamento era igual pra
            // todo mundo e fraco, então o time ficava pra trás da jogada.
            const roleShift = { DEF: 0.30, CDM: 0.38, MID: 0.45, FWD: 0.52 }[this.role] || 0.4;
            let blockShiftX = (ball.x - FIELD_MID_X) * roleShift * (0.72 + diff.supportQuality * 0.28);
            // Linha de defesa: sobe/desce o bloco inteiro (mais nos de trás).
            const lineRole = { DEF: 300, CDM: 230, MID: 165, FWD: 95 }[this.role] || 160;
            blockShiftX += this.attackDir * tac.lineN * lineRole;
            blockShiftX += (teamHasPossession
                ? 190 + tac.m * 35 + tac.tempoN * 45 + (tac.style === 'CONTRA' && tac.counterActive ? 130 : 0)
                : 40 + tac.pressN * 130 + tac.lineN * 60) * this.attackDir;
            targetX += blockShiftX;
            // Compactação lateral: o time inteiro inclina pro lado da bola,
            // mas quem joga aberto mantém a largura do campo.
            const sideSign = Math.sign(this.baseY - FIELD_MID_Y);
            const isWide = Math.abs(this.baseY - FIELD_MID_Y) > 400;
            const compactBase = { DEF: 0.35, CDM: 0.30, MID: 0.22, FWD: 0.15 }[this.role] || 0.25;
            // Largura: time aberto mantém as pontas; fechado/posse compacta.
            const widthBaseY = FIELD_MID_Y + (this.baseY - FIELD_MID_Y) * (0.58 + tac.width / 100 * 0.78);
            const compactY = clamp(compactBase * (1.25 - tac.width / 100 * 0.75)
                + (tac.style === 'POSSE' ? 0.10 : 0), 0.04, 0.62);
            targetY = lerp(widthBaseY, ball.y, isWide ? compactY * 0.45 : compactY);

            const goalX = (this.teamId === teamDefendingLeft) ? FIELD_LEFT : FIELD_RIGHT;
            const enemyGoalX = (this.teamId === teamDefendingLeft) ? FIELD_RIGHT : FIELD_LEFT;
            const carrierRef = ball.owner || ball.intendedReceiver;
            const carrier = (carrierRef && carrierRef.teamId === this.teamId && carrierRef !== this) ? carrierRef : null;

            if (this.role === 'GK') {
                this.gkDefending = false;
                targetX = goalX + (18 * this.attackDir);
                targetY = clamp(FIELD_MID_Y + (ball.y - FIELD_MID_Y) * (0.28 + diff.gkReading * 0.34), FIELD_MID_Y - 92, FIELD_MID_Y + 92);
                // Bola vindo em direção ao gol: prevê onde ela cruza a linha
                // e vai pra lá, com velocidade conforme o GOL. Antes ficava
                // preso a ±55 num gol de ±104, sem chance nos cantos.
                if (!ball.owner && ball.vx * this.attackDir < -2) {
                    this.gkIncomingFrames = (this.gkIncomingFrames || 0) + 1;
                    const tCross = (goalX - ball.x) / ball.vx;
                    const gkReactFrames = Math.max(1, Math.round(diff.reactionFrames * 0.22));
                    if (tCross > 0 && tCross < 90 && this.gkIncomingFrames > gkReactFrames) {
                        const predY = ball.y + ball.vy * tCross;
                        if (Math.abs(predY - FIELD_MID_Y) < 140) {
                            const golAttr = (this.attrs && this.attrs.GOL) || 60;
                            this.gkDefending = true;
                            targetY = clamp(lerp(FIELD_MID_Y, predY, clamp(diff.gkReading, 0.35, 1)), FIELD_MID_Y - 96, FIELD_MID_Y + 96);
                            moveSpeed = (this.stats.speed / 100) * 2.8 * 1.5 * (0.8 + golAttr * 0.0028);
                        }
                    }
                } else this.gkIncomingFrames = 0;
                const isNearestOwnTeam = (this === closestToBall[this.teamId]);
                if (Math.abs(ball.x - goalX) < 150 && (isNearestOwnTeam || this.isActive)) {
                    // Goleiros com GOL mais alto reagem mais rápido pra defender o chute.
                    const gol = (this.attrs && this.attrs.GOL) || 60;
                    targetX = ball.x; targetY = ball.y; moveSpeed *= (1.05 + gol * 0.0028);
                }
            } else {
                if (teamHasPossession && carrier) {
                    // APOIO: cada função oferece uma opção diferente ao portador,
                    // formando triângulos em vez de todo mundo assistir de longe.
                    // Atacante ataca o espaço à frente, meia abre dos lados,
                    // volante fica atrás como opção de reciclagem e lateral
                    // passa por fora (overlap) quando a bola está no ataque.
                    let spotX = null, spotY = null, spotWeight = 0;
                    const ballInAttack = (ball.x - FIELD_MID_X) * this.attackDir > -200;
                    const supportReach = 1 + tac.tempoN * 0.35
                        + (tac.style === 'CONTRA' && tac.counterActive ? 0.55 : 0)
                        - (tac.style === 'POSSE' ? 0.22 : 0);
                    if (this.role === 'FWD') {
                        spotX = carrier.x + this.attackDir * 220 * supportReach;
                        spotY = carrier.y + (sideSign !== 0 ? sideSign * (175 + tac.widthN * 90) : (carrier.y > FIELD_MID_Y ? -150 : 150));
                        spotWeight = 0.62;
                    } else if (this.role === 'MID') {
                        spotX = carrier.x + this.attackDir * 95 * supportReach;
                        spotY = carrier.y + (sideSign !== 0 ? sideSign * (215 + tac.widthN * 110) : (carrier.y > FIELD_MID_Y ? -200 : 200));
                        spotWeight = 0.55;
                    } else if (this.role === 'CDM') {
                        spotX = carrier.x - this.attackDir * (175 - tac.m * 28);
                        spotY = lerp(carrier.y, FIELD_MID_Y, 0.45);
                        spotWeight = 0.45;
                    } else if (this.role === 'DEF' && isWide && ballInAttack) {
                        // Lateral passa por fora; nas pontas/largura alta, vai à linha de fundo.
                        spotX = carrier.x + this.attackDir * (145 + (tac.style === 'PONTAS' ? 150 : 0) + tac.widthN * 70);
                        spotY = FIELD_MID_Y + (this.baseY - FIELD_MID_Y) * (0.75 + tac.width / 100 * 0.45);
                        spotWeight = tac.style === 'PONTAS' ? 0.62 : 0.42;
                    } else if (this.role === 'DEF') {
                        // Zagueiro sobe a linha atrás da jogada conforme a linha escolhida.
                        spotX = ball.x - this.attackDir * (460 - tac.lineN * 190);
                        spotY = lerp(this.baseY, ball.y, 0.4);
                        spotWeight = 0.4;
                    }
                    // Jogadores na área: com a bola no terço final, os mais
                    // adiantados (até o número escolhido) atacam a área.
                    const ballProgress = ((ball.x - FIELD_LEFT) / FIELD_W) * (this.attackDir === 1 ? 1 : -1)
                        + (this.attackDir === 1 ? 0 : 1);
                    if (ballProgress > 0.58 && this.role !== 'GK') {
                        const boxCandidates = allPlayers
                            .filter(t => t.teamId === this.teamId && t.role !== 'GK' && t !== carrier)
                            .sort((a, b) => {
                                const rank = r => ({ FWD: 0, MID: 1, CDM: 2, DEF: 3 }[r] ?? 4);
                                return rank(a.role) - rank(b.role) || Math.abs(b.baseY - FIELD_MID_Y) - Math.abs(a.baseY - FIELD_MID_Y);
                            });
                        const boxIndex = boxCandidates.indexOf(this);
                        if (boxIndex !== -1 && boxIndex < tac.box) {
                            const enemyGoal = (this.teamId === teamDefendingLeft) ? FIELD_RIGHT : FIELD_LEFT;
                            const offsets = [[150, 0], [230, -150], [230, 150], [330, -70], [330, 70], [430, 0]];
                            const off = offsets[boxIndex % offsets.length];
                            spotX = enemyGoal - this.attackDir * off[0];
                            spotY = FIELD_MID_Y + off[1] + (sideSign * 24);
                            spotWeight = 0.78;
                        }
                    }
                    if (spotX !== null) {
                        const w = clamp(spotWeight * diff.supportQuality, 0.08, 0.9);
                        targetX = lerp(targetX, clamp(spotX, FIELD_LEFT + 25, FIELD_RIGHT - 25), w);
                        targetY = lerp(targetY, clamp(spotY, FIELD_TOP + 30, FIELD_BOTTOM - 30), w);
                    }
                }

                if (!ball.owner && ball.intendedReceiver === this) {
                    // Destinatário do passe corre ao encontro da bola, prevendo
                    // onde ela vai estar, em vez de esperar parado ela chegar.
                    const ballSpeed = Math.hypot(ball.vx, ball.vy);
                    const meetT = clamp(Math.hypot(ball.x - this.x, ball.y - this.y) / Math.max(4, ballSpeed), 0, 22);
                    targetX = ball.x + ball.vx * meetT * 0.8;
                    targetY = ball.y + ball.vy * meetT * 0.8;
                    moveSpeed *= 1.28;
                } else if (!ball.owner && this === closestToBall[this.teamId]) {
                    // Antecipação: nível alto corre para onde a bola vai estar.
                    targetX = ball.x + ball.vx * diff.anticipation * 7;
                    targetY = ball.y + ball.vy * diff.anticipation * 7;
                    moveSpeed *= 1.28;
                } else if (ball.owner && ball.owner.teamId !== this.teamId) {
                    if (this === closestToBall[this.teamId]) {
                        // Pressão: intensidade alta sufoca o portador em
                        // qualquer lugar; baixa espera contido, do lado do
                        // próprio gol, e só morde perto da área.
                        const ballInOppHalf = (ball.x - FIELD_MID_X) * this.attackDir > 0;
                        if (tac.press < 38 && ballInOppHalf && this.role !== 'FWD') {
                            targetX = lerp(ball.x, goalX, 0.30);
                            targetY = lerp(ball.y, FIELD_MID_Y, 0.30);
                            moveSpeed *= 0.92;
                        } else {
                            targetX = ball.x + ball.owner.vx * diff.anticipation * 9;
                            targetY = ball.y + ball.owner.vy * diff.anticipation * 9;
                            moveSpeed *= (1.02 + diffPress * 0.11);
                        }
                    } else if (this.role === 'DEF' || this.role === 'CDM' ||
                        (tac.press >= 72 && this.role === 'MID')) {
                        // Marcação homem a homem (P4): cada volante/zagueiro pega
                        // um adversário e fica do lado do gol dele. Reatribui a
                        // cada 30 quadros, só quem está a até 300px da posição.
                        this.markTimer = (this.markTimer || 0) - 1;
                        if (this.markTimer <= 0) {
                            this.markTimer = Math.max(8, diff.reactionFrames);
                            let bestMark = null, bestMarkDist = diff.markRange * (0.72 + tac.press / 100 * 0.55);
                            allPlayers.forEach(o => {
                                if (o.teamId === this.teamId || o.role === 'GK' || o === ball.owner) return;
                                const d = Math.hypot(o.x - this.baseX, o.y - this.baseY);
                                const taken = allPlayers.some(t => t.teamId === this.teamId && t !== this && t.markTarget === o);
                                if (d < bestMarkDist && !taken) { bestMarkDist = d; bestMark = o; }
                            });
                            this.markTarget = bestMark;
                        }
                        // Segundo homem: o segundo mais perto do portador fecha
                        // a 60px dele, do lado do gol, sem ir no bote.
                        const matesByDist = allPlayers
                            .filter(t => t.teamId === this.teamId && t.role !== 'GK')
                            .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
                        if ((diff.secondMan || tac.press >= 75) && matesByDist[1] === this) {
                            targetX = ball.x - this.attackDir * diff.secondManGap * (1.25 - tac.press / 100 * 0.5);
                            targetY = lerp(ball.y, FIELD_MID_Y, 0.25);
                            moveSpeed *= 1.08;
                        } else if (this.markTarget) {
                            const tight = clamp(diff.markTightness * (0.75 + tac.press / 100 * 0.5), 0.15, 1);
                            targetX = lerp(targetX, this.markTarget.x - this.attackDir * diff.markGap, tight);
                            targetY = lerp(targetY, this.markTarget.y, tight);
                        } else {
                            const coverX = lerp(ball.x, goalX, clamp(0.38 - tac.lineN * 0.13, 0.18, 0.58));
                            const coverY = lerp(ball.y, FIELD_MID_Y, 0.35);
                            const cw = clamp(0.45 * diff.coverQuality, 0.12, 0.72);
                            targetX = lerp(targetX, coverX, cw);
                            targetY = lerp(targetY, coverY, cw);
                        }
                    }
                }

                if (this.makingRun && this.role !== 'GK' && ball.intendedReceiver !== this) {
                    this.runTimer--;
                    if (this.runTimer <= 0) this.makingRun = false;
                    else { targetX = this.runTargetX; targetY = this.runTargetY; moveSpeed *= 1.25; }
                }
            }

            let nearestOppDist = Infinity;
            if (ball.owner === this) {
                allPlayers.forEach(o => { if (o.teamId !== this.teamId) nearestOppDist = Math.min(nearestOppDist, Math.hypot(this.x - o.x, this.y - o.y)); });

                const angleToGoal = Math.atan2(FIELD_MID_Y - this.y, enemyGoalX - this.x);
                const baseAngle = this.attackDir === 1 ? 0 : Math.PI;
                const aimAngle = Math.abs(enemyGoalX - this.x) < 400 ? angleToGoal : baseAngle;

                let bestAng = aimAngle, bestProbeScore = -Infinity;
                [-0.7, -0.35, 0, 0.35, 0.7].forEach(off => {
                    const ang = aimAngle + off;
                    const dx = Math.cos(ang), dy = Math.sin(ang);
                    const probeX = clamp(this.x + dx * 120, FIELD_LEFT + 15, FIELD_RIGHT - 15);
                    const probeY = clamp(this.y + dy * 120, FIELD_TOP + 20, FIELD_BOTTOM - 20);
                    let clearance = Infinity;
                    allPlayers.forEach(o => { if (o.teamId !== this.teamId) clearance = Math.min(clearance, Math.hypot(probeX - o.x, probeY - o.y)); });
                    // Espaço livre + progresso em direção ao gol + fugir da
                    // ponta: conduzir pra frente, não só escapar do marcador.
                    const progress = (probeX - this.x) * this.attackDir;
                    const probeScore = Math.min(170, clearance) + progress * 0.45 - Math.abs(probeY - FIELD_MID_Y) * 0.07;
                    if (probeScore > bestProbeScore) { bestProbeScore = probeScore; bestAng = ang; }
                });
                
                targetX = clamp(this.x + Math.cos(bestAng) * 120, FIELD_LEFT + 15, FIELD_RIGHT - 15);
                targetY = clamp(this.y + Math.sin(bestAng) * 120, FIELD_TOP + 20, FIELD_BOTTOM - 20);
                moveSpeed *= 1.05 + tac.tempoN * 0.07
                    + (tac.style === 'CONTRA' && tac.counterActive ? 0.16 : 0);
            }

            if (ball.gkHands && ball.owner && ball.owner.teamId !== this.teamId && this.role !== 'GK') {
                const gkGoalX = (ball.owner.teamId === teamDefendingLeft) ? FIELD_LEFT : FIELD_RIGHT;
                const boxEdgeX = gkGoalX + ball.owner.attackDir * PENALTY_BOX_DEPTH;
                const insideX = ball.owner.attackDir === 1 ? targetX < boxEdgeX : targetX > boxEdgeX;
                if (insideX && Math.abs(targetY - FIELD_MID_Y) < PENALTY_BOX_HALF_H) {
                    targetX = boxEdgeX + ball.owner.attackDir * 30;
                }
            }

            // Sem a bola e com o time em posse, o apoio não passa da linha
            // do penúltimo defensor (nem da bola): fica em condição legal
            // esperando o passe. Quem já é o destinatário corre pra bola.
            if (teamHasPossession && this.role !== 'GK' && ball.intendedReceiver !== this &&
                ball.owner && ball.owner.teamId === this.teamId &&
                typeof offsideLineInfo === 'function') {
                const line = offsideLineInfo(this.teamId, allPlayers);
                const limitS = Math.max(line.lineS, ball.x * this.attackDir) - 10;
                if (targetX * this.attackDir > limitS) targetX = limitS * this.attackDir;
            }

            let sepX = 0, sepY = 0;
            allPlayers.forEach(o => {
                if (o !== this && o.teamId === this.teamId) {
                    const d = Math.hypot(this.x - o.x, this.y - o.y);
                    if (d > 0 && d < 42) { sepX += (this.x - o.x) / d; sepY += (this.y - o.y) / d; }
                }
            });
            const dirX = (targetX - this.x) + sepX * 16, dirY = (targetY - this.y) + sepY * 16;
            const dist = Math.hypot(dirX, dirY);
            if (dist > 5) {
                // Longe do ponto de apoio, corre de verdade pra chegar junto
                // na jogada; perto, desacelera pra não ficar tremendo no lugar.
                // (Antes era sempre 0.88x: companheiro mais lento que o
                // portador nunca alcançava o ataque.)
                const pace = this.gkDefending ? 1 : (dist > 200 ? 1.22 : (dist > 70 ? 1.05 : 0.62));
                targetVx = (dirX / dist) * (moveSpeed * pace); targetVy = (dirY / dist) * (moveSpeed * pace);
                this.facingX = dirX / dist; this.facingY = dirY / dist;
            }
            if (this.decisionCooldown > 0) this.decisionCooldown--;
            if (ball.owner === this && ball.gkHands && this.kickCooldown <= 0 && this.decisionCooldown <= 0) {
                this.tryToKickBall('ai');
            } else if (ball.owner === this && this.kickCooldown <= 0 && this.decisionCooldown <= 0) {
                // Utility AI: "segurar", "chutar" e "passar" competem entre si por uma
                // nota calculada com o contexto da jogada (ver evaluateAttackOptions),
                // em vez de um if/else fixo decidindo sempre na mesma ordem.
                const options = evaluateAttackOptions(this, nearestOppDist);
                const best = chooseAttackOption(options);
                if (best.type === 'HOLD') {
                    this.dribbleTimer--;
                    // Tempo de reação: CPU de nível baixo demora mais para
                    // reavaliar a jogada; a de nível alto decide quase já.
                    this.decisionCooldown = Math.max(2, Math.round(diff.reactionFrames * 0.45 * (1 - tac.tempoN * 0.35)));
                } else {
                    this.tryToKickBall('ai');
                }
            }
        }

        if (this.kickCooldown > 0) this.kickCooldown--;

        const lf = humanControlled ? 0.16 : (this.gkDefending ? 0.35 : 0.18);
        this.vx = lerp(this.vx, targetVx, lf); this.vy = lerp(this.vy, targetVy, lf);

        this.moving = Math.hypot(this.vx, this.vy) > 0.3;
        if (this.moving) this.animPhase += 0.35 * (isSprinting ? 1.6 : 1);

        this.x += this.vx; this.y += this.vy;
        if (ball.gkHands && ball.owner && ball.owner.teamId !== this.teamId && this.role !== 'GK') {
            const gkGoalX = (ball.owner.teamId === teamDefendingLeft) ? FIELD_LEFT : FIELD_RIGHT;
            const boxEdgeX = gkGoalX + ball.owner.attackDir * PENALTY_BOX_DEPTH;
            const insideX = ball.owner.attackDir === 1 ? this.x < boxEdgeX : this.x > boxEdgeX;
            if (insideX && Math.abs(this.y - FIELD_MID_Y) < PENALTY_BOX_HALF_H) {
                this.x += ball.owner.attackDir * 6;
            }
        }
        this.x = clamp(this.x, FIELD_LEFT + 2, FIELD_RIGHT - 2);
        this.y = clamp(this.y, FIELD_TOP + 4, FIELD_BOTTOM - 4);
        
        if (isSprinting && this.moving) {
            this.sprintTrail.push({ x: this.x, y: this.y });
            if (this.sprintTrail.length > 6) this.sprintTrail.shift();
        } else if (this.sprintTrail.length > 0) {
            this.sprintTrail.shift();
        }
    }

    updateCelebration() {
        if (this.teamId === celebrationTeamId && this.celebSlot) {
            const dirX = this.celebSlot.x - this.x, dirY = this.celebSlot.y - this.y;
            const dist = Math.hypot(dirX, dirY);
            const speed = 4.2;
            if (dist > 4) {
                this.vx = (dirX / dist) * speed; this.vy = (dirY / dist) * speed;
                this.facingX = dirX / dist; this.facingY = dirY / dist;
                this.x += this.vx; this.y += this.vy;
                this.moving = true; this.animPhase += 0.4;
            } else { this.vx = 0; this.vy = 0; this.moving = false; }
        } else {
            this.vx = lerp(this.vx, 0, 0.1); this.vy = lerp(this.vy, 0, 0.1);
            this.x += this.vx; this.y += this.vy;
            this.moving = false;
        }
    }

    tryTackle() {
        if (this.isSentOff || this.kickCooldown > 0) return;

        let bestTarget = null, bestDist = Infinity;
        allPlayers.forEach(p => {
            if (p === this || p.teamId === this.teamId || p.isSentOff) return;
            const d = Math.hypot(this.x - p.x, this.y - p.y);
            if (d < bestDist) { bestDist = d; bestTarget = p; }
        });

        if (!bestTarget || bestDist > 24) return;

        const ballNearby = Math.hypot(ball.x - this.x, ball.y - this.y) < 18 ||
            (ball.owner && ball.owner === bestTarget) ||
            Math.hypot(ball.x - bestTarget.x, ball.y - bestTarget.y) < 18;

        if (ballNearby) {
            const defSkill = (this.attrs && this.attrs.DEF) || 55;
            const driSkill = (bestTarget.attrs && bestTarget.attrs.DRI) || 55;
            const stealChance = clamp(0.45 + (defSkill - driSkill) * 0.013, 0.18, 0.88);
            if (Math.random() < stealChance) {
                ball.owner = this;
                ball.x = bestTarget.x; ball.y = bestTarget.y;
                ball.vx = (bestTarget.x - this.x) * 0.25 + this.facingX * 6;
                ball.vy = (bestTarget.y - this.y) * 0.25 + this.facingY * 6;
                ball.vz = 2;
                ball.isSupercharged = false;
                if (typeof noteOffsideOpponentTouch === 'function') noteOffsideOpponentTouch(this);
                globalPossession = this.teamId;
                activePlayer = this;
                this.kickCooldown = 18;
                bestTarget.kickCooldown = 10;
                matchMessage = `${this.pname.toUpperCase()} ROUBA A BOLA!`;
                messageTimer = 80;
                return;
            }
        }

        applyFoul(this, bestTarget, 'tackle');
    }

    tryToKickBall(actionType) {
        if (ball.owner !== this && actionType !== 'launch') return;
        let tx = 0, ty = 0, power = 0, loft = 0;
        let aiKickType = null;

        if (actionType === 'shoot') {
            const charged = this.chargeAmount > 5;
            const chu = (this.attrs && this.attrs.CHU) || 60;
            power = (charged ? 16 : 12) + chu * 0.075; // CHU mais alto = chute mais forte
            loft = 4.5;

            // CHU mais baixo = chute mais impreciso (desvio aleatório do ângulo mirado)
            const inaccuracy = clamp((72 - chu) * 0.0035, 0, 0.22);
            const baseAngle = Math.atan2(this.facingY, this.facingX);
            const shotAngle = baseAngle + (Math.random() * 2 - 1) * inaccuracy;

            if (typeof noteOffsideKick === 'function') noteOffsideKick(this, 'shoot', null);
            ball.vx = Math.cos(shotAngle) * power; ball.vy = Math.sin(shotAngle) * power; ball.vz = loft;
            ball.isSupercharged = charged;
            ball.owner = null; ball.intendedReceiver = null; ball.gkHands = false; this.kickCooldown = 20; globalPossession = this.teamId;
            if (this.teamId === 1) stats.shots1++; else stats.shots2++;
            return;
        } else if (actionType === 'pass') {
            // Alvo do passe: direção das setas (ou facing) + avanço + linha
            // livre. Goleiro só entra se apontar direto pra ele.
            let aimX = this.facingX, aimY = this.facingY;
            const kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
            const ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
            if (kx !== 0 || ky !== 0) { const kl = Math.hypot(kx, ky); aimX = kx / kl; aimY = ky / kl; }
            let best = null, bestScore = -Infinity;
            allPlayers.forEach(p => {
                if (p.teamId === this.teamId && p !== this) {
                    const dx = p.x - this.x, dy = p.y - this.y, len = Math.hypot(dx, dy);
                    if (len > 0 && len < 560) {
                        const dot = (dx / len) * aimX + (dy / len) * aimY;
                        if (p.role === 'GK' && dot <= 0.85) return;
                        if (dot <= 0.2) return;
                        let laneClearance = Infinity;
                        const segLen2 = dx * dx + dy * dy || 1;
                        allPlayers.forEach(o => {
                            if (o.teamId === this.teamId) return;
                            const t = clamp(((o.x - this.x) * dx + (o.y - this.y) * dy) / segLen2, 0, 1);
                            laneClearance = Math.min(laneClearance, Math.hypot(o.x - (this.x + dx * t), o.y - (this.y + dy * t)));
                        });
                        const advance = dx * this.attackDir;
                        const score = dot * 200 + advance * 0.5 + Math.min(160, laneClearance) * 0.8 - len * 0.3;
                        if (score > bestScore) { bestScore = score; best = p; }
                    }
                }
            });
            const pas = (this.attrs && this.attrs.PAS) || 60;
            if (best) {
                ball.intendedReceiver = best;
                // PAS mais alto = antecipa melhor o movimento do companheiro e passa mais firme
                const lead = 10 + pas * 0.08;
                tx = best.x + best.vx * lead; ty = best.y + best.vy * lead; power = 11 + pas * 0.025;
            }
            else { tx = this.x + this.facingX * 140; ty = this.y + this.facingY * 140; power = 11; }
            loft = 1.5;
        } else if (actionType === 'launch') {
            const pas = (this.attrs && this.attrs.PAS) || 60;
            const charge = clamp((this.chargeAmount || 0), 0, 30);
            power = 12 + pas * 0.09 + charge * 0.7;
            tx = this.x + this.facingX * (120 + charge * 6.5);
            ty = this.y + this.facingY * (120 + charge * 6.5);
            loft = 2.2 + charge * 0.08;
            this.isChargingLongPass = false; this.chargeAmount = 0;
        } else if (actionType === 'ai') {
            // Mesma Utility AI da decisão de segurar a bola (evaluateAttackOptions),
            // mas aqui já foi decidido que a bola sai — então SEGURAR é descartada e
            // CHUTAR/PASSAR/CHUTÃO competem entre si pela nota mais alta.
            const rawOptions = evaluateAttackOptions(this, null);
            const options = rawOptions.filter(o => o.type !== 'HOLD');
            options.rlFeatures = rawOptions.rlFeatures; // .filter() perde propriedades extras do array original
            const best = chooseAttackOption(options);
            aiKickType = best.type;
            const result = best.build();
            tx = result.tx; ty = result.ty; power = result.power; loft = result.loft;

            if (!result.mate) ball.intendedReceiver = null;
            if (result.mate) ball.intendedReceiver = result.mate;
            if (best.type === 'PASS' && result.mate) {
                // Tocou e passou: continua correndo pra receber de volta
                // mais à frente (tabela), em vez de parar onde soltou a bola.
                this.makingRun = true;
                this.runTimer = 75 + Math.floor(Math.random() * 40);
                this.runTargetX = clamp(this.x + this.attackDir * 280, FIELD_LEFT + 20, FIELD_RIGHT - 20);
                this.runTargetY = clamp(this.y + (Math.random() < 0.5 ? -95 : 95), FIELD_TOP + 25, FIELD_BOTTOM - 25);
            }
        }

        // Impedimento/VAR: fotografa as posições antes de a bola sair.
        if (typeof noteOffsideKick === 'function') {
            noteOffsideKick(this, actionType === 'ai' ? aiKickType : actionType, ball.intendedReceiver);
        }
        const dx = tx - this.x, dy = ty - this.y, len = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / len) * power; ball.vy = (dy / len) * power; ball.vz = loft;
        ball.isSupercharged = false; ball.owner = null; ball.gkHands = false; this.kickCooldown = 18; globalPossession = this.teamId;
        if (actionType === 'launch') ball.intendedReceiver = null;
        // Finalização conta quando a bola é chutada em direção ao gol
        // adversário de perto o bastante, venha de chute, passe ou chutão.
        const enemyGoalX2 = (this.teamId === teamDefendingLeft) ? FIELD_RIGHT : FIELD_LEFT;
        const toGoalX = enemyGoalX2 - this.x, toGoalY = FIELD_MID_Y - this.y;
        const toGoalLen = Math.hypot(toGoalX, toGoalY) || 1;
        const aimDot = (ball.vx * toGoalX + ball.vy * toGoalY) / (Math.hypot(ball.vx, ball.vy) * toGoalLen || 1);
        if (toGoalLen < 560 && aimDot > 0.86 && power >= 10) {
            if (this.teamId === 1) stats.shots1++; else stats.shots2++;
        }
    }

    draw(ctx) {
        const s = persp(this.y) * 1.35; 
        const x = this.x, y = this.y;
        const celebrating = isGoalScored && this.teamId === celebrationTeamId;
        const jump = celebrating ? Math.abs(Math.sin(Date.now() / 130 + this.animPhase)) * 5 : 0;

        if (this.isActive) {
            ctx.fillStyle = 'rgba(255,234,0,0.5)';
            this.sprintTrail.forEach(pos => ctx.fillRect(pos.x - 2, pos.y + 10 * s, 3, 2));
        }

        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(x, y + 17 * s, 13 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();

        const showBlueRing = (this === activePlayer) && !isGoalScored;
        const showRedRing = !isGoalScored && !showBlueRing && this === closestToBall[2] && isHumanPlaying();
        if (showBlueRing || showRedRing) {
            let ringColor = showBlueRing ? '#3d6bff' : '#ff3b3b';
            if (showBlueRing && this.isChargingShoot) ringColor = (Math.floor(Date.now() / 40) % 2 === 0) ? '#FFFFFF' : '#FF2222';
            ctx.lineWidth = 2.4 * s;
            ctx.strokeStyle = ringColor;
            ctx.beginPath(); ctx.ellipse(x, y + 17 * s, 17 * s, 7.5 * s, 0, 0, Math.PI * 2); ctx.stroke();
        }

        const drawY = y - jump;
        const swing = this.moving ? Math.sin(this.animPhase) * 6 * s : Math.sin(Date.now() / 500) * 0.6;
        const legOffsetX = this.facingX * 2;
        const skin = this.skinTone || '#e0a97a';
        const hair = this.hairColor || '#3a2a1a';

        // ---- PERNAS: meião em bloco voxel + chuteira (bloco escuro) na ponta ----
        const legW = 3.4 * s, legH = 7.6 * s, shoeH = 3.2 * s;
        const legLx = x - 4.7 * s + legOffsetX * 0.3, legLy = drawY + 6 * s + swing * 0.3;
        const legRx = x + 1.3 * s + legOffsetX * 0.3, legRy = drawY + 6 * s - swing * 0.3;
        voxelBlock(ctx, legLx, legLy, legW, legH, this.sock);
        voxelBlock(ctx, legRx, legRy, legW, legH, this.sock);
        voxelBlock(ctx, legLx - 0.3 * s, legLy + legH, legW + 0.6 * s, shoeH, '#181818', 8, 30);
        voxelBlock(ctx, legRx - 0.3 * s, legRy + legH, legW + 0.6 * s, shoeH, '#181818', 8, 30);

        // ---- TRONCO: camisa em bloco voxel com aresta lateral sombreada ----
        const bodyW = 14 * s, bodyH = 16 * s, bodyX = x - bodyW / 2, bodyY = drawY - 12 * s;
        voxelBlock(ctx, bodyX, bodyY, bodyW, bodyH, this.shirt, 24, 26);

        ctx.strokeStyle = this.trim || '#ffffff';
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath(); ctx.moveTo(bodyX, drawY - 4 * s); ctx.lineTo(bodyX + bodyW, drawY - 4 * s); ctx.stroke();

        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.font = `${7 * s}px "Press Start 2P"`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(this.number), x, drawY - 3 * s);

        // ---- CALÇÃO ----
        voxelBlock(ctx, x - 6 * s, drawY + 2 * s, 12 * s, 6 * s, this.shorts, 22, 22);

        // ---- BRAÇOS: bloco de manga (cor da camisa) + mão (pele) na ponta ----
        const armW = 3 * s, armH = celebrating ? 12 * s : 9 * s;
        if (celebrating) {
            const armLx = x - 9.5 * s, armRx = x + 6.5 * s, armY = drawY - 20 * s;
            voxelBlock(ctx, armLx, armY, armW, armH, this.shirt, 24, 26);
            voxelBlock(ctx, armRx, armY, armW, armH, this.shirt, 24, 26);
            voxelBlock(ctx, armLx, armY - 3 * s, armW, 3 * s, skin, 18, 20);
            voxelBlock(ctx, armRx, armY - 3 * s, armW, 3 * s, skin, 18, 20);
        } else {
            const armSwing = this.moving ? Math.sin(this.animPhase + Math.PI) * 4 * s : 0;
            const armLx = x - 9.5 * s, armLy = drawY - 9 * s + armSwing * 0.3;
            const armRx = x + 6.5 * s, armRy = drawY - 9 * s - armSwing * 0.3;
            voxelBlock(ctx, armLx, armLy, armW, armH, this.shirt, 24, 26);
            voxelBlock(ctx, armRx, armRy, armW, armH, this.shirt, 24, 26);
            voxelBlock(ctx, armLx, armLy + armH - 1 * s, armW, 3 * s, skin, 18, 20);
            voxelBlock(ctx, armRx, armRy + armH - 1 * s, armW, 3 * s, skin, 18, 20);
        }

        // ---- CABEÇA: bloco de pele + bloco de cabelo por cima (estilo voxel) ----
        const headW = 10.5 * s, headH = 9.5 * s;
        const headX = x - headW / 2, headY = drawY - 21 * s;
        voxelBlock(ctx, headX, headY, headW, headH, skin, 18, 18);
        const hairH = 4.2 * s;
        voxelBlock(ctx, headX - 0.4 * s, headY - hairH + 0.8 * s, headW + 0.8 * s, hairH, hair, 22, 24);
        // sobrancelha/olhos simplificados (dois pontinhos), só quando a escala permite
        if (s > 0.85) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            const eyeY = headY + headH * 0.52, eyeDx = headW * 0.22;
            ctx.fillRect(x - eyeDx - 0.6 * s, eyeY, 1.2 * s, 1.2 * s);
            ctx.fillRect(x + eyeDx - 0.6 * s, eyeY, 1.2 * s, 1.2 * s);
        }

        if (celebrating && Math.floor(Date.now() / 250) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = `${9 * s}px "Press Start 2P"`;
            ctx.textAlign = 'center';
            ctx.fillText('!', x, drawY - 32 * s);
        }
    }
}

// ------------------------------------------------------
// Desenha um "voxel" (cubo 2.5D): face principal + tira de luz no topo +
// tira de sombra na lateral direita + contorno nítido — é essa combinação
// de faces com sombreamento diferente que dá a sensação de bloco 3D em vez
// de um retângulo chapado, no estilo da referência "voxel detalhado".
function voxelBlock(ctx, x, y, w, h, color, lightPct, darkPct) {
    lightPct = lightPct == null ? 20 : lightPct;
    darkPct = darkPct == null ? 24 : darkPct;
    const topH = Math.max(1, h * 0.22);
    const sideW = Math.max(1, w * 0.26);

    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = shadeColor(color, lightPct);
    ctx.fillRect(x, y, w, topH);

    ctx.fillStyle = shadeColor(color, -darkPct);
    ctx.fillRect(x + w - sideW, y + topH, sideW, h - topH);

    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
function shadeColor(hex, percent) {
    const n = parseInt(hex.replace('#', ''), 16);
    let r = (n >> 16) + Math.round(2.55 * percent);
    let g = ((n >> 8) & 0xff) + Math.round(2.55 * percent);
    let b = (n & 0xff) + Math.round(2.55 * percent);
    r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
    return `rgb(${r},${g},${b})`;
}
