// 🌍 Inicializa o mapa
const map = L.map('map').setView([20, 0], 2);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

let veiculos = [];
let marcadores = [];

// 📍 Ícones padrão
const icones = {
  imprensa: new L.Icon({
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  }),
  "banco-de-imagens": new L.Icon({
    iconUrl:
      "data:image/svg+xml;base64," +
      btoa(`<?xml version="1.0" encoding="UTF-8"?>
        <svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">
          <path fill="#d73a3a" stroke="white" stroke-width="2" d="M12.5,0.5 C19.5,0.5 24.5,6 24.5,12.5 C24.5,23.5 12.5,40.5 12.5,40.5 C12.5,40.5 0.5,23.5 0.5,12.5 C0.5,6 5.5,0.5 12.5,0.5 Z"/>
          <circle cx="12.5" cy="13" r="5" fill="white"/>
        </svg>`),
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  })
};

const SHEETS_URL = 'https://opensheet.elk.sh/1BmUxF8V7qJoxU-D_Pa_7XyJou7TxpjBiTRe__Hc1U6Q/Sheet1';

// 📦 Carrega dados da planilha
window.addEventListener('DOMContentLoaded', async () => {
  await carregarDados();

  // Atualização automática a cada 60 segundos
  setInterval(async () => {
    await carregarDados(false);
  }, 60000);
});

async function carregarDados(ajustarVisao = true) {
  try {
    const res = await fetch(SHEETS_URL);
    const data = await res.json();

    veiculos = data
      .map(v => ({
        nome: (v.nome || "").trim(),
        site: (v.site || "").trim(),
        cidade: (v.cidade || "").trim(),
        tipo: (v.tipo || "imprensa").trim(),
        lat: normalizarCoordenada(v.lat),
        lng: normalizarCoordenada(v.lng)
      }))
      .filter(v =>
        v.nome &&
        v.site &&
        v.cidade &&
        Number.isFinite(v.lat) &&
        Number.isFinite(v.lng)
      );

    atualizarMapa(document.getElementById('categoriaMapa').value, ajustarVisao);
  } catch (err) {
    console.error("Erro ao carregar dados:", err);
  }
}

// 🔢 Corrige coordenadas
function normalizarCoordenada(valor) {
  if (typeof valor === "number") return valor;
  if (typeof valor !== "string") return NaN;

  let texto = valor.trim();

  // remove espaços
  texto = texto.replace(/\s+/g, "");

  // se vier no formato brasileiro com vírgula decimal
  if (texto.includes(",") && !texto.includes(".")) {
    texto = texto.replace(",", ".");
  }

  // se vier com pontos sobrando tipo 3.452.284.659.148.860
  const partes = texto.split(".");
  if (partes.length > 2) {
    texto = partes[0] + "." + partes.slice(1).join("");
  }

  return parseFloat(texto);
}

// 🗺️ Atualiza marcadores
function atualizarMapa(filtro = 'todos', ajustarVisao = false) {
  marcadores.forEach(m => map.removeLayer(m));
  marcadores = [];

  veiculos.forEach((v) => {
    if (filtro !== 'todos' && v.tipo !== filtro) return;

    const icone = icones[v.tipo] || icones.imprensa;
    const marcador = L.marker([v.lat, v.lng], { icon: icone }).addTo(map);

    marcador.bindPopup(`
      <strong>${escapeHtml(v.nome)}</strong><br>
      ${escapeHtml(v.cidade)}<br>
      <a href="${escapeAttr(v.site)}" target="_blank" rel="noopener noreferrer">${escapeHtml(v.site)}</a><br><br>
      <em>${v.tipo === 'banco-de-imagens' ? '📸 Banco de imagens público' : '📰 Veículo público de imprensa'}</em>
    `);

    marcador._dadosVeiculo = v;
    marcadores.push(marcador);
  });

  if (ajustarVisao && marcadores.length > 0) {
    const grupo = L.featureGroup(marcadores);
    map.fitBounds(grupo.getBounds().pad(0.3));
  }
}

// 🔍 Busca interna
const campoPesquisa = document.getElementById('pesquisa');
const listaResultados = document.getElementById('resultados');

campoPesquisa.addEventListener('input', () => {
  const termo = campoPesquisa.value.trim().toLowerCase();
  const filtroAtual = document.getElementById('categoriaMapa').value;

  listaResultados.innerHTML = "";

  if (!termo) {
    listaResultados.style.display = "none";
    return;
  }

  const encontrados = veiculos.filter(v => {
    if (filtroAtual !== 'todos' && v.tipo !== filtroAtual) return false;

    return (
      v.nome.toLowerCase().includes(termo) ||
      v.cidade.toLowerCase().includes(termo)
    );
  });

  if (encontrados.length === 0) {
    listaResultados.style.display = "none";
    return;
  }

  encontrados.forEach(v => {
    const item = document.createElement('div');
    item.className = "resultado-item";
    item.textContent = `${v.nome} — ${v.cidade}`;

    item.onclick = () => {
      const marcador = marcadores.find(m =>
        m._dadosVeiculo &&
        m._dadosVeiculo.nome === v.nome &&
        m._dadosVeiculo.cidade === v.cidade &&
        m._dadosVeiculo.site === v.site
      );

      if (marcador) {
        map.setView([v.lat, v.lng], 6);
        marcador.openPopup();
      }

      listaResultados.style.display = "none";
    };

    listaResultados.appendChild(item);
  });

  listaResultados.style.display = "block";
});

// 🧭 Mostrar todos
document.getElementById('mostrarTodos').addEventListener('click', () => {
  if (marcadores.length > 0) {
    const grupo = L.featureGroup(marcadores);
    map.fitBounds(grupo.getBounds().pad(0.3));
  }
});

// 🌙 Tema escuro
const darkToggle = document.getElementById('modoEscuro');

darkToggle.addEventListener('change', () => {
  document.body.classList.toggle('dark-mode', darkToggle.checked);
});

// 🔒 Proteções básicas de HTML
function escapeHtml(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function escapeAttr(texto) {
  return escapeHtml(texto);
}
