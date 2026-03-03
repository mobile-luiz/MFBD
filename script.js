// ============================================
// MFBD - ORÇAMENTOS INTELIGENTES
// Versão: 5.0.0
// ============================================

// ============================================
// CONFIGURAÇÃO GLOBAL
// ============================================
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxq9_2KoJg5Hft3smgyAlBqoo2jbXvbpGflxDc8dnN3LMTUTaYtOOLS9EXVZKDPnmLT/exec';

// Estado Global da Aplicação
let state = {
    usuarios: [
        { id: 1, nome: 'Administrador', email: 'admin@mfbd.com', senha: 'admin123', perfil: 'admin', status: 'active' },
        { id: 2, nome: 'João Silva', email: 'joao@mfbd.com', senha: 'joao123', perfil: 'profissional', status: 'active' },
        { id: 3, nome: 'Maria Santos', email: 'maria@mfbd.com', senha: 'maria123', perfil: 'basico', status: 'active' }
    ],
    usuarioAtual: {
        id: 1,
        nome: 'Administrador',
        email: 'admin@mfbd.com',
        perfil: 'admin',
        status: 'active'
    },
    custos: {
        estag: { nome: 'Estagiário', remuneracao: 2500, horas: 160, overhead: 15 },
        jr: { nome: 'Júnior', remuneracao: 4000, horas: 160, overhead: 15 },
        pl: { nome: 'Pleno', remuneracao: 6500, horas: 160, overhead: 15 },
        sr: { nome: 'Sênior', remuneracao: 9500, horas: 160, overhead: 15 },
        coord: { nome: 'Coordenador', remuneracao: 13000, horas: 160, overhead: 15 },
        socio: { nome: 'Sócio', remuneracao: 20000, horas: 160, overhead: 15 }
    },
    margens: {
        hora: { min: 50, max: 60, atual: 55 },
        fechado: { min: 40, max: 55, atual: 47.5 },
        retainer: { min: 45, max: 60, atual: 52.5 },
        exito: { min: 30, max: 100, atual: 40 },
        hibrido: { min: 35, max: 55, atual: 45 }
    },
    parametros: {
        impostos: 11.33,
        cs: 7.5,
        taxaParcelamento: 1.5,
        buffers: {
            baixa: 10,
            media: 20,
            alta: 30,
            normal: 0,
            urgente: 20
        }
    },
    historico: [],
    backup: {
        ultimoBackup: null,
        backups: [],
        config: { intervalo: 5, maxBackups: 10 }
    },
    config: {
        versao: '5.0.0',
        tema: 'light',
        timeoutSessao: 30, // minutos
        alertas: true
    }
};

// ============================================
// SISTEMA DE LOGS
// ============================================
const Logger = {
    levels: { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 },
    logs: [],
    maxLogs: 1000,
    
    log(level, message, data = {}) {
        const entry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            data,
            user: state.usuarioAtual?.nome,
            url: window.location.href,
            userAgent: navigator.userAgent
        };
        
        this.logs.unshift(entry);
        if (this.logs.length > this.maxLogs) this.logs.pop();
        
        // Salvar no localStorage
        try {
            localStorage.setItem('mfbd_logs', JSON.stringify(this.logs.slice(0, 100)));
        } catch (e) {}
        
        // Console com cores
        const colors = { ERROR: 'red', WARN: 'orange', INFO: 'blue', DEBUG: 'gray' };
        console.log(`%c[${level}] ${message}`, `color: ${colors[level]}; font-weight: bold`, data);
    },
    
    debug: function(msg, data) { this.log('DEBUG', msg, data); },
    info: function(msg, data) { this.log('INFO', msg, data); },
    warn: function(msg, data) { this.log('WARN', msg, data); },
    error: function(msg, data) { this.log('ERROR', msg, data); }
};

// ============================================
// GERENCIAMENTO DE SESSÃO
// ============================================
const Sessao = {
    timeout: 30,
    timer: null,
    ultimaAtividade: Date.now(),
    
    iniciar() {
        document.addEventListener('mousemove', () => this.reset());
        document.addEventListener('keypress', () => this.reset());
        document.addEventListener('click', () => this.reset());
        this.reset();
    },
    
    reset() {
        this.ultimaAtividade = Date.now();
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => this.expirar(), this.timeout * 60000);
    },
    
    expirar() {
        if (state.usuarioAtual.perfil !== 'admin') {
            showToast('⏰ Sessão expirada', 'Faça login novamente', 'warning');
            bloquearInterface();
        }
    }
};

// ============================================
// BACKUP AUTOMÁTICO
// ============================================
const Backup = {
    iniciar() {
        setInterval(() => this.realizarBackup(), state.backup.config.intervalo * 60000);
    },
    
    realizarBackup() {
        const backup = {
            timestamp: new Date(),
            state: JSON.parse(JSON.stringify(state)),
            usuario: state.usuarioAtual
        };
        
        state.backup.backups.unshift(backup);
        if (state.backup.backups.length > state.backup.config.maxBackups) {
            state.backup.backups.pop();
        }
        
        try {
            localStorage.setItem('mfbd_backups', JSON.stringify(state.backup));
        } catch (e) {}
        
        Logger.info('Backup automático realizado', { timestamp: backup.timestamp });
    },
    
    restaurar(index = 0) {
        if (state.backup.backups[index]) {
            const backup = state.backup.backups[index];
            if (confirm(`Restaurar backup de ${new Date(backup.timestamp).toLocaleString()}?`)) {
                state = backup.state;
                atualizarTudo();
                showToast('✅ Backup restaurado', 'Dados recuperados com sucesso', 'success');
            }
        }
    }
};

// ============================================
// INICIALIZAÇÃO
// ============================================
window.onload = function() {
    Logger.info('Sistema inicializando');
    inicializarSistema();
    carregarEstadoSalvo();
    carregarBackups();
    atualizarInterfaceUsuario();
    adicionarPerfil();
    atualizarTabelas();
    carregarHistorico();
    Sessao.iniciar();
    Backup.iniciar();
    showToast('Bem-vindo!', 'Sistema MFBD carregado com sucesso!', 'success');
};

function inicializarSistema() {
    const user = state.usuarioAtual;
    document.getElementById('userName').textContent = user.nome;
    document.getElementById('userPerfil').textContent = 
        user.perfil === 'admin' ? 'Administrador' : 
        user.perfil === 'profissional' ? 'Profissional' : 'Básico';
    
    const iniciais = user.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('userAvatar').textContent = iniciais;
}

function carregarEstadoSalvo() {
    try {
        const saved = localStorage.getItem('mfbd_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            state.custos = parsed.custos || state.custos;
            state.margens = parsed.margens || state.margens;
            state.parametros = parsed.parametros || state.parametros;
            state.historico = parsed.historico || [];
            Logger.info('Estado carregado do localStorage');
        }
    } catch (e) {
        Logger.warn('Erro ao carregar estado salvo', e);
    }
}

function carregarBackups() {
    try {
        const saved = localStorage.getItem('mfbd_backups');
        if (saved) {
            state.backup = JSON.parse(saved);
        }
    } catch (e) {
        Logger.warn('Erro ao carregar backups', e);
    }
}

function salvarEstado() {
    try {
        localStorage.setItem('mfbd_state', JSON.stringify({
            custos: state.custos,
            margens: state.margens,
            parametros: state.parametros,
            historico: state.historico
        }));
        Logger.debug('Estado salvo no localStorage');
    } catch (e) {
        Logger.warn('Erro ao salvar estado', e);
    }
}

function atualizarTudo() {
    atualizarInterfaceUsuario();
    atualizarTabelas();
    atualizarSelectsPerfil();
    carregarHistorico();
    Logger.info('Interface atualizada completamente');
}

function bloquearInterface() {
    document.getElementById('appWrapper').style.opacity = '0.5';
    document.getElementById('appWrapper').style.pointerEvents = 'none';
    showToast('🔒 Sessão bloqueada', 'Recarregue a página para continuar', 'warning');
}

// ============================================
// UTILITÁRIOS
// ============================================
function showToast(title, message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || '📌'}</div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
    `;
    
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
}

function showLoading() {
    document.getElementById('loadingOverlay').classList.add('active');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('active');
}

function formatarMoeda(valor) {
    return valor.toFixed(2).replace('.', ',');
}

function formatarPercentual(valor) {
    return valor.toFixed(1).replace('.', ',') + '%';
}

function showTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(tab => tab.classList.remove('active'));
    
    document.getElementById(tabId).classList.add('active');
    event.currentTarget.classList.add('active');
    
    if (tabId === 'tabelas') atualizarTabelas();
    else if (tabId === 'historico') carregarHistorico();
    
    Logger.debug(`Aba alterada: ${tabId}`);
}

// ============================================
// GERENCIAMENTO DE USUÁRIOS
// ============================================
function abrirModalUsuarios() {
    if (state.usuarioAtual.perfil !== 'admin') {
        showToast('Acesso Negado', 'Apenas administradores podem gerenciar usuários', 'error');
        return;
    }
    
    const modal = document.getElementById('modalUsuarios');
    const container = document.getElementById('usersGrid');
    
    while (container.children.length > 1) {
        container.removeChild(container.lastChild);
    }
    
    state.usuarios.forEach(usuario => {
        const row = document.createElement('div');
        row.className = 'user-row';
        row.innerHTML = `
            <input type="text" class="user-nome" value="${usuario.nome}" placeholder="Nome">
            <input type="email" class="user-email" value="${usuario.email}" placeholder="Email">
            <input type="password" class="user-senha" value="${usuario.senha}" placeholder="Senha">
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
    });
    
    modal.classList.add('active');
    Logger.info('Modal de usuários aberto');
}

function fecharModalUsuarios() {
    document.getElementById('modalUsuarios').classList.remove('active');
}

function adicionarUsuario() {
    const container = document.getElementById('usersGrid');
    const novoId = Math.max(...state.usuarios.map(u => u.id), 0) + 1;
    
    const row = document.createElement('div');
    row.className = 'user-row';
    row.innerHTML = `
        <input type="text" class="user-nome" value="Novo Usuário" placeholder="Nome">
        <input type="email" class="user-email" value="usuario@email.com" placeholder="Email">
        <input type="password" class="user-senha" value="senha123" placeholder="Senha">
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

function removerUsuario(botao, id) {
    if (state.usuarios.length <= 1) {
        showToast('Erro', 'Mantenha pelo menos um usuário', 'error');
        return;
    }
    
    if (id === 1) {
        showToast('Erro', 'Não é possível remover o administrador principal', 'error');
        return;
    }
    
    if (confirm('Tem certeza que deseja remover este usuário?')) {
        botao.closest('.user-row').remove();
        state.usuarios = state.usuarios.filter(u => u.id !== id);
        Logger.info(`Usuário ${id} removido`);
    }
}

function salvarUsuarios() {
    const novosUsuarios = [];
    let index = 1;
    
    document.querySelectorAll('#usersGrid .user-row:not(.header)').forEach(row => {
        const nome = row.querySelector('.user-nome')?.value.trim();
        const email = row.querySelector('.user-email')?.value.trim();
        const senha = row.querySelector('.user-senha')?.value.trim();
        const perfil = row.querySelector('.user-perfil')?.value;
        const status = row.querySelector('.user-status')?.value;
        
        if (nome && email && senha) {
            novosUsuarios.push({ id: index++, nome, email, senha, perfil, status });
        }
    });
    
    if (novosUsuarios.length === 0) {
        showToast('Erro', 'Adicione pelo menos um usuário válido', 'error');
        return;
    }
    
    state.usuarios = novosUsuarios;
    fecharModalUsuarios();
    showToast('Sucesso!', 'Usuários atualizados com sucesso', 'success');
    Logger.info('Usuários salvos', { total: novosUsuarios.length });
}

// ============================================
// PARÂMETROS DO SISTEMA
// ============================================
function abrirModalParametros() {
    const modal = document.getElementById('modalParametros');
    
    document.getElementById('config_impostos').value = state.parametros.impostos;
    document.getElementById('config_cs').value = state.parametros.cs;
    document.getElementById('config_taxa_parcela').value = state.parametros.taxaParcelamento;
    document.getElementById('buffer_baixa').value = state.parametros.buffers.baixa;
    document.getElementById('buffer_media').value = state.parametros.buffers.media;
    document.getElementById('buffer_alta').value = state.parametros.buffers.alta;
    document.getElementById('buffer_normal').value = state.parametros.buffers.normal;
    document.getElementById('buffer_urgente').value = state.parametros.buffers.urgente;
    
    carregarMargensEdicao();
    carregarCustosEdicao();
    
    modal.classList.add('active');
    Logger.debug('Modal de parâmetros aberto');
}

function fecharModalParametros() {
    document.getElementById('modalParametros').classList.remove('active');
}

function showParamTab(tabId) {
    document.querySelectorAll('.param-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.param-content').forEach(content => content.classList.remove('active'));
    
    event.currentTarget.classList.add('active');
    document.getElementById(`param-${tabId}`).classList.add('active');
}

function carregarMargensEdicao() {
    const container = document.getElementById('margens-container');
    container.innerHTML = '';
    
    const modelos = {
        hora: 'Hora',
        fechado: 'Fechado',
        retainer: 'Retainer',
        exito: 'Êxito',
        hibrido: 'Híbrido'
    };
    
    Object.entries(modelos).forEach(([key, nome]) => {
        const margem = state.margens[key];
        const div = document.createElement('div');
        div.className = 'margem-item';
        div.innerHTML = `
            <div class="margem-header">
                <strong>${nome}</strong>
                <span class="margem-range">Mín: ${margem.min}% | Máx: ${margem.max}%</span>
            </div>
            <div class="margem-slider">
                <input type="range" id="margem_${key}" 
                    value="${margem.atual}" min="${margem.min}" max="${margem.max}" step="0.5"
                    oninput="atualizarMargemDisplay('${key}')">
                <input type="number" id="margem_${key}_value" 
                    value="${margem.atual}" min="${margem.min}" max="${margem.max}" step="0.5"
                    onchange="atualizarMargemSlider('${key}')">
            </div>
        `;
        container.appendChild(div);
    });
}

function atualizarMargemDisplay(key) {
    const slider = document.getElementById(`margem_${key}`);
    const input = document.getElementById(`margem_${key}_value`);
    input.value = slider.value;
}

function atualizarMargemSlider(key) {
    const input = document.getElementById(`margem_${key}_value`);
    const slider = document.getElementById(`margem_${key}`);
    slider.value = input.value;
}

function carregarCustosEdicao() {
    const container = document.getElementById('edit-grid-container');
    
    while (container.children.length > 1) {
        container.removeChild(container.lastChild);
    }
    
    Object.entries(state.custos).forEach(([key, dados]) => {
        const custoHora = (dados.remuneracao / dados.horas) + dados.overhead;
        const row = document.createElement('div');
        row.className = 'edit-row';
        row.innerHTML = `
            <input type="text" class="perfil-chave" value="${key}" hidden>
            <input type="text" class="perfil-nome" value="${dados.nome}" placeholder="Nome">
            <input type="number" class="perfil-remuneracao" value="${dados.remuneracao}" step="100" min="0">
            <input type="number" class="perfil-horas" value="${dados.horas}" step="10" min="1">
            <input type="number" class="perfil-overhead" value="${dados.overhead}" step="5" min="0">
            <span class="custo-hora-display">R$ ${custoHora.toFixed(2)}</span>
            <button class="btn-icon delete" onclick="removerPerfilEdicao(this, '${key}')">🗑️</button>
        `;
        container.appendChild(row);
    });
}

function adicionarPerfilEdicao() {
    const container = document.getElementById('edit-grid-container');
    const row = document.createElement('div');
    row.className = 'edit-row';
    row.innerHTML = `
        <input type="text" class="perfil-nome" value="Novo Perfil" placeholder="Nome">
        <input type="number" class="perfil-remuneracao" value="5000" step="100" min="0">
        <input type="number" class="perfil-horas" value="160" step="10" min="1">
        <input type="number" class="perfil-overhead" value="15" step="5" min="0">
        <span class="custo-hora-display">R$ 0,00</span>
        <button class="btn-icon delete" onclick="removerPerfilEdicao(this)">🗑️</button>
    `;
    container.appendChild(row);
}

function removerPerfilEdicao(botao, key) {
    if (key && state.custos[key]) {
        if (Object.keys(state.custos).length <= 1) {
            showToast('Atenção', 'Mantenha pelo menos um perfil', 'warning');
            return;
        }
        delete state.custos[key];
        botao.closest('.edit-row').remove();
        Logger.info(`Perfil ${key} removido`);
    } else {
        if (document.querySelectorAll('#edit-grid-container .edit-row').length > 1) {
            botao.closest('.edit-row').remove();
        } else {
            showToast('Atenção', 'Mantenha pelo menos um perfil', 'warning');
        }
    }
}

function salvarParametros() {
    state.parametros.impostos = parseFloat(document.getElementById('config_impostos').value) || 11.33;
    state.parametros.cs = parseFloat(document.getElementById('config_cs').value) || 7.5;
    state.parametros.taxaParcelamento = parseFloat(document.getElementById('config_taxa_parcela').value) || 1.5;
    
    state.parametros.buffers = {
        baixa: parseFloat(document.getElementById('buffer_baixa').value) || 10,
        media: parseFloat(document.getElementById('buffer_media').value) || 20,
        alta: parseFloat(document.getElementById('buffer_alta').value) || 30,
        normal: parseFloat(document.getElementById('buffer_normal').value) || 0,
        urgente: parseFloat(document.getElementById('buffer_urgente').value) || 20
    };
    
    Object.keys(state.margens).forEach(key => {
        const input = document.getElementById(`margem_${key}_value`);
        if (input) {
            state.margens[key].atual = parseFloat(input.value) || state.margens[key].min;
        }
    });
    
    const novosCustos = {};
    let index = 0;
    
    document.querySelectorAll('#edit-grid-container .edit-row').forEach(row => {
        const nome = row.querySelector('.perfil-nome')?.value?.trim();
        const remuneracao = parseFloat(row.querySelector('.perfil-remuneracao')?.value) || 0;
        const horas = parseFloat(row.querySelector('.perfil-horas')?.value) || 160;
        const overhead = parseFloat(row.querySelector('.perfil-overhead')?.value) || 0;
        
        if (nome && remuneracao > 0) {
            const key = `perfil_${index++}`;
            novosCustos[key] = { nome, remuneracao, horas, overhead };
        }
    });
    
    if (Object.keys(novosCustos).length > 0) {
        state.custos = novosCustos;
    }
    
    fecharModalParametros();
    atualizarTabelas();
    atualizarSelectsPerfil();
    salvarEstado();
    showToast('Sucesso!', 'Parâmetros atualizados', 'success');
    Logger.info('Parâmetros salvos');
}

// ============================================
// PERFIS E EQUIPE
// ============================================
function adicionarPerfil() {
    const container = document.getElementById('perfis-container');
    const div = document.createElement('div');
    div.className = 'perfil-row';
    div.innerHTML = `
        <select class="perfil-select">
            ${Object.entries(state.custos).map(([key, dados]) => 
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
    } else {
        showToast('Atenção', 'Mantenha pelo menos um perfil', 'warning');
    }
}

function atualizarSelectsPerfil() {
    const selects = document.querySelectorAll('.perfil-select');
    const options = Object.entries(state.custos).map(([key, dados]) => 
        `<option value="${key}">${dados.nome}</option>`
    ).join('');
    
    selects.forEach(select => {
        const valorAtual = select.value;
        select.innerHTML = options;
        if (valorAtual && state.custos[valorAtual]) {
            select.value = valorAtual;
        }
    });
}

function atualizarBufferRisco() {
    const complexidade = document.getElementById('complexidade').value;
    const buffer = state.parametros.buffers[complexidade] || 20;
    document.getElementById('risco_escopo').value = buffer;
}

// ============================================
// CÁLCULOS PRINCIPAIS
// ============================================
function calcularPrecos() {
    Logger.info('Iniciando cálculo de preços');
    
    if (!validarEntrada()) return;
    
    const perfis = coletarPerfis();
    if (perfis.length === 0) {
        showToast('Atenção', 'Adicione pelo menos um perfil com horas > 0', 'warning');
        return;
    }
    
    const { custoTotal, custosDetalhados } = calcularCustos(perfis);
    
    const modelo = document.querySelector('input[name="modelo_cobranca"]:checked').value;
    const complexidade = document.getElementById('complexidade').value;
    const urgencia = document.getElementById('urgencia').value;
    const riscoEscopo = parseFloat(document.getElementById('risco_escopo').value) || 0;
    
    const margemAlvo = state.margens[modelo]?.atual || 50;
    
    const bufferComplex = state.parametros.buffers[complexidade] || 20;
    const bufferUrgencia = state.parametros.buffers[urgencia] || 0;
    const bufferTotal = bufferComplex + bufferUrgencia + riscoEscopo;
    
    const precoPiso = custoTotal * 1.2;
    const precoAlvo = custoTotal * (1 + (margemAlvo + bufferTotal) / 100);
    const precoPremium = precoAlvo * 1.3;
    
    const impostos = precoAlvo * (state.parametros.impostos / 100);
    const csPercentual = document.getElementById('aplica_cs').value === 'sim' ? state.parametros.cs : 0;
    const cs = (precoAlvo - impostos) * (csPercentual / 100);
    
    const parceiroPercent = document.getElementById('parceiro').value === 'sim' ? 
        parseFloat(document.getElementById('parceiro_percent').value) || 0 : 0;
    const parceiro = precoAlvo * (parceiroPercent / 100);
    
    const margemValor = precoAlvo - custoTotal - impostos - cs - parceiro;
    const margemPercent = (margemValor / precoAlvo) * 100;
    
    const desconto = parseFloat(document.getElementById('desconto').value) || 0;
    const valorFinal = precoAlvo * (1 - desconto / 100);
    
    const parcelas = parseInt(document.getElementById('parcelas').value) || 1;
    const taxaParcela = state.parametros.taxaParcelamento / 100;
    const valorParcela = parcelas > 1 ? 
        calcularParcela(valorFinal, parcelas, taxaParcela) : 
        valorFinal;
    
    const resultados = {
        precoPiso, precoAlvo, precoPremium,
        custoTotal, impostos, cs, parceiro,
        margemValor, margemPercent,
        valorFinal, valorParcela, parcelas
    };
    
    atualizarOutput(resultados);
    atualizarAbaCalculo(custosDetalhados, custoTotal, impostos, cs, parceiro, precoAlvo);
    gerarAlertas(precoPiso, precoAlvo, margemPercent, modelo, custoTotal);
    
    showTab('output');
    Logger.info('Cálculo concluído', resultados);
}

function validarEntrada() {
    const cliente = document.getElementById('cliente_nome').value;
    if (!cliente) {
        showToast('Erro', 'Preencha o nome do cliente', 'error');
        return false;
    }
    return true;
}

function coletarPerfis() {
    const perfis = [];
    document.querySelectorAll('.perfil-row').forEach(row => {
        const select = row.querySelector('.perfil-select');
        const horasInput = row.querySelector('.perfil-horas');
        
        if (select && horasInput) {
            const perfil = select.value;
            const horas = parseFloat(horasInput.value) || 0;
            if (horas > 0 && state.custos[perfil]) {
                perfis.push({ perfil, horas });
            }
        }
    });
    return perfis;
}

function calcularCustos(perfis) {
    let custoTotal = 0;
    const custosDetalhados = [];
    
    perfis.forEach(item => {
        const dados = state.custos[item.perfil];
        const custoHora = dados.remuneracao / dados.horas + dados.overhead;
        const custoPerfil = custoHora * item.horas;
        custoTotal += custoPerfil;
        custosDetalhados.push({
            perfil: dados.nome,
            horas: item.horas,
            custoHora,
            total: custoPerfil
        });
    });
    
    return { custoTotal, custosDetalhados };
}

function calcularParcela(valor, parcelas, taxa) {
    if (taxa === 0) return valor / parcelas;
    const i = taxa;
    const n = parcelas;
    return valor * (i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
}

// ============================================
// ATUALIZAÇÃO DA INTERFACE
// ============================================
function atualizarOutput(valores) {
    document.getElementById('preco-piso').innerHTML = `R$ ${formatarMoeda(valores.precoPiso)}`;
    document.getElementById('preco-alvo').innerHTML = `R$ ${formatarMoeda(valores.precoAlvo)}`;
    document.getElementById('preco-premium').innerHTML = `R$ ${formatarMoeda(valores.precoPremium)}`;
    
    document.getElementById('output-custo').innerHTML = `R$ ${formatarMoeda(valores.custoTotal)}`;
    document.getElementById('output-impostos').innerHTML = `R$ ${formatarMoeda(valores.impostos)}`;
    document.getElementById('output-cs').innerHTML = `R$ ${formatarMoeda(valores.cs)}`;
    document.getElementById('output-parceiro').innerHTML = `R$ ${formatarMoeda(valores.parceiro)}`;
    
    document.getElementById('output-margem-pct').innerHTML = formatarPercentual(valores.margemPercent);
    document.getElementById('output-margem-valor').innerHTML = `R$ ${formatarMoeda(valores.margemValor)}`;
    
    document.getElementById('output-final').innerHTML = `R$ ${formatarMoeda(valores.valorFinal)}`;
    document.getElementById('output-parcela').innerHTML = `${valores.parcelas}x de R$ ${formatarMoeda(valores.valorParcela)}`;
    
    const risco = document.getElementById('risco_inadimplencia').value;
    document.getElementById('risk-badge').className = `risk-badge ${risco}`;
    document.getElementById('risk-badge').textContent = 
        risco === 'baixo' ? 'Baixo' : risco === 'medio' ? 'Médio' : 'Alto';
    
    const exposicao = valores.valorFinal - (valores.valorFinal * (parseFloat(document.getElementById('entrada').value) || 0) / 100);
    document.getElementById('exposicao-valor').innerHTML = `R$ ${formatarMoeda(exposicao)}`;
    
    const entradaSugerida = risco === 'alto' ? 50 : risco === 'medio' ? 30 : 20;
    document.getElementById('entrada-sugerida').innerHTML = `${entradaSugerida}%`;
}

function atualizarAbaCalculo(custosDetalhados, custoTotal, impostos, cs, parceiro, precoAlvo) {
    const tbody = document.getElementById('custos-calculo-body');
    tbody.innerHTML = '';
    
    custosDetalhados.forEach(item => {
        const percent = (item.total / custoTotal * 100).toFixed(1);
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${item.perfil}</td>
            <td>${item.horas}h</td>
            <td>R$ ${item.custoHora.toFixed(2)}</td>
            <td>R$ ${item.total.toFixed(2)}</td>
            <td>${percent}%</td>
        `;
    });
    
    document.getElementById('custo-total').innerHTML = `R$ ${custoTotal.toFixed(2)}`;
    document.getElementById('custo-mo').innerHTML = `R$ ${custoTotal.toFixed(2)}`;
    document.getElementById('impostos-valor').innerHTML = `R$ ${impostos.toFixed(2)}`;
    document.getElementById('cs-valor').innerHTML = `R$ ${cs.toFixed(2)}`;
    document.getElementById('custo-total-metric').innerHTML = `R$ ${(custoTotal + impostos + cs + parceiro).toFixed(2)}`;
    
    const margem = precoAlvo - custoTotal - impostos - cs - parceiro;
    const total = precoAlvo;
    
    document.getElementById('comp-custo').style.width = `${(custoTotal / total * 100)}%`;
    document.getElementById('comp-custo').textContent = `Custo ${(custoTotal / total * 100).toFixed(1)}%`;
    
    document.getElementById('comp-impostos').style.width = `${(impostos / total * 100)}%`;
    document.getElementById('comp-impostos').textContent = `Impostos ${(impostos / total * 100).toFixed(1)}%`;
    
    document.getElementById('comp-cs').style.width = `${(cs / total * 100)}%`;
    document.getElementById('comp-cs').textContent = `CS ${(cs / total * 100).toFixed(1)}%`;
    
    document.getElementById('comp-margem').style.width = `${(margem / total * 100)}%`;
    document.getElementById('comp-margem').textContent = `Margem ${(margem / total * 100).toFixed(1)}%`;
}

function atualizarTabelas() {
    const tbody = document.getElementById('tabela-custos');
    tbody.innerHTML = '';
    
    Object.entries(state.custos).forEach(([key, dados]) => {
        const custoHora = dados.remuneracao / dados.horas + dados.overhead;
        const row = tbody.insertRow();
        row.innerHTML = `
            <td><strong>${dados.nome}</strong></td>
            <td>R$ ${dados.remuneracao.toFixed(2)}</td>
            <td>${dados.horas}h</td>
            <td>R$ ${dados.overhead.toFixed(2)}</td>
            <td class="highlight">R$ ${custoHora.toFixed(2)}</td>
        `;
    });
    
    const tbodyMargens = document.getElementById('tabela-margens');
    tbodyMargens.innerHTML = '';
    
    const modelos = {
        hora: 'Hora',
        fechado: 'Fechado',
        retainer: 'Retainer',
        exito: 'Êxito',
        hibrido: 'Híbrido'
    };
    
    Object.entries(modelos).forEach(([key, nome]) => {
        const margem = state.margens[key];
        const row = tbodyMargens.insertRow();
        row.innerHTML = `
            <td>${nome}</td>
            <td><strong>${margem.atual}%</strong> (${margem.min}-${margem.max}%)</td>
        `;
    });
    
    document.getElementById('view_impostos').innerHTML = `${state.parametros.impostos}%`;
    document.getElementById('view_cs').innerHTML = `${state.parametros.cs}%`;
    document.getElementById('view_taxa').innerHTML = `${state.parametros.taxaParcelamento}% a.m.`;
    document.getElementById('view_buffers').innerHTML = `Baixa:${state.parametros.buffers.baixa}% | Média:${state.parametros.buffers.media}% | Alta:${state.parametros.buffers.alta}%`;
}

// ============================================
// ALERTAS
// ============================================
function gerarAlertas(precoPiso, precoAlvo, margemPercent, modelo, custoTotal) {
    const container = document.getElementById('alertas-container');
    container.innerHTML = '';
    
    if (precoAlvo < precoPiso) {
        container.innerHTML += '<div class="alert alert-danger"><span>⚠️</span> Abaixo do preço piso! Revise os valores.</div>';
    }
    
    const desconto = parseFloat(document.getElementById('desconto').value) || 0;
    if (desconto > 15) {
        container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Desconto acima do limite recomendado (15%)</div>';
    }
    
    const risco = document.getElementById('risco_inadimplencia').value;
    if (risco === 'alto') {
        container.innerHTML += '<div class="alert alert-danger"><span>⚠️</span> Alto risco de inadimplência - Considere entrada de 50%</div>';
    } else if (risco === 'medio') {
        container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Risco médio - Entrada de 30% recomendada</div>';
    }
    
    if (margemPercent < 20) {
        container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Margem muito baixa (menos de 20%)</div>';
    } else if (margemPercent > 70) {
        container.innerHTML += '<div class="alert alert-info"><span>💡</span> Margem alta - Verifique se o preço é competitivo</div>';
    }
    
    if (modelo === 'exito' || modelo === 'hibrido') {
        if (precoAlvo < custoTotal * 1.3) {
            container.innerHTML += '<div class="alert alert-danger"><span>⚠️</span> Modelo de êxito sem cobertura mínima de custo</div>';
        }
    }
    
    if (modelo === 'retainer') {
        const horasTotais = Array.from(document.querySelectorAll('.perfil-horas'))
            .reduce((acc, input) => acc + (parseFloat(input.value) || 0), 0);
        if (horasTotais > 160) {
            container.innerHTML += '<div class="alert alert-warning"><span>⚠️</span> Retainer com mais de 160h/mês - Considere modelo fechado</div>';
        }
    }
    
    const parcelas = parseInt(document.getElementById('parcelas').value) || 1;
    if (parcelas > 6) {
        container.innerHTML += `<div class="alert alert-info"><span>ℹ️</span> Parcelamento em ${parcelas}x - Custo financeiro incluso</div>`;
    }
}

// ============================================
// HISTÓRICO
// ============================================
function salvarNoHistorico() {
    const item = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        data: new Date().toLocaleDateString('pt-BR'),
        hora: new Date().toLocaleTimeString('pt-BR'),
        cliente: document.getElementById('cliente_nome').value,
        usuario: state.usuarioAtual.nome,
        servico: document.getElementById('produto_servico').options[
            document.getElementById('produto_servico').selectedIndex
        ].text,
        modelo: document.querySelector('input[name="modelo_cobranca"]:checked').value,
        preco: document.getElementById('preco-alvo').innerHTML,
        risco: document.getElementById('risco_inadimplencia').value,
        margem: document.getElementById('output-margem-pct').innerHTML,
        detalhes: {
            perfis: coletarPerfis(),
            custoTotal: document.getElementById('custo-total').innerHTML,
            impostos: document.getElementById('output-impostos').innerHTML,
            cs: document.getElementById('output-cs').innerHTML
        }
    };
    
    state.historico.unshift(item);
    if (state.historico.length > 50) state.historico.pop();
    salvarEstado();
    carregarHistorico();
    Logger.info('Item salvo no histórico', { cliente: item.cliente });
}

function carregarHistorico() {
    const container = document.getElementById('historico-lista');
    const filtro = document.getElementById('filtroHistorico')?.value.toLowerCase() || '';
    const modeloFiltro = document.getElementById('filtroModelo')?.value || '';
    
    container.innerHTML = '';

    if (state.historico.length === 0) {
        container.innerHTML = '<div class="alert alert-info"><span>📭</span> Nenhuma simulação salva ainda</div>';
        return;
    }

    const historicoFiltrado = state.historico.filter(item => {
        const matchCliente = item.cliente.toLowerCase().includes(filtro);
        const matchModelo = !modeloFiltro || item.modelo === modeloFiltro;
        return matchCliente && matchModelo;
    });

    historicoFiltrado.forEach(item => {
        const div = document.createElement('div');
        div.className = 'historico-item';
        div.innerHTML = `
            <div class="historico-header">
                <span class="historico-cliente">${item.cliente}</span>
                <span class="historico-data">${item.data} ${item.hora}</span>
            </div>
            <div class="historico-body">
                <div class="historico-info">
                    <span class="historico-servico">${item.servico}</span>
                    <span class="historico-usuario">${item.usuario}</span>
                </div>
                <div class="historico-valores">
                    <span class="status-badge ${item.risco}">${item.risco}</span>
                    <span class="historico-preco">${item.preco}</span>
                    <span class="historico-margem">${item.margem}</span>
                </div>
            </div>
            <div class="historico-actions">
                <button class="btn-icon" onclick="carregarSimulacaoHistorico(${item.id})" title="Carregar">📂</button>
                <button class="btn-icon" onclick="exportarItemHistorico(${item.id})" title="Exportar">📤</button>
                <button class="btn-icon delete" onclick="removerItemHistorico(${item.id})" title="Remover">🗑️</button>
            </div>
        `;
        container.appendChild(div);
    });
}

function carregarSimulacaoHistorico(id) {
    const item = state.historico.find(h => h.id === id);
    if (!item) return;
    
    document.getElementById('cliente_nome').value = item.cliente;
    
    showTab('input');
    showToast('Info', 'Simulação carregada. Clique em "Calcular" para ver os resultados.', 'info');
    Logger.info('Simulação carregada do histórico', { id, cliente: item.cliente });
}

function removerItemHistorico(id) {
    if (confirm('Remover este item do histórico?')) {
        state.historico = state.historico.filter(h => h.id !== id);
        salvarEstado();
        carregarHistorico();
        showToast('Sucesso', 'Item removido', 'success');
    }
}

function limparHistorico() {
    if (confirm('Tem certeza que deseja limpar todo o histórico?')) {
        state.historico = [];
        salvarEstado();
        carregarHistorico();
        showToast('Sucesso', 'Histórico limpo', 'success');
        Logger.info('Histórico limpo');
    }
}

function exportarHistoricoCSV() {
    let csv = 'Data,Hora,Cliente,Usuário,Serviço,Modelo,Risco,Preço,Margem\n';
    
    state.historico.forEach(item => {
        csv += `${item.data},${item.hora},"${item.cliente}",${item.usuario},"${item.servico}",${item.modelo},${item.risco},${item.preco},${item.margem}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historico_mfbd_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    Logger.info('Histórico exportado para CSV');
}

// ============================================
// GOOGLE SHEETS INTEGRATION
// ============================================
async function salvarNoGoogleSheets() {
    if (!validarEntrada()) return;

    showLoading();
    Logger.info('Iniciando salvamento no Google Sheets');

    try {
        const dados = prepararDadosParaSheets();
        
        const response = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });

        salvarNoHistorico();
        
        showToast('Sucesso!', 'Dados salvos no Google Sheets', 'success');
        limparFormulario();
        Logger.info('Dados salvos no Google Sheets com sucesso');
        
    } catch (error) {
        Logger.error('Erro ao salvar no Sheets', error);
        showToast('Erro', 'Falha ao salvar no Sheets', 'error');
    } finally {
        hideLoading();
    }
}

function prepararDadosParaSheets() {
    const perfis = coletarPerfis().map(p => ({
        perfil: state.custos[p.perfil].nome,
        horas: p.horas
    }));

    return {
        timestamp: new Date().toLocaleString('pt-BR'),
        usuario: {
            id: state.usuarioAtual.id,
            nome: state.usuarioAtual.nome,
            email: state.usuarioAtual.email,
            perfil: state.usuarioAtual.perfil
        },
        input: {
            cliente: document.getElementById('cliente_nome').value,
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
            cs: document.getElementById('aplica_cs').value,
            bufferRisco: document.getElementById('risco_escopo').value,
            observacoes: ''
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
}

// ============================================
// LIMPAR FORMULÁRIO
// ============================================
function limparFormulario() {
    document.getElementById('cliente_nome').value = '';
    document.getElementById('segmento').value = '';
    document.getElementById('escopo').value = '';
    
    document.getElementById('tipo_cliente').value = 'novo';
    document.getElementById('risco_inadimplencia').value = 'medio';
    document.getElementById('complexidade').value = 'media';
    document.getElementById('urgencia').value = 'normal';
    document.getElementById('parceiro').value = 'nao';
    document.getElementById('aplica_cs').value = 'sim';
    
    document.getElementById('modelo_hora').checked = true;
    
    document.getElementById('risco_escopo').value = '20';
    document.getElementById('entrada').value = '0';
    document.getElementById('parcelas').value = '1';
    document.getElementById('desconto').value = '0';
    document.getElementById('parceiro_percent').value = '0';
    
    const perfisContainer = document.getElementById('perfis-container');
    perfisContainer.innerHTML = '';
    adicionarPerfil();
    
    document.getElementById('preco-piso').innerHTML = 'R$ 0';
    document.getElementById('preco-alvo').innerHTML = 'R$ 0';
    document.getElementById('preco-premium').innerHTML = 'R$ 0';
    
    showToast('Sucesso', 'Formulário limpo', 'success');
    Logger.info('Formulário limpo');
}

// ============================================
// EXPORTAÇÃO
// ============================================
function exportarItemHistorico(id) {
    const item = state.historico.find(h => h.id === id);
    if (!item) return;
    
    const dados = JSON.stringify(item, null, 2);
    const blob = new Blob([dados], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orcamento_${item.cliente}_${item.data.replace(/\//g, '-')}.json`;
    a.click();
    Logger.info(`Item ${id} exportado`);
}

// ============================================
// ATALHOS DE TECLADO
// ============================================
document.addEventListener('keydown', (e) => {
    const key = `${e.ctrlKey ? 'ctrl+' : ''}${e.key}`;
    const hotkeys = {
        'ctrl+n': () => limparFormulario(),
        'ctrl+s': () => salvarNoGoogleSheets(),
        'ctrl+enter': () => calcularPrecos(),
        'ctrl+h': () => showTab('historico'),
        'ctrl+p': () => abrirModalParametros(),
        'ctrl+u': () => showTab('input'),
        'escape': () => {
            document.querySelectorAll('.modal-overlay.active').forEach(modal => {
                modal.classList.remove('active');
            });
        }
    };
    
    if (hotkeys[key]) {
        e.preventDefault();
        hotkeys[key]();
        Logger.debug(`Atalho executado: ${key}`);
    }
});

// Inicializar
atualizarBufferRisco();
Logger.info('Sistema MFBD inicializado com sucesso', { versao: state.config.versao });