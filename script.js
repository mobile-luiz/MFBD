// CONFIGURAÇÃO - URL do Google Apps Script
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwD5F3BnTwm5YSgp_g8Ejofauy44khR0vJAQZGE_n0pMaVXO1RDCK6e580NbfpwOxGd/exec';

// Configuração de usuários
let usuarios = [
    {
        id: 1,
        nome: 'Administrador',
        email: 'admin@pricingpro.com',
        senha: 'admin123',
        perfil: 'admin',
        status: 'active'
    },
    {
        id: 2,
        nome: 'João Silva',
        email: 'joao@pricingpro.com',
        senha: 'joao123',
        perfil: 'profissional',
        status: 'active'
    },
    {
        id: 3,
        nome: 'Maria Santos',
        email: 'maria@pricingpro.com',
        senha: 'maria123',
        perfil: 'basico',
        status: 'active'
    }
];

let usuarioAtual = null;

// Dados de custos (editáveis)
let dadosCustos = {
    estag: { nome: 'Estagiário', remuneracao: 2500, horas: 160, overhead: 15 },
    jr: { nome: 'Júnior', remuneracao: 4000, horas: 160, overhead: 15 },
    pl: { nome: 'Pleno', remuneracao: 6500, horas: 160, overhead: 15 },
    sr: { nome: 'Sênior', remuneracao: 9500, horas: 160, overhead: 15 },
    coord: { nome: 'Coordenador', remuneracao: 13000, horas: 160, overhead: 15 },
    socio: { nome: 'Sócio', remuneracao: 20000, horas: 160, overhead: 15 }
};

let historico = [];

// ============================================
// FUNÇÕES DE AUTENTICAÇÃO
// ============================================

/**
 * Verifica se usuário está logado ao carregar a página
 */
window.onload = function() {
    verificarLoginSalvo();
};

/**
 * Verifica se existe login salvo
 */
function verificarLoginSalvo() {
    const loginSalvo = localStorage.getItem('pricingpro_login');
    if (loginSalvo) {
        try {
            const dados = JSON.parse(loginSalvo);
            const usuario = usuarios.find(u => u.email === dados.email && u.status === 'active');
            if (usuario && dados.token === btoa(usuario.email + ':' + usuario.senha)) {
                realizarLogin(usuario);
                return;
            }
        } catch (e) {
            localStorage.removeItem('pricingpro_login');
        }
    }
    
    // Mostrar tela de login
    document.getElementById('loginContainer').style.display = 'flex';
    document.getElementById('appWrapper').style.display = 'none';
}

/**
 * Função de login
 */
function fazerLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const senha = document.getElementById('loginSenha').value;
    const lembrar = document.getElementById('lembrarLogin').checked;
    
    if (!email || !senha) {
        showToast('Erro', 'Preencha email e senha', 'error');
        return;
    }
    
    // Buscar usuário
    const usuario = usuarios.find(u => u.email === email && u.status === 'active');
    
    if (!usuario || usuario.senha !== senha) {
        showToast('Erro', 'Email ou senha inválidos', 'error');
        return;
    }
    
    // Salvar login se "lembrar-me" estiver marcado
    if (lembrar) {
        const token = btoa(usuario.email + ':' + usuario.senha);
        localStorage.setItem('pricingpro_login', JSON.stringify({
            email: usuario.email,
            token: token,
            timestamp: new Date().getTime()
        }));
    }
    
    realizarLogin(usuario);
}

/**
 * Processa o login do usuário
 */
function realizarLogin(usuario) {
    usuarioAtual = usuario;
    
    // Atualizar informações do usuário no header
    document.getElementById('userName').textContent = usuario.nome;
    document.getElementById('userPerfil').textContent = 
        usuario.perfil === 'admin' ? 'Administrador' : 
        usuario.perfil === 'profissional' ? 'Profissional' : 'Básico';
    
    const iniciais = usuario.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('userAvatar').textContent = iniciais;
    
    // Esconder login e mostrar app
    document.getElementById('loginContainer').style.display = 'none';
    document.getElementById('appWrapper').style.display = 'block';
    
    // Inicializar sistema
    atualizarTabelaCustos();
    adicionarPerfil();
    carregarHistorico();
    
    showToast('Bem-vindo!', `Olá, ${usuario.nome}!`, 'success');
}

/**
 * Logout
 */
function fazerLogout() {
    localStorage.removeItem('pricingpro_login');
    usuarioAtual = null;
    document.getElementById('loginContainer').style.display = 'flex';
    document.getElementById('appWrapper').style.display = 'none';
    
    // Limpar campos de login
    document.getElementById('loginSenha').value = '';
    
    showToast('Até logo!', 'Você saiu do sistema', 'info');
}

/**
 * Recuperação de senha
 */
function recuperarSenha() {
    const email = document.getElementById('loginEmail').value;
    if (!email) {
        showToast('Atenção', 'Digite seu email primeiro', 'warning');
        return;
    }
    
    const usuario = usuarios.find(u => u.email === email);
    if (usuario) {
        showToast('Recuperação de Senha', `Sua senha é: ${usuario.senha}`, 'info');
    } else {
        showToast('Erro', 'Email não encontrado', 'error');
    }
}

// ============================================
// GERENCIAMENTO DE USUÁRIOS (ADMIN)
// ============================================

/**
 * Abrir modal de usuários (apenas admin)
 */
function abrirModalUsuarios() {
    if (!usuarioAtual || usuarioAtual.perfil !== 'admin') {
        showToast('Acesso Negado', 'Apenas administradores podem gerenciar usuários', 'error');
        return;
    }
    
    const modal = document.getElementById('modalUsuarios');
    const container = document.getElementById('usersGrid');
    
    // Limpar container (manter cabeçalho)
    while (container.children.length > 1) {
        container.removeChild(container.lastChild);
    }
    
    // Adicionar linhas de usuários
    usuarios.forEach(usuario => {
        if (usuario.id) { // Ignorar se for o cabeçalho
            const row = document.createElement('div');
            row.className = 'user-row';
            row.id = `user-row-${usuario.id}`;
            row.innerHTML = `
                <input type="text" class="user-nome" value="${usuario.nome}" placeholder="Nome">
                <input type="email" class="user-email" value="${usuario.email}" placeholder="Email">
                <input type="text" class="user-senha" value="${usuario.senha}" placeholder="Senha">
                <select class="user-perfil">
                    <option value="admin" ${usuario.perfil === 'admin' ? 'selected' : ''}>Admin</option>
                    <option value="profissional" ${usuario.perfil === 'profissional' ? 'selected' : ''}>Profissional</option>
                    <option value="basico" ${usuario.perfil === 'basico' ? 'selected' : ''}>Básico</option>
                </select>
                <select class="user-status">
                    <option value="active" ${usuario.status === 'active' ? 'selected' : ''}>Ativo</option>
                    <option value="inactive" ${usuario.status === 'inactive' ? 'selected' : ''}>Inativo</option>
                </select>
                <button class="btn-icon delete" onclick="removerUsuario(this, ${usuario.id})">🗑️</button>
            `;
            container.appendChild(row);
        }
    });
    
    modal.classList.add('active');
}

/**
 * Fechar modal de usuários
 */
function fecharModalUsuarios() {
    document.getElementById('modalUsuarios').classList.remove('active');
}

/**
 * Adicionar novo usuário
 */
function adicionarUsuario() {
    const container = document.getElementById('usersGrid');
    const novoId = Math.max(...usuarios.map(u => u.id), 0) + 1;
    
    const row = document.createElement('div');
    row.className = 'user-row';
    row.innerHTML = `
        <input type="text" class="user-nome" value="Novo Usuário" placeholder="Nome">
        <input type="email" class="user-email" value="usuario@email.com" placeholder="Email">
        <input type="text" class="user-senha" value="senha123" placeholder="Senha">
        <select class="user-perfil">
            <option value="basico">Básico</option>
            <option value="profissional">Profissional</option>
            <option value="admin">Admin</option>
        </select>
        <select class="user-status">
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
        </select>
        <button class="btn-icon delete" onclick="removerUsuario(this, ${novoId})">🗑️</button>
    `;
    container.appendChild(row);
}

/**
 * Remover usuário
 */
function removerUsuario(botao, id) {
    if (usuarios.length <= 1) {
        showToast('Erro', 'Mantenha pelo menos um usuário', 'error');
        return;
    }
    
    if (id === 1) {
        showToast('Erro', 'Não é possível remover o administrador principal', 'error');
        return;
    }
    
    if (confirm('Tem certeza que deseja remover este usuário?')) {
        botao.closest('.user-row').remove();
        usuarios = usuarios.filter(u => u.id !== id);
    }
}

/**
 * Salvar alterações nos usuários
 */
function salvarUsuarios() {
    const novosUsuarios = [];
    let index = 1;
    
    document.querySelectorAll('#usersGrid .user-row:not(.header)').forEach(row => {
        const nomeInput = row.querySelector('.user-nome');
        const emailInput = row.querySelector('.user-email');
        const senhaInput = row.querySelector('.user-senha');
        const perfilSelect = row.querySelector('.user-perfil');
        const statusSelect = row.querySelector('.user-status');
        
        if (nomeInput && emailInput && senhaInput && perfilSelect && statusSelect) {
            const nome = nomeInput.value.trim();
            const email = emailInput.value.trim();
            const senha = senhaInput.value.trim();
            
            if (nome && email && senha) {
                novosUsuarios.push({
                    id: index++,
                    nome: nome,
                    email: email,
                    senha: senha,
                    perfil: perfilSelect.value,
                    status: statusSelect.value
                });
            }
        }
    });
    
    if (novosUsuarios.length === 0) {
        showToast('Erro', 'Adicione pelo menos um usuário válido', 'error');
        return;
    }
    
    usuarios = novosUsuarios;
    fecharModalUsuarios();
    showToast('Sucesso!', 'Usuários atualizados com sucesso', 'success');
}

// ============================================
// FUNÇÕES EXISTENTES (Toast, Loading, etc.)
// ============================================

// Toast notifications
function showToast(title, message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || '📌'}</div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 5000);
}

// Loading
function showLoading() {
    document.getElementById('loadingOverlay').classList.add('active');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('active');
}

// Navegação
function showTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    document.getElementById(tabId).classList.add('active');
    event.currentTarget.classList.add('active');
    
    if (tabId === 'tabelas') {
        atualizarTabelaCustos();
    } else if (tabId === 'historico') {
        carregarHistorico();
    }
}

// Perfis
function adicionarPerfil() {
    const container = document.getElementById('perfis-container');
    const div = document.createElement('div');
    div.className = 'perfil-row';
    div.innerHTML = `
        <select class="perfil-nome">
            ${Object.entries(dadosCustos).map(([key, dados]) => 
                `<option value="${key}">${dados.nome}</option>`
            ).join('')}
        </select>
        <input type="number" class="perfil-horas" placeholder="Horas" min="0" step="1" value="40">
        <button class="btn-icon delete" onclick="removerPerfil(this)">🗑️</button>
    `;
    container.appendChild(div);
}

function removerPerfil(botao) {
    if (document.querySelectorAll('.perfil-row').length > 1) {
        botao.closest('.perfil-row').remove();
    }
}

// Modal de Edição de Custos
function abrirModalEdicao() {
    const modal = document.getElementById('modalEdicao');
    const container = document.getElementById('edit-grid-container');
    
    // Limpar container (manter cabeçalho)
    while (container.children.length > 1) {
        container.removeChild(container.lastChild);
    }
    
    // Adicionar linhas de edição
    for (let [key, dados] of Object.entries(dadosCustos)) {
        const row = document.createElement('div');
        row.className = 'edit-row';
        row.id = `edit-row-${key}`;
        row.innerHTML = `
            <input type="text" class="perfil-chave" value="${key}" hidden>
            <input type="text" class="perfil-nome-input" value="${dados.nome}" placeholder="Nome">
            <input type="number" class="perfil-remuneracao" value="${dados.remuneracao}" step="100" min="0">
            <input type="number" class="perfil-horas-input" value="${dados.horas}" step="10" min="1">
            <input type="number" class="perfil-overhead" value="${dados.overhead}" step="5" min="0">
            <button class="btn-icon delete" onclick="removerPerfilEdicao(this)">🗑️</button>
        `;
        container.appendChild(row);
    }
    
    // Botão para adicionar novo perfil
    const btnAdicionar = document.createElement('button');
    btnAdicionar.className = 'btn btn-success';
    btnAdicionar.style.marginTop = '15px';
    btnAdicionar.innerHTML = '<span>➕</span> Adicionar Novo Perfil';
    btnAdicionar.onclick = adicionarPerfilEdicao;
    container.appendChild(btnAdicionar);
    
    modal.classList.add('active');
}

function fecharModalEdicao() {
    document.getElementById('modalEdicao').classList.remove('active');
}

function adicionarPerfilEdicao() {
    const container = document.getElementById('edit-grid-container');
    const row = document.createElement('div');
    row.className = 'edit-row';
    row.innerHTML = `
        <input type="text" class="perfil-nome-input" value="Novo Perfil" placeholder="Nome">
        <input type="number" class="perfil-remuneracao" value="5000" step="100" min="0">
        <input type="number" class="perfil-horas-input" value="160" step="10" min="1">
        <input type="number" class="perfil-overhead" value="15" step="5" min="0">
        <button class="btn-icon delete" onclick="removerPerfilEdicao(this)">🗑️</button>
    `;
    container.insertBefore(row, container.lastElementChild);
}

function removerPerfilEdicao(botao) {
    if (document.querySelectorAll('#edit-grid-container .edit-row').length > 1) {
        botao.closest('.edit-row').remove();
    } else {
        showToast('Atenção', 'Mantenha pelo menos um perfil', 'warning');
    }
}

function salvarEdicoesCustos() {
    const novosDados = {};
    let index = 0;
    
    document.querySelectorAll('#edit-grid-container .edit-row:not(.header)').forEach(row => {
        if (row.querySelector('.btn-success')) return; // Ignorar botão
        
        const nomeInput = row.querySelector('.perfil-nome-input');
        const remuneracaoInput = row.querySelector('.perfil-remuneracao');
        const horasInput = row.querySelector('.perfil-horas-input');
        const overheadInput = row.querySelector('.perfil-overhead');
        
        if (nomeInput && remuneracaoInput && horasInput && overheadInput) {
            const nome = nomeInput.value.trim();
            if (nome) {
                const key = `perfil_${index}`;
                novosDados[key] = {
                    nome: nome,
                    remuneracao: parseFloat(remuneracaoInput.value) || 0,
                    horas: parseFloat(horasInput.value) || 160,
                    overhead: parseFloat(overheadInput.value) || 0
                };
                index++;
            }
        }
    });
    
    if (Object.keys(novosDados).length === 0) {
        showToast('Erro', 'Adicione pelo menos um perfil', 'error');
        return;
    }
    
    dadosCustos = novosDados;
    atualizarTabelaCustos();
    fecharModalEdicao();
    showToast('Sucesso!', 'Custos atualizados com sucesso', 'success');
    
    // Atualizar selects de perfil
    atualizarSelectsPerfil();
}

function atualizarSelectsPerfil() {
    const selects = document.querySelectorAll('.perfil-nome');
    const options = Object.entries(dadosCustos).map(([key, dados]) => 
        `<option value="${key}">${dados.nome}</option>`
    ).join('');
    
    selects.forEach(select => {
        const valorAtual = select.value;
        select.innerHTML = options;
        if (valorAtual && dadosCustos[valorAtual]) {
            select.value = valorAtual;
        }
    });
}

// Cálculos
function calcularPrecos() {
    const perfis = [];
    document.querySelectorAll('.perfil-row').forEach(row => {
        const perfil = row.querySelector('.perfil-nome').value;
        const horas = parseFloat(row.querySelector('.perfil-horas').value) || 0;
        if (horas > 0 && dadosCustos[perfil]) {
            perfis.push({ perfil, horas });
        }
    });

    if (perfis.length === 0) {
        showToast('Atenção', 'Adicione pelo menos um perfil com horas > 0', 'warning');
        return;
    }

    // Calcular custo
    let custoTotal = 0;
    let custosDetalhados = [];
    
    perfis.forEach(item => {
        const dados = dadosCustos[item.perfil];
        const custoHora = dados.remuneracao / dados.horas + dados.overhead;
        const custoPerfil = custoHora * item.horas;
        custoTotal += custoPerfil;
        custosDetalhados.push({
            perfil: dados.nome,
            horas: item.horas,
            custoHora: custoHora,
            total: custoPerfil
        });
    });

    // Buffers
    const complexidade = document.getElementById('complexidade').value;
    const urgencia = document.getElementById('urgencia').value;
    
    let bufferComplex = complexidade === 'baixa' ? 10 : complexidade === 'media' ? 20 : 30;
    let bufferUrgencia = urgencia === 'urgente' ? 20 : 0;

    // Preços
    const percentualImpostos = parseFloat(document.getElementById('percentual_impostos').value) || 11.33;
    const margemAlvo = 50;
    
    const precoPiso = custoTotal * 1.2;
    const precoAlvo = custoTotal * (1 + margemAlvo/100 + bufferComplex/100 + bufferUrgencia/100);
    const precoPremium = precoAlvo * 1.3;

    // Impostos e CS
    const impostos = precoAlvo * percentualImpostos / 100;
    const csPercentual = document.getElementById('aplica_cs').value === 'sim' ? 7.5 : 0;
    const cs = precoAlvo * csPercentual / 100;
    
    const margemValor = precoAlvo - custoTotal - impostos - cs;
    const margemPercent = (margemValor / precoAlvo) * 100;

    // Atualizar UI
    document.getElementById('preco-piso').innerHTML = `R$ ${formatarMoeda(precoPiso)}`;
    document.getElementById('preco-alvo').innerHTML = `R$ ${formatarMoeda(precoAlvo)}`;
    document.getElementById('preco-premium').innerHTML = `R$ ${formatarMoeda(precoPremium)}`;

    document.getElementById('output-custo').innerHTML = `R$ ${formatarMoeda(custoTotal)}`;
    document.getElementById('output-impostos').innerHTML = `R$ ${formatarMoeda(impostos)}`;
    document.getElementById('output-cs').innerHTML = `R$ ${formatarMoeda(cs)}`;
    document.getElementById('output-margem-pct').innerHTML = `${margemPercent.toFixed(1)}%`;
    document.getElementById('output-margem-valor').innerHTML = `R$ ${formatarMoeda(margemValor)}`;

    // Atualizar cálculo
    atualizarAbaCalculo(custosDetalhados, custoTotal, impostos, cs);

    // Alertas
    gerarAlertas(precoPiso, precoAlvo, margemPercent);

    // Condições comerciais
    atualizarCondicoesComerciais(precoAlvo);

    // Mostrar output
    document.querySelectorAll('.nav-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.nav-tab')[3].classList.add('active');
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById('output').classList.add('active');
}

function formatarMoeda(valor) {
    return valor.toFixed(2).replace('.', ',');
}

function atualizarAbaCalculo(custosDetalhados, custoTotal, impostos, cs) {
    const tbody = document.getElementById('custos-calculo-body');
    tbody.innerHTML = '';
    
    custosDetalhados.forEach(item => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${item.perfil}</td>
            <td>${item.horas}h</td>
            <td>R$ ${item.custoHora.toFixed(2)}</td>
            <td>R$ ${item.total.toFixed(2)}</td>
        `;
    });

    document.getElementById('custo-total').innerHTML = `R$ ${custoTotal.toFixed(2)}`;
    document.getElementById('custo-mo').innerHTML = `R$ ${custoTotal.toFixed(2)}`;
    document.getElementById('impostos-valor').innerHTML = `R$ ${impostos.toFixed(2)}`;
    document.getElementById('cs-valor').innerHTML = `R$ ${cs.toFixed(2)}`;
}

function atualizarCondicoesComerciais(precoAlvo) {
    const desconto = parseFloat(document.getElementById('desconto').value) || 0;
    const valorFinal = precoAlvo * (1 - desconto/100);
    document.getElementById('output-final').innerHTML = `R$ ${formatarMoeda(valorFinal)}`;
}

function gerarAlertas(precoPiso, precoAlvo, margemPercent) {
    const container = document.getElementById('alertas-container');
    container.innerHTML = '';
    
    if (precoAlvo < precoPiso) {
        container.innerHTML += '<div class="alert alert-danger"><span>⚠️</span> Abaixo do preço piso!</div>';
    }
    
    if (parseFloat(document.getElementById('desconto').value) > 15) {
        container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Desconto acima do limite (15%)</div>';
    }
    
    if (document.getElementById('risco_inadimplencia').value === 'alto') {
        container.innerHTML += '<div class="alert alert-danger"><span>⚠️</span> Alto risco de inadimplência - Considere entrada maior</div>';
    }
    
    if (margemPercent < 20) {
        container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Margem muito baixa (menos de 20%)</div>';
    }
    
    if (margemPercent > 70) {
        container.innerHTML += '<div class="alert alert-info"><span>💡</span> Margem alta - Verifique se o preço é competitivo</div>';
    }
}

// Função para limpar o formulário
function limparFormulario() {
    // Limpar campos de texto
    document.getElementById('cliente_nome').value = '';
    document.getElementById('segmento').value = '';
    document.getElementById('escopo').value = '';
    
    // Resetar selects para valores padrão
    document.getElementById('tipo_cliente').value = 'novo';
    document.getElementById('risco_inadimplencia').value = 'baixo';
    document.getElementById('complexidade').value = 'media';
    document.getElementById('urgencia').value = 'normal';
    document.getElementById('parceiro').value = 'nao';
    document.getElementById('aplica_cs').value = 'sim';
    
    // Resetar radio para hora
    document.getElementById('modelo_hora').checked = true;
    
    // Resetar números
    document.getElementById('risco_escopo').value = '20';
    document.getElementById('entrada').value = '0';
    document.getElementById('parcelas').value = '1';
    document.getElementById('desconto').value = '0';
    document.getElementById('parceiro_percent').value = '0';
    
    // Limpar perfis (manter apenas um)
    const perfisContainer = document.getElementById('perfis-container');
    perfisContainer.innerHTML = '';
    adicionarPerfil(); // Adiciona um perfil padrão
    
    // Limpar outputs
    document.getElementById('preco-piso').innerHTML = 'R$ 0';
    document.getElementById('preco-alvo').innerHTML = 'R$ 0';
    document.getElementById('preco-premium').innerHTML = 'R$ 0';
    document.getElementById('output-custo').innerHTML = 'R$ 0,00';
    document.getElementById('output-impostos').innerHTML = 'R$ 0,00';
    document.getElementById('output-cs').innerHTML = 'R$ 0,00';
    document.getElementById('output-margem-pct').innerHTML = '0%';
    document.getElementById('output-margem-valor').innerHTML = 'R$ 0,00';
    document.getElementById('output-final').innerHTML = 'R$ 0,00';
    
    // Limpar alertas
    document.getElementById('alertas-container').innerHTML = '';
    
    // Limpar cálculo
    document.getElementById('custos-calculo-body').innerHTML = '';
    document.getElementById('custo-total').innerHTML = 'R$ 0,00';
    document.getElementById('custo-mo').innerHTML = 'R$ 0,00';
    document.getElementById('impostos-valor').innerHTML = 'R$ 0,00';
    document.getElementById('cs-valor').innerHTML = 'R$ 0,00';
    
    showToast('Sucesso', 'Formulário limpo com sucesso!', 'success');
}

// Google Sheets Integration
async function salvarNoGoogleSheets() {
    if (!usuarioAtual) {
        showToast('Erro', 'Faça login para salvar', 'error');
        return;
    }
    
    const cliente = document.getElementById('cliente_nome').value;
    if (!cliente) {
        showToast('Erro', 'Preencha o nome do cliente', 'error');
        return;
    }

    // Coletar perfis
    const perfis = [];
    document.querySelectorAll('.perfil-row').forEach(row => {
        const perfil = row.querySelector('.perfil-nome').value;
        const horas = parseFloat(row.querySelector('.perfil-horas').value) || 0;
        if (horas > 0 && dadosCustos[perfil]) {
            perfis.push({ 
                perfil: dadosCustos[perfil].nome,
                horas: horas 
            });
        }
    });

    // Preparar dados
    const dadosParaEnviar = {
        timestamp: new Date().toLocaleString('pt-BR'),
        usuario: {
            id: usuarioAtual.id,
            nome: usuarioAtual.nome,
            email: usuarioAtual.email,
            perfil: usuarioAtual.perfil
        },
        input: {
            cliente: cliente,
            segmento: document.getElementById('segmento').value,
            tipo: document.getElementById('tipo_cliente').value,
            risco: document.getElementById('risco_inadimplencia').value,
            produto: document.getElementById('produto_servico').value,
            escopo: document.getElementById('escopo').value,
            complexidade: document.getElementById('complexidade').value,
            urgencia: document.getElementById('urgencia').value,
            modelo: document.querySelector('input[name="modelo_cobranca"]:checked').value,
            perfis: perfis,
            entrada: document.getElementById('entrada').value,
            parcelas: document.getElementById('parcelas').value,
            desconto: document.getElementById('desconto').value,
            parceiro: document.getElementById('parceiro').value,
            parceiroPercent: document.getElementById('parceiro_percent').value,
            cs: document.getElementById('aplica_cs').value
        },
        precos: {
            piso: document.getElementById('preco-piso').innerHTML,
            alvo: document.getElementById('preco-alvo').innerHTML,
            premium: document.getElementById('preco-premium').innerHTML,
            custo: document.getElementById('output-custo').innerHTML,
            margem: document.getElementById('output-margem-pct').innerHTML
        },
        alertas: document.getElementById('alertas-container').innerText
    };

    showLoading();

    try {
        const response = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(dadosParaEnviar)
        });

        showToast('Sucesso!', 'Dados salvos no Google Sheets', 'success');
        
        // Salvar no histórico local
        const itemHistorico = {
            data: new Date().toLocaleDateString('pt-BR'),
            hora: new Date().toLocaleTimeString('pt-BR'),
            cliente: cliente,
            usuario: usuarioAtual.nome,
            servico: document.getElementById('produto_servico').options[
                document.getElementById('produto_servico').selectedIndex
            ].text,
            preco: document.getElementById('preco-alvo').innerHTML,
            risco: document.getElementById('risco_inadimplencia').value
        };
        
        historico.unshift(itemHistorico);
        if (historico.length > 20) historico.pop();
        carregarHistorico();
        
        // Limpar formulário após salvar com sucesso
        limparFormulario();
        
    } catch (error) {
        console.error('Erro:', error);
        showToast('Erro', 'Falha ao salvar no Sheets', 'error');
    } finally {
        hideLoading();
    }
}

// Tabelas
function atualizarTabelaCustos() {
    const tbody = document.getElementById('tabela-custos');
    tbody.innerHTML = '';
    
    for (let [key, dados] of Object.entries(dadosCustos)) {
        const custoHora = dados.remuneracao / dados.horas + dados.overhead;
        const row = tbody.insertRow();
        row.innerHTML = `
            <td><strong>${dados.nome}</strong></td>
            <td>R$ ${dados.remuneracao.toFixed(2)}</td>
            <td>${dados.horas}h</td>
            <td>R$ ${dados.overhead.toFixed(2)}</td>
            <td class="custo-hora">R$ ${custoHora.toFixed(2)}</td>
        `;
    }
}

// Histórico
function carregarHistorico() {
    const container = document.getElementById('historico-lista');
    container.innerHTML = '';

    if (historico.length === 0) {
        container.innerHTML = '<div class="alert alert-info"><span>📭</span> Nenhuma simulação salva ainda</div>';
        return;
    }

    historico.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'historico-item';
        div.onclick = () => carregarSimulacaoHistorico(index);
        div.innerHTML = `
            <div class="historico-header">
                <span class="historico-cliente">${item.cliente}</span>
                <span class="historico-data">${item.data} ${item.hora || ''}</span>
            </div>
            <div class="historico-body">
                <span>${item.servico} - <small>${item.usuario || ''}</small></span>
                <span style="display: flex; align-items: center; gap: 10px;">
                    <span class="status-badge status-${item.risco}">${item.risco}</span>
                    <strong>${item.preco}</strong>
                </span>
            </div>
        `;
        container.appendChild(div);
    });
}

function carregarSimulacaoHistorico(index) {
    showToast('Info', 'Clique em "Salvar no Sheets" para exportar', 'info');
}

function limparHistorico() {
    if (confirm('Tem certeza que deseja limpar todo o histórico?')) {
        historico = [];
        carregarHistorico();
        showToast('Sucesso', 'Histórico limpo', 'success');
    }
}