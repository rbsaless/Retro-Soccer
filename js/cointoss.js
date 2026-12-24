// ======================================================
// SORTEIO PRÉ-JOGO: CARA OU COROA
// ======================================================
// Antes de a bola rolar, sorteia com uma moeda quem escolhe campo ou bola.
// Se o vencedor escolher a BOLA, o outro time escolhe o lado do campo (e vice-versa).
// Ao final, define as variáveis globais `teamDefendingLeft` e `kickoffTeam` (em match.js),
// que o resto do jogo usa para posicionar os times e decidir quem bate o pontapé inicial.

const coinScreenEl = document.getElementById('coin-toss-screen');
const coinVisualEl = document.getElementById('coin-visual');
const coinTitleEl = document.getElementById('coin-title');
const coinSubtitleEl = document.getElementById('coin-subtitle');
const coinActionsEl = document.getElementById('coin-actions');

function coinSetButtons(buttons) {
    coinActionsEl.innerHTML = '';
    buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.className = 'menu-btn coin-choice-btn';
        btn.innerText = b.label;
        btn.addEventListener('click', b.onClick);
        coinActionsEl.appendChild(btn);
    });
}

let coinSpins = 0;
function flipCoinVisual(result, onDone) {
    coinSpins += 3; // soma voltas extras a cada giro, pra sempre girar "pra frente"
    const finalDeg = coinSpins * 360 + (result === 'CARA' ? 0 : 180);
    coinVisualEl.style.transition = 'transform 1.1s cubic-bezier(.2,.7,.3,1)';
    coinVisualEl.style.transform = `rotateY(${finalDeg}deg)`;
    setTimeout(onDone, 1150);
}

// humanInvolved: true quando o modo é 1 Jogador (o time 1 é controlado pelo usuário)
function showCoinToss(onComplete) {
    coinScreenEl.style.display = 'flex';
    coinActionsEl.innerHTML = '';
    const humanInvolved = (gameMode === 'PVC');

    coinTitleEl.innerText = "CARA OU COROA";
    coinSubtitleEl.innerText = humanInvolved ? "ESCOLHA UM LADO DA MOEDA" : "SORTEANDO...";

    function runFlip(callerChoice) {
        const result = Math.random() < 0.5 ? 'CARA' : 'COROA';
        coinSubtitleEl.innerText = "Girando a moeda...";
        coinActionsEl.innerHTML = '';
        flipCoinVisual(result, () => {
            const winnerIsTeam1 = humanInvolved ? (callerChoice === result) : (Math.random() < 0.5);
            const winnerName = winnerIsTeam1 ? myTeamData.name : oppTeamData.name;
            coinTitleEl.innerText = `DEU ${result}!`;
            coinSubtitleEl.innerText = `${winnerName} venceu o sorteio!`;
            setTimeout(() => choicePhase(winnerIsTeam1), humanInvolved ? 1300 : 900);
        });
    }

    if (humanInvolved) {
        coinSetButtons([
            { label: 'CARA', onClick: () => runFlip('CARA') },
            { label: 'COROA', onClick: () => runFlip('COROA') }
        ]);
    } else {
        setTimeout(() => runFlip(null), 350);
    }

    function choicePhase(winnerIsTeam1) {
        const winnerIsHuman = humanInvolved && winnerIsTeam1;
        coinActionsEl.innerHTML = '';
        coinTitleEl.innerText = `${winnerIsTeam1 ? myTeamData.name : oppTeamData.name} ESCOLHE`;
        coinSubtitleEl.innerText = "BOLA OU CAMPO?";

        if (winnerIsHuman) {
            coinSetButtons([
                { label: 'BOLA', onClick: () => sidePhase(winnerIsTeam1, 'BOLA') },
                { label: 'CAMPO', onClick: () => sidePhase(winnerIsTeam1, 'CAMPO') }
            ]);
        } else {
            setTimeout(() => sidePhase(winnerIsTeam1, Math.random() < 0.5 ? 'BOLA' : 'CAMPO'), 650);
        }
    }

    function sidePhase(winnerIsTeam1, choice) {
        const kickoffIsWinner = (choice === 'BOLA');
        const sidePickerIsTeam1 = kickoffIsWinner ? !winnerIsTeam1 : winnerIsTeam1;
        const sidePickerIsHuman = humanInvolved && sidePickerIsTeam1;

        coinActionsEl.innerHTML = '';
        coinTitleEl.innerText = `${sidePickerIsTeam1 ? myTeamData.name : oppTeamData.name} ESCOLHE`;
        coinSubtitleEl.innerText = "CAMPO DA ESQUERDA OU DA DIREITA?";

        if (sidePickerIsHuman) {
            coinSetButtons([
                { label: 'ESQUERDA', onClick: () => finishToss(winnerIsTeam1, kickoffIsWinner, sidePickerIsTeam1, 'ESQUERDA') },
                { label: 'DIREITA', onClick: () => finishToss(winnerIsTeam1, kickoffIsWinner, sidePickerIsTeam1, 'DIREITA') }
            ]);
        } else {
            setTimeout(() => finishToss(winnerIsTeam1, kickoffIsWinner, sidePickerIsTeam1, Math.random() < 0.5 ? 'ESQUERDA' : 'DIREITA'), 650);
        }
    }

    function finishToss(winnerIsTeam1, kickoffIsWinner, sidePickerIsTeam1, sideChoice) {
        const sidePickerTeam = sidePickerIsTeam1 ? 1 : 2;
        teamDefendingLeft = (sideChoice === 'ESQUERDA') ? sidePickerTeam : (sidePickerTeam === 1 ? 2 : 1);
        kickoffTeam = kickoffIsWinner ? (winnerIsTeam1 ? 1 : 2) : (winnerIsTeam1 ? 2 : 1);

        coinActionsEl.innerHTML = '';
        const kickoffName = kickoffTeam === 1 ? myTeamData.name : oppTeamData.name;
        const leftName = teamDefendingLeft === 1 ? myTeamData.name : oppTeamData.name;
        const rightName = teamDefendingLeft === 1 ? oppTeamData.name : myTeamData.name;
        coinTitleEl.innerText = "TUDO PRONTO!";
        coinSubtitleEl.innerText = `${kickoffName} bate o 1º pontapé. ${leftName} defende à ESQUERDA, ${rightName} à DIREITA.`;

        setTimeout(() => {
            coinScreenEl.style.display = 'none';
            coinVisualEl.style.transition = 'none';
            coinVisualEl.style.transform = 'rotateY(0deg)';
            onComplete();
        }, humanInvolved ? 1800 : 1100);
    }
}
