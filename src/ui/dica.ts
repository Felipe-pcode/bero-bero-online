/**
 * DICAS DOS ÍCONES (o texto que aparece ao passar o mouse em algo com data-dica).
 *
 * Uma dica só, presa na página e por cima de tudo: nunca fica atrás do minimapa
 * ou de um painel, nunca é cortada por uma moldura e nunca sai da tela (se não
 * cabe em cima do botão, vai para baixo; se encosta na borda, chega para dentro).
 */
const MARGEM = 6;

export function ligarDicas(): void {
  const caixa = document.createElement('div');
  caixa.className = 'dica-flutuante';
  caixa.setAttribute('role', 'tooltip');
  document.body.appendChild(caixa);
  let alvo: HTMLElement | null = null;

  const esconder = () => {
    alvo = null;
    caixa.classList.remove('on');
  };

  const mostrar = (el: HTMLElement) => {
    const texto = el.dataset.dica;
    if (!texto) return esconder();
    alvo = el;
    caixa.textContent = texto;
    caixa.classList.add('on');
    // Mede no canto da tela, onde ela tem a largura toda para caber numa linha
    caixa.style.left = '0px';
    caixa.style.top = '0px';
    const r = el.getBoundingClientRect();
    const c = caixa.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Em cima do botão; se não couber, embaixo
    let top = r.top - c.height - 8;
    if (top < MARGEM) top = Math.min(r.bottom + 8, vh - c.height - MARGEM);
    // Centralizada no botão, sem passar das bordas da tela
    const left = Math.max(MARGEM, Math.min(vw - c.width - MARGEM, r.left + r.width / 2 - c.width / 2));
    caixa.style.left = `${Math.round(left)}px`;
    caixa.style.top = `${Math.round(top)}px`;
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-dica]') ?? null;
    if (el !== alvo) el ? mostrar(el) : esconder();
  });
  document.addEventListener('focusin', (e) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-dica]') ?? null;
    if (el && (e.target as HTMLElement).matches(':focus-visible')) mostrar(el);
  });
  document.addEventListener('focusout', esconder);
  document.addEventListener('pointerdown', esconder);
  document.addEventListener('wheel', esconder, { passive: true });
  window.addEventListener('blur', esconder);
  // O botão sumiu (painel fechou) ou o texto mudou enquanto o mouse está em cima
  setInterval(() => {
    if (!alvo) return;
    if (!alvo.isConnected) return esconder();
    if (alvo.dataset.dica !== caixa.textContent) mostrar(alvo);
  }, 300);
}
