# Retro Soccer

Jogo de futebol retrô de seleções e clubes, feito em HTML, CSS e JavaScript puro, sem etapa de build.

**Jogar online:** https://rbsaless.github.io/Retro-Soccer/

## Controles

- Setas: mover
- S: passe
- D: chute (segure para carregar a força)
- E: correr
- ESC: pausar

## Estrutura

```text
index.html        página do jogo
css/              estilos
js/               lógica do jogo
js/data/          dados dos times
squads-data.js    elencos gerados (arquivo grande, fica na raiz)
musicas/          trilhas e sons
tools/            scripts de apoio (não fazem parte do jogo)
```

Para rodar localmente, sirva a pasta com qualquer servidor estático, por exemplo `python3 -m http.server`, e abra o endereço no navegador.
