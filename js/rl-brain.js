// ======================================================
// RL BRAIN — decisão de ataque do CPU treinada por reforço (self-play)
// ======================================================
// Substitui só a PARTE FINAL da Utility AI que já existia em player.js: em vez
// de escolher a ação (SEGURAR/CHUTAR/PASSAR/CHUTÃO) comparando os "scores"
// escritos à mão em evaluateAttackOptions, usa uma rede pequena treinada via
// aprendizado por reforço (REINFORCE + self-play, ver pasta rl-training/) pra
// escolher a ação. A MIRA/FORÇA de cada ação continua vindo exatamente das
// mesmas funções build() de sempre — só "qual ação tomar" mudou.
//
// Se este arquivo ou o rl-weights.js não carregarem por qualquer motivo, ou
// se o jogador desligar no menu, o jogo cai automaticamente de volta pro
// comportamento original (chooseAttackOption tem esse fallback embutido).

(function () {
    const ACTIONS = ['HOLD', 'SHOOT', 'PASS', 'CLEAR'];

    function maskedSoftmax(logits, mask) {
        let maxL = -Infinity;
        for (let k = 0; k < logits.length; k++) if (mask[k] && logits[k] > maxL) maxL = logits[k];
        const exps = logits.map((l, k) => (mask[k] ? Math.exp(l - maxL) : 0));
        const sum = exps.reduce((a, b) => a + b, 0) || 1;
        return exps.map(e => e / sum);
    }

    class PolicyNet {
        constructor(json) {
            this.inputSize = json.inputSize; this.hiddenSize = json.hiddenSize; this.outputSize = json.outputSize;
            this.W1 = json.W1; this.b1 = json.b1; this.W2 = json.W2; this.b2 = json.b2;
        }
        forward(x) {
            const h = new Array(this.hiddenSize);
            for (let j = 0; j < this.hiddenSize; j++) {
                let s = this.b1[j];
                for (let i = 0; i < this.inputSize; i++) s += x[i] * this.W1[i][j];
                h[j] = Math.tanh(s);
            }
            const logits = new Array(this.outputSize);
            for (let k = 0; k < this.outputSize; k++) {
                let s = this.b2[k];
                for (let j = 0; j < this.hiddenSize; j++) s += h[j] * this.W2[j][k];
                logits[k] = s;
            }
            return logits;
        }
        // greedy (argmax) — em jogo real não faz sentido "explorar" com ação
        // aleatória como no treino, sempre joga a melhor ação aprendida
        pickActionType(features, mask) {
            const logits = this.forward(features);
            const probs = maskedSoftmax(logits, mask);
            let bi = 0, bv = -Infinity;
            for (let k = 0; k < probs.length; k++) if (mask[k] && probs[k] > bv) { bv = probs[k]; bi = k; }
            return ACTIONS[bi];
        }
    }

    let net = null;
    try {
        if (typeof RL_WEIGHTS !== 'undefined') net = new PolicyNet(RL_WEIGHTS);
    } catch (e) { net = null; }

    window.RLBrain = {
        ready: !!net,
        enabled: false, // DESLIGADA por padrão: a rede atual escolhe CLEAR (chutão) sempre; jogador pode ligar no menu
        pickActionType: (features, mask) => net.pickActionType(features, mask)
    };

    // ------------------------------------------------------
    // TOGGLE no menu principal — "IA CPU: REFORÇO (RL)" / "IA CPU: REGRA FIXA"
    // ------------------------------------------------------
    function setupToggle() {
        const menuButtons = document.querySelector('#main-menu .menu-buttons');
        if (!menuButtons || !window.RLBrain.ready) return;
        const btn = document.createElement('button');
        btn.className = 'menu-btn menu-btn-alt';
        btn.id = 'btn-rl-toggle';
        function refreshLabel() {
            btn.innerText = window.RLBrain.enabled ? '🧠 IA CPU: REFORÇO (RL)' : '📋 IA CPU: REGRA FIXA';
        }
        refreshLabel();
        btn.addEventListener('click', () => {
            window.RLBrain.enabled = !window.RLBrain.enabled;
            refreshLabel();
        });
        menuButtons.appendChild(btn);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupToggle);
    else setupToggle();
})();
