"use strict";

/* ===== Constantes e estado ===== */
const CHAVE_STORAGE = "kanbanEstadoOperacional";

// Ordem e rótulos das colunas do quadro
const sequenciaVisualTarefas = [
  { id: "a-fazer", titulo: "A fazer", cor: "#5b7c99" },
  { id: "em-andamento", titulo: "Em andamento", cor: "#0e7c86" },
  { id: "concluidas", titulo: "Concluídas", cor: "#2f9e6b" }
];

const ROTULO_PRIORIDADE = { baixa: "Baixa", media: "Média", alta: "Alta" };

let tarefas = [];
let idEmEdicao = null;
let graficoPizza = null;
let quantitativoSituacoes = { "a-fazer": 0, "em-andamento": 0, "concluidas": 0 };

/* ===== Elementos ===== */
const form = document.getElementById("form-tarefa");
const campoTitulo = document.getElementById("titulo");
const campoDescricao = document.getElementById("descricao");
const campoPrioridade = document.getElementById("prioridade");
const campoPrazo = document.getElementById("prazo");
const botaoSalvar = document.getElementById("btn-salvar");
const botaoCancelar = document.getElementById("btn-cancelar");
const tituloForm = document.getElementById("titulo-form");
const msgErro = document.getElementById("erro-form");

/* ===== Persistência ===== */
function carregarTarefas() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_STORAGE));
    return Array.isArray(dados) ? dados : [];
  } catch (erro) {
    return [];
  }
}

function salvarTarefas() {
  try {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(tarefas));
  } catch (erro) {
    console.error("Não foi possível salvar no localStorage:", erro);
  }
}

/* ===== Utilitários ===== */
function gerarId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function formatarData(iso) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

function mostrarErro(texto) {
  msgErro.textContent = texto;
  msgErro.hidden = !texto;
}

/* ===== Cadastro e edição ===== */
form.addEventListener("submit", (evento) => {
  evento.preventDefault();

  const titulo = campoTitulo.value.trim();
  const descricao = campoDescricao.value.trim();
  const prioridade = campoPrioridade.value;
  const prazo = campoPrazo.value;

  if (!titulo || !descricao || !prioridade || !prazo) {
    mostrarErro("Preencha título, descrição, prioridade e prazo para salvar.");
    return;
  }
  mostrarErro("");

  if (idEmEdicao) {
    // Edição: preserva a situação atual da tarefa
    const tarefa = tarefas.find((t) => t.id === idEmEdicao);
    if (tarefa) Object.assign(tarefa, { titulo, descricao, prioridade, prazo });
    encerrarEdicao();
  } else {
    const registroTarefaKanban = {
      id: gerarId(),
      titulo,
      descricao,
      prioridade,
      prazo,
      situacao: "a-fazer"
    };
    tarefas.push(registroTarefaKanban);
    form.reset();
  }

  sincronizarEstadoQuadro();
});

function iniciarEdicao(id) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa) return;
  idEmEdicao = id;
  campoTitulo.value = tarefa.titulo;
  campoDescricao.value = tarefa.descricao;
  campoPrioridade.value = tarefa.prioridade;
  campoPrazo.value = tarefa.prazo;
  tituloForm.textContent = "Editar tarefa";
  botaoSalvar.textContent = "Salvar alterações";
  botaoCancelar.hidden = false;
  mostrarErro("");
  campoTitulo.focus();
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function encerrarEdicao() {
  idEmEdicao = null;
  form.reset();
  tituloForm.textContent = "Nova tarefa";
  botaoSalvar.textContent = "Adicionar tarefa";
  botaoCancelar.hidden = true;
  mostrarErro("");
}

botaoCancelar.addEventListener("click", encerrarEdicao);

/* ===== Exclusão ===== */
function excluirTarefa(id) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa) return;

  // Confirmação da remoção definitiva da atividade
  const confirmou = window.confirm(`Excluir a tarefa "${tarefa.titulo}"? Essa ação não pode ser desfeita.`);
  if (!confirmou) return;

  tarefas = tarefas.filter((t) => t.id !== id);
  if (idEmEdicao === id) encerrarEdicao();
  sincronizarEstadoQuadro();
}

/* ===== Movimentação ===== */
function moverTarefa(id, novaSituacao) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa || tarefa.situacao === novaSituacao) return;

  // Consolidação do estado visual das atividades
  tarefa.situacao = novaSituacao;
  sincronizarEstadoQuadro();
}

/* ===== Cartões ===== */
function criarCartao(tarefa) {
  const cartao = document.createElement("div");
  cartao.className = `cartao prio-${tarefa.prioridade}`;
  cartao.dataset.id = tarefa.id;

  const titulo = document.createElement("h3");
  titulo.textContent = tarefa.titulo;

  const descricao = document.createElement("p");
  descricao.textContent = tarefa.descricao;

  const meta = document.createElement("div");
  meta.className = "meta";
  const etiqueta = document.createElement("span");
  etiqueta.className = "etiqueta";
  etiqueta.textContent = `Prioridade ${ROTULO_PRIORIDADE[tarefa.prioridade].toLowerCase()}`;
  const prazo = document.createElement("span");
  prazo.className = "prazo";
  prazo.textContent = `Prazo: ${formatarData(tarefa.prazo)}`;
  meta.append(etiqueta, prazo);

  const acoes = document.createElement("div");
  acoes.className = "acoes";

  sequenciaVisualTarefas
    .filter((coluna) => coluna.id !== tarefa.situacao)
    .forEach((coluna) => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "acao mover";
      botao.textContent = `Mover para ${coluna.titulo}`;
      botao.addEventListener("click", () => moverTarefa(tarefa.id, coluna.id));
      acoes.appendChild(botao);
    });

  const editar = document.createElement("button");
  editar.type = "button";
  editar.className = "acao";
  editar.textContent = "Editar";
  editar.addEventListener("click", () => iniciarEdicao(tarefa.id));

  const excluir = document.createElement("button");
  excluir.type = "button";
  excluir.className = "acao excluir";
  excluir.textContent = "Excluir";
  excluir.addEventListener("click", () => excluirTarefa(tarefa.id));

  acoes.append(editar, excluir);
  cartao.append(titulo, descricao, meta, acoes);
  return cartao;
}

function renderizarQuadro() {
  sequenciaVisualTarefas.forEach((coluna) => {
    const lista = document.getElementById(`lista-${coluna.id}`);
    lista.replaceChildren();
    tarefas
      .filter((t) => t.situacao === coluna.id)
      .forEach((t) => lista.appendChild(criarCartao(t)));
  });
}

/* ===== Indicadores ===== */
function calcularIndicadores() {
  quantitativoSituacoes = { "a-fazer": 0, "em-andamento": 0, "concluidas": 0 };
  tarefas.forEach((t) => { quantitativoSituacoes[t.situacao] += 1; });
  sequenciaVisualTarefas.forEach((coluna) => {
    document.getElementById(`contador-${coluna.id}`).textContent = quantitativoSituacoes[coluna.id];
  });
}

/* ===== Gráfico de pizza (Chart.js) ===== */
function atualizarDistribuicaoKanban() {
  const canvas = document.getElementById("grafico-pizza");
  if (typeof Chart === "undefined") return;

  const total = Object.values(quantitativoSituacoes).reduce((a, b) => a + b, 0);
  const vazio = total === 0;

  // Sem tarefas: exibe um círculo neutro em vez de um gráfico em branco
  const rotulos = vazio ? ["Sem tarefas"] : sequenciaVisualTarefas.map((c) => c.titulo);
  const valores = vazio ? [1] : sequenciaVisualTarefas.map((c) => quantitativoSituacoes[c.id]);
  const cores = vazio ? ["#cfd8de"] : sequenciaVisualTarefas.map((c) => c.cor);

  if (!graficoPizza) {
    graficoPizza = new Chart(canvas, {
      type: "pie",
      data: { labels: rotulos, datasets: [{ data: valores, backgroundColor: cores, borderColor: "#fff", borderWidth: 3 }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { font: { family: "DM Sans", size: 13 }, padding: 14 } },
          tooltip: { enabled: !vazio }
        }
      }
    });
    graficoPizza.$vazio = vazio;
    return;
  }

  graficoPizza.data.labels = rotulos;
  graficoPizza.data.datasets[0].data = valores;
  graficoPizza.data.datasets[0].backgroundColor = cores;
  graficoPizza.options.plugins.tooltip.enabled = !vazio;
  graficoPizza.update();
}

/* ===== Sincronização geral ===== */
function sincronizarEstadoQuadro() {
  salvarTarefas();
  renderizarQuadro();
  calcularIndicadores();
  atualizarDistribuicaoKanban();
}

/* ===== Arrastar e soltar (SortableJS, opcional) ===== */
function iniciarArrastar() {
  if (typeof Sortable === "undefined") return;
  document.querySelectorAll(".lista").forEach((lista) => {
    new Sortable(lista, {
      group: "kanban",
      animation: 150,
      ghostClass: "sortable-ghost",
      chosenClass: "sortable-chosen",
      filter: "button",
      preventOnFilter: false,
      onEnd: (evento) => {
        moverTarefa(evento.item.dataset.id, evento.to.dataset.situacao);
        // Garante a reconstrução dos cartões mesmo quando a coluna não muda
        renderizarQuadro();
      }
    });
  });
}

/* ===== Inicialização ===== */
tarefas = carregarTarefas();
sincronizarEstadoQuadro();
iniciarArrastar();
