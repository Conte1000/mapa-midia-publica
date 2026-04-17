// 🌍 Inicializa o mapa
const map = L.map('map').setView([20, 0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

let veiculos = [];
let marcadores = [];

// 📍 Ícones padrão com cores diferentes (sem depender de internet)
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

// 📦 Carrega dados salvos ou inicializa base
window.addEventListener('DOMContentLoaded', () => {
  fetch('https://opensheet.elk.sh/1BmUxF8V7qJoxU-D_Pa_7XyJou7TxpjBiTRe__Hc1U6Q/Sheet1')
    .then(res => res.json())
    .then(data => {
      veiculos = data.map(v => ({
        nome: v.nome,
        site: v.site,
        cidade: v.cidade,
        tipo: v.tipo || "imprensa",
        lat: parseFloat(v.lat),
        lng: parseFloat(v.lng)
      }));

      atualizarMapa();
    })
    .catch(err => {
      console.error("Erro ao carregar dados:", err);
      alert("Erro ao carregar dados da planilha.");
    });
});

// 💾 Salvar localmente
function salvar() {
  localStorage.setItem('veiculosMidia', JSON.stringify(veiculos));
}

// 🗺️ Atualiza marcadores
function atualizarMapa(filtro = 'todos') {
  marcadores.forEach(m => map.removeLayer(m));
  marcadores = [];

  veiculos.forEach((v, i) => {
    if (filtro !== 'todos' && v.tipo !== filtro) return;
    const icone = icones[v.tipo] || icones.imprensa;
    const m = L.marker([v.lat, v.lng], { icon: icone }).addTo(map);
    m.bindPopup(`
      <strong>${v.nome}</strong><br>
      ${v.cidade}<br>
      <a href="${v.site}" target="_blank">${v.site}</a><br><br>
      <em>${v.tipo === 'banco-de-imagens' ? '📸 Banco de imagens público' : '📰 Veículo público de imprensa'}</em><br><br>
      <button onclick="editar(${i})">✏️ Editar</button>
      <button onclick="remover(${i})">🗑️ Excluir</button>
    `);
    marcadores.push(m);
  });
}

// ➕ Adicionar novo item
document.getElementById('add').addEventListener('click', async () => {
  const nome = document.getElementById('nome').value.trim();
  const site = document.getElementById('site').value.trim();
  const query = document.getElementById('cidade').value.trim();
  const tipo = document.getElementById('tipo').value;

  if (!nome || !site || !query) {
    alert("Preencha todos os campos!");
    return;
  }

  try {
    const resp = await axios.get(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=pt&limit=8&q=${encodeURIComponent(query)}`
    );
    const lista = resp.data;
    if (!lista || lista.length === 0) {
      alert("Local não encontrado.");
      return;
    }

    if (lista.length === 1) {
      const data = lista[0];
      adicionarItemFinal(data, nome, site, query, tipo);
      return;
    }

    abrirGeoPicker(lista, data => adicionarItemFinal(data, nome, site, query, tipo));

  } catch {
    alert("Erro ao buscar localização.");
  }
});

function adicionarItemFinal(data, nome, site, query, tipo) {
  const { lat, lon, address } = data;
  const cidade = address.city || address.town || address.village || address.municipality || address.state || query;
  const pais = address.country || "";
  const coords = ajustarSeProximo(parseFloat(lat), parseFloat(lon));

  const novo = { nome, site, cidade: `${cidade}, ${pais}`, tipo, lat: coords.lat, lng: coords.lng };
  veiculos.push(novo);
  salvar();
  atualizarMapa(document.getElementById('categoriaMapa').value);
  limparCampos();
}

function limparCampos() {
  document.getElementById('nome').value = '';
  document.getElementById('site').value = '';
  document.getElementById('cidade').value = '';
}

// ✏️ Editar / 🗑️ Remover
function editar(i) {
  const v = veiculos[i];
  const n1 = prompt("Novo nome:", v.nome); if (n1 === null) return;
  const n2 = prompt("Novo site:", v.site); if (n2 === null) return;
  const n3 = prompt("Nova cidade:", v.cidade); if (n3 === null) return;
  Object.assign(v, { nome: n1, site: n2, cidade: n3 });
  salvar(); atualizarMapa(document.getElementById('categoriaMapa').value);
}
function remover(i) {
  if (confirm(`Remover "${veiculos[i].nome}"?`)) {
    veiculos.splice(i, 1); salvar(); atualizarMapa(document.getElementById('categoriaMapa').value);
  }
}

// 🔍 Busca interna
const campoPesquisa = document.getElementById('pesquisa');
const lista = document.getElementById('resultados');
campoPesquisa.addEventListener('input', () => {
  const termo = campoPesquisa.value.trim().toLowerCase();
  lista.innerHTML = "";
  if (!termo) { lista.style.display = "none"; return; }

  const encontrados = veiculos
    .map((v, i) => ({ ...v, i }))
    .filter(v => v.nome.toLowerCase().includes(termo) || v.cidade.toLowerCase().includes(termo));

  if (encontrados.length === 0) { lista.style.display = "none"; return; }

  encontrados.forEach(v => {
    const item = document.createElement('div');
    item.className = "resultado-item";
    item.textContent = `${v.nome} — ${v.cidade}`;
    item.onclick = () => {
      map.setView([v.lat, v.lng], 6);
      marcadores[v.i].openPopup();
      lista.style.display = "none";
    };
    lista.appendChild(item);
  });
  lista.style.display = "block";
});

// 🧭 Mostrar todos
document.getElementById('mostrarTodos').onclick = () => {
  if (marcadores.length > 0) {
    const g = L.featureGroup(marcadores);
    map.fitBounds(g.getBounds().pad(0.3));
  }
};

// 💾 Exportar / Importar / Limpar
document.getElementById('export').onclick = () => {
  const blob = new Blob([JSON.stringify(veiculos, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = "veiculos_midia_publica.json";
  a.click();
  URL.revokeObjectURL(url);
};

document.getElementById('importBtn').onclick = () => document.getElementById('import').click();
document.getElementById('import').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (Array.isArray(data)) {
        veiculos = data;
        salvar(); atualizarMapa();
        alert("✅ Lista importada!");
      } else alert("Arquivo inválido.");
    } catch { alert("Erro ao ler o arquivo."); }
  };
  r.readAsText(f);
};

document.getElementById('limpar').onclick = () => {
  if (confirm("Apagar todos os registros?")) {
    veiculos = [];
    localStorage.removeItem('veiculosMidia');
    atualizarMapa();
  }
};

// 🗺️ Modal de seleção (GeoPicker)
const geoPicker = document.getElementById('geoPicker');
const geoLista = document.getElementById('geoLista');
document.getElementById('fecharPicker').onclick = () => geoPicker.classList.remove('visible');

function abrirGeoPicker(resultados, onChoose) {
  geoLista.innerHTML = "";
  resultados.forEach(r => {
    const city = r.address.city || r.address.town || r.address.village || "";
    const country = r.address.country || "";
    const region = r.address.state || r.address.region || "";
    const item = document.createElement('div');
    item.className = 'geoItem';
    item.innerHTML = `
      <div class="geoName">${city || r.display_name.split(',')[0]}</div>
      <div class="geoInfo">${region ? region + " — " : ""}${country}</div>
      <div class="geoInfo" style="opacity:.8;">${r.display_name}</div>
    `;
    item.onclick = () => {
      geoPicker.classList.remove('visible');
      onChoose(r);
    };
    geoLista.appendChild(item);
  });
  geoPicker.classList.add('visible');
}

// 🚫 Evita sobreposição de marcadores
function ajustarSeProximo(lat, lng) {
  const RAIO_MIN_KM = 1;
  const DESLOC_KM = 5;
  for (const v of veiculos) {
    if (distanciaKm(lat, lng, v.lat, v.lng) < RAIO_MIN_KM) {
      return deslocar(lat, lng, DESLOC_KM);
    }
  }
  return { lat, lng };
}

function deslocar(lat, lng, km) {
  const r = km / 111;
  const ang = Math.random() * 2 * Math.PI;
  return {
    lat: lat + Math.sin(ang) * r,
    lng: lng + Math.cos(ang) * r / Math.cos(lat * Math.PI / 180)
  };
}

function distanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 🌙 Tema escuro - interruptor
const darkToggle = document.getElementById('modoEscuro');
darkToggle.addEventListener('change', () => {
  document.body.classList.toggle('dark-mode', darkToggle.checked);
});

// 🌎 Dados iniciais
function dadosIniciais() {
  return [
    { nome: "BBC", site: "https://www.bbc.com", cidade: "Londres, Reino Unido", tipo: "imprensa", lat: 51.509865, lng: -0.118092 },
    { nome: "NHK", site: "https://www.nhk.or.jp", cidade: "Tóquio, Japão", tipo: "imprensa", lat: 35.6895, lng: 139.6917 },
    { nome: "EBC", site: "https://www.ebc.com.br", cidade: "Brasília, Brasil", tipo: "imprensa", lat: -15.793889, lng: -47.882778 },
    { nome: "Deutsche Welle", site: "https://www.dw.com", cidade: "Bonn, Alemanha", tipo: "imprensa", lat: 50.7333, lng: 7.1 },
    { nome: "Library of Congress", site: "https://www.loc.gov/pictures/", cidade: "Washington, EUA", tipo: "banco-de-imagens", lat: 38.8887, lng: -77.0047 },
    { nome: "Gallica (BNF)", site: "https://gallica.bnf.fr", cidade: "Paris, França", tipo: "banco-de-imagens", lat: 48.8339, lng: 2.375 },
    { nome: "Brasiliana Fotográfica", site: "https://brasilianafotografica.bn.gov.br", cidade: "Rio de Janeiro, Brasil", tipo: "banco-de-imagens", lat: -22.9083, lng: -43.1964 },
    { nome: "Europeana", site: "https://www.europeana.eu", cidade: "Haia, Países Baixos", tipo: "banco-de-imagens", lat: 52.0705, lng: 4.3007 },
    { nome: "British Library Images", site: "https://imagesonline.bl.uk", cidade: "Londres, Reino Unido", tipo: "banco-de-imagens", lat: 51.5299, lng: -0.1278 },
    { nome: "National Diet Library", site: "https://dl.ndl.go.jp", cidade: "Tóquio, Japão", tipo: "banco-de-imagens", lat: 35.6917, lng: 139.765 },
    { nome: "Deutsche Digitale Bibliothek", site: "https://www.deutsche-digitale-bibliothek.de", cidade: "Berlim, Alemanha", tipo: "banco-de-imagens", lat: 52.5200, lng: 13.4050 },
    { nome: "Archivo Fotográfico Nacional", site: "https://www.archivonacional.cl/", cidade: "Santiago, Chile", tipo: "banco-de-imagens", lat: -33.4489, lng: -70.6693 }
  ];
}