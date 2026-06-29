import { createModalHTML, openModal } from './modals/modalManager.js';
import { AppState, loadLocal, saveLocal, exportJson, importJson, createEmptyProject, rebuildProjectTimeline } from './state.js';
import { generateExecutiveSummaryAPI } from './llmService.js';

// Utils para Iniciais
function getInitials(name) {
	const parts = name.trim().split(' ');
	if (parts.length > 1) {
		return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
	}
	return name.substring(0, 2).toUpperCase();
}

window.updateAvatarColor = function (color) {
	document.getElementById('modal-person-avatar').style.backgroundColor = color;
}

let editPersonId = null;

window.togglePersonTab = function (tab, btn) {
	if (tab === 'add' && !editPersonId) {
		document.getElementById('modal-person-name').value = '';
		document.getElementById('modal-person-avatar').innerText = '??';
		document.querySelectorAll('input[name="func"]').forEach(r => r.checked = false);
		document.getElementById('modal-person-tech-role-other').value = '';
		document.getElementById('modal-person-area').value = '';
		document.querySelectorAll('input[name="exp"]').forEach(r => r.checked = false);
		document.querySelectorAll('input[name="disp"]').forEach(r => r.checked = false);
		document.getElementById('modal-person-po').checked = false;
		document.getElementById('modal-person-sm').checked = false;
		document.getElementById('btn-submit-person').innerText = 'Cadastrar Pessoa';
	} else if (tab === 'manage') {
		editPersonId = null;
	}

	document.getElementById('person-tab-add').style.display = tab === 'add' ? 'block' : 'none';
	document.getElementById('person-tab-manage').style.display = tab === 'manage' ? 'block' : 'none';

	const btns = btn.parentElement.querySelectorAll('.tab-btn');
	btns.forEach(b => {
		b.classList.remove('btn-primary');
		b.classList.add('btn-glass');
	});
	btn.classList.remove('btn-glass');
	btn.classList.add('btn-primary');
}

// Mock de dados deletado. Utilizando AppState de state.js

const VERB_TAXONOMY = {
	'Desenvolvimento': {
		emoji: '🟦', colorClass: 'cat-dev',
		verbs: ['Implementei', 'Corrigi', 'Refatorei', 'Integrei', 'Configurei', 'Automatizei', 'Migrei', 'Realizei deploy']
	},
	'Projeto': {
		emoji: '🟨', colorClass: 'cat-proj',
		verbs: ['Especifiquei', 'Modelei', 'Prototipei', 'Defini', 'Documentei']
	},
	'Validação': {
		emoji: '🟩', colorClass: 'cat-val',
		verbs: ['Testei', 'Validei', 'Revisei', 'Homologuei', 'Verifiquei']
	},
	'Pesquisa': {
		emoji: '🟪', colorClass: 'cat-pes',
		verbs: ['Pesquisei', 'Estudei', 'Comparei', 'Avaliei', 'Experimentei']
	},
	'Comunicação': {
		emoji: '🟧', colorClass: 'cat-com',
		verbs: ['Reuni-me', 'Alinhei', 'Apresentei', 'Negociei', 'Orientei']
	},
	'Genérico': {
		emoji: '⚪', colorClass: 'cat-gen',
		verbs: ['Fiz', 'Realizei', 'Trabalhei em', 'Atuei em']
	}
};

// Estado da Aplicação
let currentUser = null;
let currentProject = null;

export function initApp() {
	loadLocal();
	if (AppState.users.length > 0) currentUser = AppState.users[0];
	if (AppState.projects.length > 0) currentProject = AppState.projects[0];

	renderHeader();
	renderTabs();
	renderMainContent();
	renderModals();
}

function renderHeader() {
	const header = document.getElementById('app-header');

	// Custom Dropdown para Seleção de Usuário
	const dropdownHtml = `
        <div class="custom-dropdown" style="width: 250px;">
            <button class="btn btn-glass custom-dropdown-btn" onclick="document.getElementById('user-dropdown-content').classList.toggle('show')">
                <div style="display:flex; align-items:center; gap:8px;">
                    <div class="avatar-initials">${currentUser ? getInitials(currentUser.name) : '?'}</div>
                    ${currentUser ? currentUser.name : 'Nenhum Usuário'}
                </div>
                ▼
            </button>
            <div id="user-dropdown-content" class="custom-dropdown-content">
                ${AppState.users.map(u => `
                    <div class="custom-dropdown-item" onclick="window.changeUser(${u.id})">
                        <div class="avatar-initials">${getInitials(u.name)}</div>
                        ${u.name}
                    </div>
                `).join('')}
            </div>
        </div>
    `;

	// Botões visíveis apenas para Gestor
	let adminActions = '';
	if (currentUser && currentUser.role === 'admin') {
		adminActions = `
           <button class="btn btn-glass" onclick="window.openModal('modal-add-person')">+ Pessoa</button>
           <button class="btn btn-glass" onclick="window.openMcpConfig()">⚙️ MCP Config</button>
           <button class="btn btn-glass" onclick="window.exportPortfolio()">💾 Salvar Portfólio</button>
           <button class="btn btn-glass" onclick="document.getElementById('import-json-input').click()">📂 Abrir Portfólio</button>
           <input type="file" id="import-json-input" style="display:none;" accept=".json" onchange="window.handleImportJson(event)">
        `;
	}

	header.innerHTML = `
        <div class="header-brand">CONFORMA</div>
        <div class="header-actions">
            ${adminActions}
            ${dropdownHtml}
        </div>
    `;
}

// Fechar custom dropdowns clicando fora
document.addEventListener('click', (e) => {
	if (!e.target.closest('.custom-dropdown')) {
		const dropdowns = document.querySelectorAll('.custom-dropdown-content');
		dropdowns.forEach(d => d.classList.remove('show'));
	}
});

window.changeUser = function (userId) {
	currentUser = AppState.users.find(u => u.id === userId);

	// Auto clear currentProject if the user shouldn't see it
	if (currentUser.role === 'user') {
		if (!currentProject || !currentProject.participants.includes(currentUser.id)) {
			currentProject = AppState.projects.find(p => p.participants.includes(currentUser.id)) || null;
		}
	}

	renderHeader();
	renderTabs();
	renderMainContent();
}

window.exportPortfolio = function () {
	exportJson();
}

window.handleImportJson = function (event) {
	const file = event.target.files[0];
	if (!file) return;
	const reader = new FileReader();
	reader.onload = function (e) {
		if (importJson(e.target.result)) {
			initApp();
		}
	};
	reader.readAsText(file);
	event.target.value = '';
}

function renderTabs() {
	const tabsContainer = document.getElementById('tabs-area');
	let tabsHtml = '';

	AppState.projects.forEach(p => {
		// Filtro se o usuário for 'user', checar se ele está em p.participants
		if (currentUser && currentUser.role === 'user' && (!p.participants || !p.participants.includes(currentUser.id))) {
			return; // Pula este projeto
		}

		tabsHtml += `
            <button class="btn tab-btn ${currentProject && p.id === currentProject.id ? 'btn-primary' : 'btn-glass'}" 
                    onclick="window.selectProject(${p.id})">
                ${p.name}
            </button>
        `;
	});

	// Novo Projeto (só gestor)
	if (currentUser && currentUser.role === 'admin') {
		tabsHtml += `<button class="btn btn-glass tab-add-btn" onclick="window.openModal('modal-add-project')">
            <div class="add-icon">+</div>
            <div class="add-text">Novo Projeto</div>
        </button>`;
	}

	tabsContainer.innerHTML = tabsHtml;
}

window.selectProject = function (projectId) {
	currentProject = AppState.projects.find(p => p.id === projectId);
	renderTabs();
	renderMainContent();
}

window.renderMainContent = function () {
	const main = document.getElementById('main-content');
	const container = document.getElementById('team-view-container');
	const scrollPos = container ? container.scrollTop : 0;

	if (!currentUser) {
		main.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--text-secondary);">Cadastre um usuário primeiro clicando em + Pessoa.</div>`;
		return;
	}

	if (!currentProject) {
		if (currentUser.role === 'admin') {
			main.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--text-secondary);">Nenhum projeto encontrado. Clique em + Novo Projeto para começar.</div>`;
		} else {
			main.innerHTML = `<div style="padding: 2rem; text-align: center; color: var(--text-secondary);">Você não está vinculado a nenhum projeto. Fale com seu gestor.</div>`;
		}
		return;
	}

	if (currentUser.role === 'admin') {
		main.innerHTML = renderManagerView();
	} else {
		main.innerHTML = renderTeamView();
		const newContainer = document.getElementById('team-view-container');
		if (newContainer) newContainer.scrollTop = scrollPos;
	}

	// Auto-expand textareas to fit content on render
	setTimeout(() => {
		const textareas = main.querySelectorAll('textarea.table-editable');
		textareas.forEach(t => {
			t.style.height = '';
			t.style.height = (t.scrollHeight > 0 ? t.scrollHeight : 32) + 'px';
		});
	}, 10);
}

function renderManagerView() {
	return `
        <div style="margin-bottom: var(--space-4); display: flex; justify-content: space-between; align-items: stretch;">
            <div style="flex-grow: 1; margin-right: var(--space-6);">
                <textarea readonly style="height: 100%; max-height: 120px; background: transparent; padding: 0.5rem; display: flex; align-items: center; overflow-y: auto;">${currentProject.description || 'Resumo do projeto...'}</textarea>
            </div>
            <div style="display: flex; gap: var(--space-2);">
                <button class="btn btn-glass" onclick="window.openProjectConfig()">Configurações</button>
                <button class="btn btn-glass" onclick="window.showPrompt()">Visualizar Prompt</button>
            </div>
        </div>

        <div class="glass-table-container">
            <table class="glass-table" style="table-layout: fixed; width: 100%;">
                <thead>
                    <tr>
                        <th style="width: 212px;">Status / Ações</th>
                        <th style="width: 172px;">Mês</th>
                        <th>Principais Entregáveis</th>
                        <th>KPIs / Critério de Aceite</th>
                    </tr>
                </thead>
                <tbody>
                    ${currentProject.months.map((m, mIndex) => {
		let trClass = '';
		let badgeClass = 'status-badge-todo';
		let statusText = m.status || 'Planejado';
		let disabledAttr = '';

		if (statusText === 'Concluído') {
			trClass = 'status-completed';
			badgeClass = 'status-badge-completed';
			disabledAttr = 'disabled';
		} else if (statusText === 'Em andamento') {
			badgeClass = 'status-badge-progress';
		}

		return `
                        <tr class="${trClass}">
                            <td style="vertical-align: top;">
                                <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                                    <span class="${badgeClass}">${statusText}</span>
                                    <button class="btn btn-glass" style="padding: 0.2rem 0.5rem;" title="${statusText === 'Concluído' ? 'Reabrir Mês' : 'Marcar como Concluído'}" onclick="window.markMonthCompleted(${mIndex})">${statusText === 'Concluído' ? '↺' : '✔'}</button>
                                    <button class="btn btn-glass" style="padding: 0.2rem 0.5rem;" onclick="window.openExecutiveSummary(${mIndex})" title="Sumário Executivo">i</button>
                                </div>
                            </td>
                            <td style="vertical-align: top;"><textarea class="table-editable" rows="1" disabled style="background:transparent; border:none; resize:none; overflow-y:auto; width:100%; min-height: 2em; max-height: 7.5em;" oninput="this.style.height = ''; this.style.height = this.scrollHeight + 'px'">${m.name}</textarea></td>
                            <td style="vertical-align: top;"><textarea class="table-editable" rows="1" ${disabledAttr} style="background:transparent; border:none; resize:none; overflow-y:auto; width:100%; min-height: 2em; max-height: 7.5em;" onchange="window.updateProjectMonthField(${mIndex}, 'deliverables', this.value)" oninput="this.style.height = ''; this.style.height = this.scrollHeight + 'px'">${m.deliverables || ''}</textarea></td>
                            <td style="vertical-align: top;"><textarea class="table-editable" rows="1" ${disabledAttr} style="background:transparent; border:none; resize:none; overflow-y:auto; width:100%; min-height: 2em; max-height: 7.5em;" onchange="window.updateProjectMonthField(${mIndex}, 'kpis', this.value)" oninput="this.style.height = ''; this.style.height = this.scrollHeight + 'px'">${m.kpis || ''}</textarea></td>
                        </tr>
                        `;
	}).join('')}
                </tbody>
            </table>
        </div>
    `;
}

window.toggleAllDetails = function (expand) {
	const details = document.querySelectorAll('#team-view-container details');
	details.forEach(d => {
		if (expand) d.setAttribute('open', '');
		else d.removeAttribute('open');
	});
}

window.getVerbColorClass = function (verb) {
	if (!verb) return 'cat-gen';
	for (let cat in VERB_TAXONOMY) {
		if (VERB_TAXONOMY[cat].verbs.includes(verb)) return VERB_TAXONOMY[cat].colorClass;
	}
	return 'cat-gen';
};

window.getVerbEmoji = function (verb) {
	if (!verb) return '⚪';
	for (let cat in VERB_TAXONOMY) {
		if (VERB_TAXONOMY[cat].verbs.includes(verb)) return VERB_TAXONOMY[cat].emoji;
	}
	return '⚪';
};

window.toggleVerbDropdown = function (id, event) {
	event.stopPropagation();
	const dropdown = document.getElementById(id);
	const wasOpen = dropdown.classList.contains('open');
	document.querySelectorAll('.nl-custom-dropdown-menu').forEach(d => d.classList.remove('open'));
	if (!wasOpen) dropdown.classList.add('open');
};

document.addEventListener('click', () => {
	document.querySelectorAll('.nl-custom-dropdown-menu').forEach(d => d.classList.remove('open'));
});

window.updateActivityVerb = function (mIndex, wIndex, aIndex, verb) {
	currentProject.months[mIndex].weeks[wIndex].activities[aIndex].verb = verb;
	saveLocal();
	window.renderMainContent();
};

window.removeTeamActivity = function (mIndex, wIndex, aIndex) {
	const act = currentProject.months[mIndex].weeks[wIndex].activities[aIndex];
	if (act.text1.trim() !== '' || (act.text2 && act.text2.trim() !== '') || act.participants.length > 0) {
		if (!confirm("Esta atividade já possui dados preenchidos. Tem certeza que deseja excluí-la?")) return;
	}
	currentProject.months[mIndex].weeks[wIndex].activities.splice(aIndex, 1);
	saveLocal();
	window.renderMainContent();
};

window.addTeamActivity = function (mIndex, wIndex) {
	const week = currentProject.months[mIndex].weeks[wIndex];
	const userActivitiesCount = week.activities.filter(a => a.participants[0] === currentUser.id).length;
	if (userActivitiesCount < 5) {
		week.activities.push({ verb: 'Selecione...', text1: '', text2: '', participants: [currentUser.id] });
		saveLocal();
		window.renderMainContent();
	} else {
		alert("Você já atingiu o limite de 5 atividades para esta semana.");
	}
};

window.updateTeamActivityText = function (mIndex, wIndex, aIndex, field, value) {
	currentProject.months[mIndex].weeks[wIndex].activities[aIndex][field] = value;
	saveLocal();
};

window.toggleParticipant = function (mIndex, wIndex, aIndex, participant, checked) {
	const activity = currentProject.months[mIndex].weeks[wIndex].activities[aIndex];
	if (checked) {
		if (!activity.participants.includes(participant)) activity.participants.push(participant);
	} else {
		activity.participants = activity.participants.filter(p => p !== participant);
	}
	saveLocal();
};

window.updateImpediment = function (mIndex, wIndex, value) {
	currentProject.months[mIndex].weeks[wIndex].impediment = value;
	saveLocal();
	window.renderMainContent();
};

window.updateImpedimentText = function (mIndex, wIndex, value) {
	currentProject.months[mIndex].weeks[wIndex].impedimentText = value;
	saveLocal();
};

window.updateProjectMonthField = function (mIndex, field, value) {
	if (!currentProject) return;
	currentProject.months[mIndex][field] = value;
	saveLocal();
};

window.markMonthCompleted = function (mIndex) {
	if (!currentProject) return;

	if (currentProject.months[mIndex].status === "Concluído") {
		if (confirm("Deseja reabrir este mês? Ele voltará para o status 'Em andamento'.")) {
			currentProject.months[mIndex].status = "Em andamento";
			saveLocal();
			window.renderMainContent();
		}
		return;
	}

	let hasError = false;
	currentProject.months[mIndex].weeks.forEach(w => {
		if (w.impediment && w.impediment.startsWith('Sim') && w.impedimentText.trim() === '') {
			hasError = true;
		}
		w.activities.forEach(a => {
			if (a.verb === 'Selecione...' || a.text1.trim() === '') {
				hasError = true;
			}
		});
	});

	if (hasError) {
		return alert("Existem atividades ou impedimentos sem descrição neste mês. Preencha os campos destacados em vermelho antes de concluir.");
	}

	if (confirm("Marcar este mês como Concluído? Não será mais possível editar as entregas na macro-visão.")) {
		currentProject.months[mIndex].status = "Concluído";
		if (mIndex + 1 < currentProject.months.length && currentProject.months[mIndex + 1].status === "Planejado") {
			currentProject.months[mIndex + 1].status = "Em andamento";
		}
		saveLocal();
		window.renderMainContent();
	}
};

window.updateWeekToggle = function (mIndex, wIndex, isOpen) {
	if (!currentProject) return;
	currentProject.months[mIndex].weeks[wIndex].isExpanded = isOpen;
};

function renderTeamView() {
	if (!currentProject) return '';

	let monthsHtml = '';
	currentProject.months.forEach((monthData, mIndex) => {
		let weeksHtml = '';
		monthData.weeks.forEach((weekData, wIndex) => {

			// Build activities HTML
			let activitiesHtml = '';
			weekData.activities.forEach((act, aIndex) => {
				if (currentUser.role !== 'admin' && act.participants[0] !== currentUser.id) return;

				const colorClass = act.verb === 'Selecione...' ? 'cat-proj' : window.getVerbColorClass(act.verb);
				const emoji = act.verb === 'Selecione...' ? '📋' : window.getVerbEmoji(act.verb);
				const dropdownId = `dropdown_${mIndex}_${wIndex}_${aIndex}`;

				// Build custom verb dropdown menu
				let verbMenuHtml = `<div class="nl-custom-dropdown-menu" id="${dropdownId}">`;
				for (let cat in VERB_TAXONOMY) {
					verbMenuHtml += `<div class="nl-dropdown-group">${VERB_TAXONOMY[cat].emoji} ${cat}</div>`;
					VERB_TAXONOMY[cat].verbs.forEach(v => {
						verbMenuHtml += `<div class="nl-dropdown-item ${VERB_TAXONOMY[cat].colorClass}" onclick="window.updateActivityVerb(${mIndex}, ${wIndex}, ${aIndex}, '${v}')">${v}</div>`;
					});
				}
				verbMenuHtml += `</div>`;

				// Determine structure based on category
				let isCom = false;
				let isPesq = false;
				if (act.verb !== 'Selecione...') {
					isCom = VERB_TAXONOMY['Comunicação'].verbs.includes(act.verb);
					isPesq = VERB_TAXONOMY['Pesquisa'].verbs.includes(act.verb);
				}

				let structureHtml = '';
				if (act.verb === 'Selecione...') {
					structureHtml = `<div style="color: var(--text-secondary); font-size: 0.9rem; margin-top: 0.25rem;">Selecione um verbo no menu à esquerda para descrever sua atividade.</div>`;
				} else {
					const errorClass = act.text1.trim() === '' ? 'nl-input-error' : '';
					const onInputStr = `this.style.height=''; this.style.height=this.scrollHeight+'px'; window.updateTeamActivityText(${mIndex}, ${wIndex}, ${aIndex}, 'text1', this.value); if(this.value.trim() !== ''){this.classList.remove('nl-input-error')}else{this.classList.add('nl-input-error')}`;

					if (isCom) {
						let participantsHtml = AppState.users.map(u => {
							if (u.id === currentUser.id) return '';
							const isChecked = act.participants.includes(u.name);
							return `
							<label class="nl-participant-item">
								<input type="checkbox" ${isChecked ? 'checked' : ''} onchange="window.toggleParticipant(${mIndex}, ${wIndex}, ${aIndex}, '${u.name}', this.checked)">
								${u.name}
							</label>`;
						}).join('');

						structureHtml = `
							<span>com</span>
							<div class="nl-participants-grid">${participantsHtml}</div>
							<span>Para</span> <textarea class="nl-input ${errorClass}" rows="1" placeholder="Ex: alinhar os próximos passos" oninput="${onInputStr}">${act.text1}</textarea>
						`;
					} else if (isPesq) {
						structureHtml = `
							<span>sobre</span> <textarea class="nl-input ${errorClass}" rows="1" placeholder="Ex: nova tecnologia de cache para o backend" oninput="${onInputStr}">${act.text1}</textarea>
						`;
					} else {
						structureHtml = `
							<textarea class="nl-input ${errorClass}" rows="1" placeholder="Ex: a primeira tela do figma" oninput="${onInputStr}">${act.text1}</textarea>
						`;
					}
				}

				activitiesHtml += `
                    <div class="nl-sentence">
                        <span>Nesta semana eu</span>
                        <div class="nl-custom-dropdown">
                            <div class="nl-custom-dropdown-btn ${colorClass}" onclick="window.toggleVerbDropdown('${dropdownId}', event)">
                                ${emoji} ${act.verb} <span style="font-size:0.6rem; margin-left:0.25rem;">▼</span>
                            </div>
                            ${verbMenuHtml}
                        </div>
                        ${structureHtml}
                        <button class="btn btn-glass" style="margin-left: auto; color: var(--color-danger); padding: 0.1rem 0.4rem; font-size: 0.8rem;" title="Remover atividade" onclick="window.removeTeamActivity(${mIndex}, ${wIndex}, ${aIndex})">✖</button>
                    </div>
                `;
			});

			// Impediments block
			let impedimentsHtml = '';
			const userActivitiesCount = weekData.activities.filter(a => a.participants[0] === currentUser.id).length;
			const hasActivity = userActivitiesCount > 0;
			const canAdd = userActivitiesCount < 5;

			if (hasActivity) {
				const hasImpedimentOpen = weekData.impediment.startsWith('Sim');
				impedimentsHtml = `
                    <div class="nl-impediment-box ${hasImpedimentOpen && weekData.impedimentText.trim() === '' ? 'has-impediment' : ''}">
                        <div style="font-weight: 500; margin-bottom: 0.5rem;">Houve algum impedimento?</div>
                        <div style="display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; font-size: 0.95rem;">
                            <div style="display: flex; gap: 1rem;">
                                <label style="cursor:pointer;"><input type="radio" style="margin-right:0.25rem;" name="imp_${mIndex}_${wIndex}" value="Nenhum" ${weekData.impediment === 'Nenhum' ? 'checked' : ''} onchange="window.updateImpediment(${mIndex}, ${wIndex}, this.value)"> Nenhum</label>
                                <label style="cursor:pointer;"><input type="radio" style="margin-right:0.25rem;" name="imp_${mIndex}_${wIndex}" value="Sim, mas foi resolvido" ${weekData.impediment === 'Sim, mas foi resolvido' ? 'checked' : ''} onchange="window.updateImpediment(${mIndex}, ${wIndex}, this.value)"> Sim, resolvido</label>
                                <label style="cursor:pointer;"><input type="radio" style="margin-right:0.25rem;" name="imp_${mIndex}_${wIndex}" value="Sim, permanece em aberto" ${weekData.impediment === 'Sim, permanece em aberto' ? 'checked' : ''} onchange="window.updateImpediment(${mIndex}, ${wIndex}, this.value)"> Sim, em aberto</label>
                            </div>
                            ${hasImpedimentOpen ? `
                                <div class="fade-in" style="flex-grow: 1; display: flex; align-items: center; gap: 0.5rem;">
                                    <label style="font-size:0.85rem; color: var(--text-secondary); white-space: nowrap;">Descreva:</label>
                                    <textarea class="nl-textarea ${weekData.impedimentText.trim() === '' ? 'nl-input-error' : ''}" placeholder="Digite aqui..." style="width:100%; display:block; padding: 0.15rem 0.25rem;" rows="1" oninput="this.style.height=''; this.style.height=this.scrollHeight+'px'; window.updateImpedimentText(${mIndex}, ${wIndex}, this.value); if(this.value.trim()!==''){this.classList.remove('nl-input-error'); this.closest('.nl-impediment-box').classList.remove('has-impediment')}else{this.classList.add('nl-input-error'); this.closest('.nl-impediment-box').classList.add('has-impediment')}">${weekData.impedimentText}</textarea>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;
			}

			const defaultOpen = weekData.isExpanded !== undefined ? weekData.isExpanded : hasActivity;

			weeksHtml += `
                <details ${defaultOpen ? 'open' : ''} style="margin-bottom: var(--space-4);" ontoggle="window.updateWeekToggle(${mIndex}, ${wIndex}, this.open)">
                    <summary style="cursor:pointer; font-weight: 500; outline: none; margin-bottom: var(--space-2);">
                        Semana ${wIndex + 1} ${hasActivity ? `<span style="font-size: 0.8rem; color: var(--text-secondary); margin-left:0.5rem;">(${userActivitiesCount}/5)</span>` : ''}
                    </summary>
                    <div style="padding-left: var(--space-4); border-left: 2px solid rgba(0,0,0,0.15); margin-left: 0.5rem;">
                        <div style="display: flex; flex-direction: column; margin-bottom: var(--space-2);">
                            ${activitiesHtml}
                            ${canAdd ? `<button class="btn btn-primary fade-in" style="align-self: flex-start; margin-top: 0.5rem;" onclick="window.addTeamActivity(${mIndex}, ${wIndex})">+ Adicionar Atividade</button>` : ''}
                        </div>
                        ${impedimentsHtml}
                    </div>
                </details>
            `;
		});

		let monthStatusBadge = 'status-badge-todo';
		let monthStatusText = monthData.status || 'Planejado';
		if (monthStatusText === 'Concluído') monthStatusBadge = 'status-badge-completed';
		else if (monthStatusText === 'Em andamento') monthStatusBadge = 'status-badge-progress';

		monthsHtml += `
            <div style="display: flex; align-items: stretch; margin-bottom: var(--space-8);">
                <!-- Left side sticky status -->
                <div style="width: 250px; flex-shrink: 0; padding-right: var(--space-4); border-right: 1px solid rgba(0,0,0,0.1); position: sticky; top: 1rem; height: max-content;">
                    <h3 style="margin-bottom: var(--space-2);">${monthData.name}</h3>
                    <span class="${monthStatusBadge}" style="display: inline-block; margin-bottom: var(--space-4);">${monthStatusText}</span>
                    
                    <div style="margin-bottom: var(--space-2);">
                        <div style="font-size: 0.85rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">Entregas</div>
                        <div style="font-size: 0.95rem;">${monthData.deliverables || '-'}</div>
                    </div>
                    <div>
                        <div style="font-size: 0.85rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">KPIs</div>
                        <div style="font-size: 0.95rem;">${monthData.kpis || '-'}</div>
                    </div>
                </div>

                <!-- Right side weeks -->
                <!-- Right side weeks -->
                <div style="flex-grow: 1; padding-left: var(--space-6);">
                    ${weeksHtml}
                </div>
            </div>
        `;
	});

	return `
        <div style="display: flex; justify-content: flex-end; margin-bottom: var(--space-4);">
            <div style="display: flex; gap: var(--space-2);">
                <button class="btn btn-glass" onclick="window.toggleAllDetails(true)">Expandir Tudo</button>
                <button class="btn btn-glass" onclick="window.toggleAllDetails(false)">Recolher Tudo</button>
            </div>
        </div>
        <div id="team-view-container" style="max-height: calc(100vh - 250px); overflow-y: auto; padding-right: 1rem;">
            ${monthsHtml}
        </div>
    `;
}

function renderModals() {
	const modalRoot = document.getElementById('modal-root');

	// Modal MCP Config
	const mcpBody = `
        <label>Fornecedor</label>
        <select id="mcp-provider" onchange="window.updateMcpModels()"><option>Gemini</option><option>OpenAI</option></select>
        
        <label style="margin-top: 1rem; display: block;">Modelo</label>
        <div style="display: flex; gap: 0.5rem;">
            <select id="mcp-model" style="flex:1;"></select>
            <button class="btn btn-glass" onclick="window.updateMcpModels(true)" title="Atualizar lista de modelos usando a chave atual" style="padding: 0.5rem; white-space: nowrap;">🔄 Listar Modelos</button>
        </div>
        
        <label style="margin-top: 1rem; display: block;">API Key</label>
        <input type="password" id="mcp-apikey" placeholder="Sua chave secreta" />
        
        <label style="margin-top: 1rem; display: block;">Temperatura</label>
        <input type="number" id="mcp-temperature" step="0.1" value="0.2" />
    `;
	const mcpFooter = `
        <button class="btn btn-glass" onclick="window.closeModal('modal-mcp-config')">Fechar</button>
        <button class="btn btn-primary" onclick="window.saveMcpConfig()">Salvar Configuração</button>
    `;

	// Modal Add Project
	const projectBody = `
        <label>Nome do Projeto</label>
        <input type="text" id="modal-project-name" placeholder="Ex: Pesquisa LLM" />
        
        <label style="margin-top: 0.5rem; display: block; margin-bottom: 0.25rem;">Tipo do Projeto</label>
        <select id="modal-project-type">
            <option value="Desenvolvimento de Software">Desenvolvimento de Software</option>
            <option value="Design de Produto">Design de Produto</option>
            <option value="Arquitetura de Dados">Arquitetura de Dados</option>
            <option value="Outro">Outro</option>
        </select>

        <label style="margin-top: 0.5rem; display: block; margin-bottom: 0.25rem;">Descrição (Resumo)</label>
        <textarea id="modal-project-desc" rows="3" placeholder="Objetivo do projeto..."></textarea>

        
        <div style="display: flex; gap: 1rem; margin-top: 0.5rem;">
            <div style="flex: 1;">
                <label style="display: block; margin-bottom: 0.25rem;">Mês/Ano Início</label>
                <input type="month" id="modal-project-start" />
            </div>
            <div style="flex: 1;">
                <label style="display: block; margin-bottom: 0.25rem;">Duração (Meses)</label>
                <input type="number" id="modal-project-duration" min="1" max="24" value="6" />
            </div>
        </div>
        
        <label style="margin-top: 0.5rem; display: block; font-weight:600; margin-bottom: 0.25rem;">Participantes</label>
        <div class="bento-grid" style="margin-top:0.5rem;">
            ${AppState.users.map(u => `
                <div class="bento-item" style="cursor: default; display: flex; align-items: center; justify-content: center;">
                    <label for="user_${u.id}" style="cursor: pointer; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; gap: 0.5rem;">
                        <input type="checkbox" id="user_${u.id}" value="${u.id}" class="project-participant-cb" style="margin:0;" /> 
                        ${u.name}
                    </label>
                </div>
            `).join('')}
        </div>
    `;
	const projectFooter = `<button class="btn btn-glass" onclick="window.resetProjectForm()">Limpar</button><button class="btn btn-primary" onclick="window.submitNewProject()">Cadastrar</button>`;

	// Modal Add Person
	const personBody = `
        <div class="modal-tabs" style="display:flex; gap: 0.5rem; background: rgba(0,0,0,0.05); padding: 0.25rem; border-radius: var(--radius-full); margin-bottom: 1rem;">
            <button class="btn tab-btn btn-primary" onclick="window.togglePersonTab('add', this)" style="border-radius: var(--radius-full); flex: 1;">Cadastrar Nova</button>
            <button class="btn tab-btn btn-glass" onclick="window.togglePersonTab('manage', this)" style="border-radius: var(--radius-full); flex: 1;">Gerenciar</button>
        </div>

        <div id="person-tab-add">
            <div style="display: flex; gap: var(--space-4); align-items: flex-start;">
                <div class="avatar-initials" style="width: 64px; height: 64px; font-size: 1.5rem;" id="modal-person-avatar">??</div>
                <div style="flex-grow: 1;">
                    <label style="display: block; margin-bottom: 0.25rem;">Nome</label>
                    <input type="text" id="modal-person-name" placeholder="Ex: Fulano de Tal" oninput="document.getElementById('modal-person-avatar').innerText = getInitials(this.value) || '??'" />
                </div>
            </div>
            
            <label style="margin-top: 0.5rem; display: block; font-weight:600; margin-bottom: 0.25rem;">Função Técnica</label>
            <div style="display:flex; flex-wrap: wrap; gap:0.5rem; margin-bottom: 0.5rem;">
                <label><input type="radio" name="func" value="Desenvolvedor" onchange="window.updateAvatarColor('#3b82f6')" /> Desenvolvedor</label>
                <label><input type="radio" name="func" value="Designer" onchange="window.updateAvatarColor('#ec4899')" /> Designer</label>
                <label><input type="radio" name="func" value="Analista de Req." onchange="window.updateAvatarColor('#8b5cf6')" /> Analista de Req.</label>
                <label><input type="radio" name="func" value="Testador QA" onchange="window.updateAvatarColor('#10b981')" /> Testador QA</label>
                <label><input type="radio" name="func" value="Pesquisador" onchange="window.updateAvatarColor('#f59e0b')" /> Pesquisador</label>
                <label style="display: flex; align-items: center;"><input type="radio" name="func" value="Outro" onchange="window.updateAvatarColor('#64748b')" /> Outro <input type="text" id="modal-person-tech-role-other" style="width: 100px; padding: 2px 4px; margin-left: 0.25rem;" /></label>
            </div>

            <label style="margin-top: 0.5rem; display: block; font-weight:600; margin-bottom: 0.25rem;">Área</label>
            <input type="text" id="modal-person-area" placeholder="Ex: Engenharia de Software" />
            
            <label style="margin-top: 0.5rem; display: block; font-weight:600; margin-bottom: 0.25rem;">Experiência</label>
            <div style="display:flex; gap:1rem; margin-top:0.5rem;">
                <label><input type="radio" name="exp" value="Júnior" /> Júnior</label>
                <label><input type="radio" name="exp" value="Pleno" /> Pleno</label>
                <label><input type="radio" name="exp" value="Sênior" /> Sênior</label>
            </div>
            
            <label style="margin-top: 0.5rem; display: block; font-weight:600;">Disponibilidade</label>
            <div style="display:flex; gap:1rem; margin-top:0.5rem;">
                <label><input type="radio" name="disp" value="Integral (40h)" /> Integral (40h)</label>
                <label><input type="radio" name="disp" value="Parcial (20h)" /> Parcial (20h)</label>
            </div>

            <label style="margin-top: 0.5rem; display: block; font-weight:600;">Papel no Scrum</label>
            <div style="display:flex; gap:1rem; margin-top:0.5rem;">
                <label><input type="checkbox" id="modal-person-po" /> Product Owner</label>
                <label><input type="checkbox" id="modal-person-sm" /> Scrum Master</label>
            </div>
            
            <button id="btn-submit-person" class="btn btn-primary" style="margin-top: 1rem; width: 100%;" onclick="window.submitNewPerson()">Cadastrar Pessoa</button>
        </div>
        
        <div id="person-tab-manage" style="display: none;">
            <div style="display:flex; flex-direction:column; gap:0.5rem; max-height: 350px; overflow-y:auto; padding-right: 0.5rem;">
                ${AppState.users.map(u => `
                    <div class="glass-panel" style="display:flex; justify-content:space-between; align-items:center; padding: 0.5rem 1rem;">
                        <div>
                            <strong>${u.name}</strong> <span style="color:var(--text-secondary); font-size: 0.85rem;">(${u.role})</span>
                        </div>
                        <div style="display:flex; gap:0.5rem;">
                            <button class="btn btn-glass" style="padding: 0.25rem 0.5rem; font-size: 0.85rem;" onclick="window.editPerson(${u.id})">✏️ Editar</button>
                            <button class="btn btn-glass" style="padding: 0.25rem 0.5rem; font-size: 0.85rem; color: #ef4444;" onclick="window.removePerson(${u.id})">🗑️</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
	const personFooter = `<button class="btn btn-glass" onclick="window.closeModal('modal-add-person')">Fechar</button>`;

	// Modal Prompt
	const promptBody = `
        <p>Abaixo está o texto exato que será enviado para o agente LLM como contexto do estado atual do projeto.</p>
        <textarea id="modal-prompt-textarea" rows="25" readonly style="margin-top: 1rem; font-family: monospace; font-size: 0.85rem; padding: 0.5rem; white-space: pre-wrap;"></textarea>
    `;
	const promptFooter = `<button class="btn btn-glass" onclick="window.closeModal('modal-prompt')">Fechar</button>`;

	// Modal Activity
	const activityBody = `
        <p>Nesta semana eu:</p>
        <select style="margin-bottom: 1rem;">
            <option>Implementei</option>
            <option>Corrigi</option>
            <option>Reuni-me</option>
        </select>
        
        <label>o(a)</label>
        <input type="text" placeholder="Objeto (ex: Endpoint de login)" />
        
        <label style="margin-top: 1rem; display: block;">Houve impedimentos?</label>
        <div style="display:flex; flex-direction:column; gap:0.5rem; margin-top:0.5rem;">
            <label><input type="radio" name="imp" value="none" onchange="document.getElementById('imp-desc').style.display='none'" /> Nenhum</label>
            <label><input type="radio" name="imp" value="resolved" onchange="document.getElementById('imp-desc').style.display='block'; document.getElementById('imp-desc').placeholder='Como foi resolvido?'" /> Sim, foi resolvido</label>
            <label><input type="radio" name="imp" value="pending" onchange="document.getElementById('imp-desc').style.display='block'; document.getElementById('imp-desc').placeholder='Qual é a pendência atual?'" /> Sim, permanece pendente</label>
            
            <textarea id="imp-desc" rows="2" style="display: none; margin-top: 0.5rem;"></textarea>
        </div>
    `;
	const activityFooter = `<button class="btn btn-primary" onclick="window.closeModal('modal-activity')">Registrar</button>`;

	// Modal de Configuração do Projeto
	const configBody = `
        <label>Nome do Projeto</label>
        <input type="text" id="modal-config-name" placeholder="Ex: Pesquisa LLM" />
        
        <label style="margin-top: 0.5rem; display: block; margin-bottom: 0.25rem;">Tipo do Projeto</label>
        <select id="modal-config-type">
            <option value="Desenvolvimento de Software">Desenvolvimento de Software</option>
            <option value="Design de Produto">Design de Produto</option>
            <option value="Arquitetura de Dados">Arquitetura de Dados</option>
            <option value="Outro">Outro</option>
        </select>

        <label style="margin-top: 0.5rem; display: block; margin-bottom: 0.25rem;">Descrição (Resumo)</label>
        <textarea id="modal-config-desc" rows="3" placeholder="Objetivo do projeto..."></textarea>

        <div style="display: flex; gap: 1rem; margin-top: 0.5rem;">
            <div style="flex: 1;">
                <label style="display: block; margin-bottom: 0.25rem;">Alterar Início (Mês/Ano)</label>
                <input type="month" id="modal-config-start" />
            </div>
            <div style="flex: 1;">
                <label style="display: block; margin-bottom: 0.25rem;">Alterar Duração (Meses)</label>
                <input type="number" id="modal-config-duration" min="1" max="24" />
            </div>
        </div>
        
        <label style="margin-top: 1rem; display: block; font-weight:600; margin-bottom: 0.25rem;">Gerenciar Participantes</label>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-bottom: 1rem; max-height: 150px; overflow-y: auto; overflow-x: hidden;" id="modal-config-participants-grid">
            <!-- Injetado dinamicamente -->
        </div>
    `;
	const configFooter = `<button class="btn btn-primary" onclick="window.saveProjectConfig()">Salvar Alterações</button>`;

	// Modal Resumo Executivo
	const execBody = `
        <div id="exec-summary-content" style="display: flex; flex-direction: column; gap: 1rem; max-height: 65vh; overflow-y: auto; padding-right: 0.5rem;">
            <!-- Renderizado dinamicamente via openExecutiveSummary -->
        </div>
    `;
	const execFooter = `
        <button class="btn btn-glass" onclick="window.copyExecutiveSummaryJSON()">📋 Copiar JSON</button>
        <div style="flex:1"></div>
        <button class="btn btn-glass" onclick="window.closeModal('modal-exec-summary')">Fechar</button>
        <button class="btn btn-primary" id="btn-generate-exec-summary">✨ Gerar Resumo Executivo</button>
    `;

	let html = '';
	html += createModalHTML('modal-mcp-config', 'Configuração MCP', mcpBody, mcpFooter);
	html += createModalHTML('modal-add-project', 'Cadastrar Projeto', projectBody, projectFooter);
	html += createModalHTML('modal-project-config', 'Configurações do Projeto', configBody, configFooter);
	html += createModalHTML('modal-add-person', 'Cadastro de Pessoa', personBody, personFooter);
	html += createModalHTML('modal-prompt', 'Visualização do Prompt', promptBody, promptFooter);
	html += createModalHTML('modal-activity', 'Cadastro de Atividade', activityBody, activityFooter);
	html += createModalHTML('modal-exec-summary', 'Resumo Executivo', execBody, execFooter);

	modalRoot.innerHTML = html;
}

// Expõe globalmente
window.openModal = openModal;
window.getInitials = getInitials;

// Modal Handlers Actions
window.resetProjectForm = function () {
	document.getElementById('modal-project-name').value = '';
	document.getElementById('modal-project-type').value = 'Desenvolvimento de Software';
	document.getElementById('modal-project-desc').value = '';
	document.getElementById('modal-project-start').value = '';
	document.getElementById('modal-project-duration').value = '6';
	const checkboxes = document.querySelectorAll('.project-participant-cb');
	checkboxes.forEach(cb => cb.checked = false);
};

window.submitNewProject = function () {
	const name = document.getElementById('modal-project-name').value.trim();
	const type = document.getElementById('modal-project-type').value;
	const desc = document.getElementById('modal-project-desc').value.trim();
	const start = document.getElementById('modal-project-start').value;
	const duration = parseInt(document.getElementById('modal-project-duration').value) || 6;

	const checkboxes = document.querySelectorAll('.project-participant-cb:checked');
	const participants = Array.from(checkboxes).map(cb => parseInt(cb.value));

	if (!name) return alert('Digite o nome do projeto.');
	if (!start) return alert('Selecione o Mês e Ano de Início.');
	if (!desc) return alert('Digite a descrição do projeto.');
	if (participants.length === 0) return alert('Selecione pelo menos um participante para o projeto.');

	const p = createEmptyProject(name, type, desc, participants, start, duration);
	AppState.projects.push(p);
	saveLocal();
	currentProject = p;
	window.resetProjectForm();
	window.closeModal('modal-add-project');
	renderTabs();
	renderMainContent();
};

window.editPerson = function (id) {
	const u = AppState.users.find(x => x.id === id);
	if (!u) return;

	editPersonId = id;

	document.getElementById('modal-person-name').value = u.name;
	document.getElementById('modal-person-avatar').innerText = getInitials(u.name) || '??';

	document.querySelectorAll('input[name="func"]').forEach(r => r.checked = false);
	const funcInput = document.querySelector(`input[name="func"][value="${u.technicalRole}"]`);
	if (funcInput) {
		funcInput.checked = true;
	} else if (u.technicalRole) {
		const otherFunc = document.querySelector(`input[name="func"][value="Outro"]`);
		if (otherFunc) otherFunc.checked = true;
		document.getElementById('modal-person-tech-role-other').value = u.technicalRole;
	}

	document.getElementById('modal-person-area').value = u.area || '';

	document.querySelectorAll('input[name="exp"]').forEach(r => {
		r.checked = (r.value === u.experience);
	});

	document.querySelectorAll('input[name="disp"]').forEach(r => {
		r.checked = (r.value === u.availability);
	});

	document.getElementById('modal-person-po').checked = u.scrumRole && u.scrumRole.includes('Product Owner');
	document.getElementById('modal-person-sm').checked = u.scrumRole && u.scrumRole.includes('Scrum Master');

	document.getElementById('btn-submit-person').innerText = 'Salvar Alterações';

	const addTabBtn = document.querySelector('#person-tab-add').previousElementSibling.querySelector('button.btn-primary') || document.querySelector('.modal-tabs button:first-child');
	window.togglePersonTab('add', addTabBtn);
};

window.submitNewPerson = function () {
	const name = document.getElementById('modal-person-name').value.trim();
	if (!name) return alert('Digite o nome da pessoa.');

	let techRole = '';
	const funcSelected = document.querySelector('input[name="func"]:checked');
	if (funcSelected) {
		techRole = funcSelected.value === 'Outro' ? document.getElementById('modal-person-tech-role-other').value.trim() : funcSelected.value;
	}
	const area = document.getElementById('modal-person-area').value.trim();
	const expSelected = document.querySelector('input[name="exp"]:checked');
	const dispSelected = document.querySelector('input[name="disp"]:checked');

	let scrumRole = [];
	if (document.getElementById('modal-person-po').checked) scrumRole.push('Product Owner');
	if (document.getElementById('modal-person-sm').checked) scrumRole.push('Scrum Master');

	if (editPersonId) {
		const u = AppState.users.find(x => x.id === editPersonId);
		if (u) {
			u.name = name;
			u.technicalRole = techRole;
			u.area = area;
			u.experience = expSelected ? expSelected.value : '';
			u.availability = dispSelected ? dispSelected.value : '';
			u.scrumRole = scrumRole.join(', ');
		}
		editPersonId = null;
		document.getElementById('btn-submit-person').innerText = 'Cadastrar Pessoa';
		alert(`Usuário ${name} atualizado com sucesso!`);
	} else {
		const u = {
			id: Date.now(),
			name,
			role: "user",
			technicalRole: techRole,
			area: area,
			experience: expSelected ? expSelected.value : '',
			availability: dispSelected ? dispSelected.value : '',
			scrumRole: scrumRole.join(', '),
			photoUrl: ''
		};
		AppState.users.push(u);
		if (!currentUser) currentUser = u;
		alert(`Usuário ${name} cadastrado com sucesso!`);
	}

	saveLocal();
	initApp();
};

window.removePerson = function (id) {
	if (id === 1) return alert('Não é possível remover o administrador.');
	if (!confirm('Tem certeza que deseja excluir esta pessoa?')) return;

	const idx = AppState.users.findIndex(u => u.id === id);
	if (idx > -1) {
		AppState.users.splice(idx, 1);
		if (currentUser && currentUser.id === id) currentUser = AppState.users[0];
		saveLocal();
		initApp();
	}
};

window.generateSystemPrompt = function (targetMonthIndex = -1) {
	if (!currentProject) return "Nenhum projeto selecionado.";

	let prompt = `==========================================================\n`;
	prompt += `🤖 INSTRUÇÕES DE ATUAÇÃO E PAPEL\n`;
	prompt += `==========================================================\n`;
	prompt += `Você é um Analista de Conformidade de Projetos Ágeis especializado em projetos de Pesquisa & Desenvolvimento (P&D).\n`;
	prompt += `Sua responsabilidade NÃO é reescrever os relatos.\n`;
	prompt += `Sua responsabilidade é interpretar o contexto do projeto e produzir informações úteis para apoiar a tomada de decisão do gestor.\n\n`;
	prompt += `Considere sempre: descrição do projeto, entregáveis mensais, KPIs, critérios de aceite, composição do time, papéis dos membros, relatos semanais, histórico das semanas anteriores e situação temporal do projeto.\n`;
	prompt += `Nunca faça julgamentos baseados apenas em quantidade de texto. Sempre utilize as evidências encontradas nos relatos. Quando não houver evidência suficiente, informe explicitamente que não há contexto suficiente.\n`;
	prompt += `Nunca invente atividades. Nunca assuma que algo foi realizado se não existir evidência.\n\n`;

	prompt += `==========================================================\n`;
	prompt += `🔍 ORDEM DE ANÁLISE\n`;
	prompt += `==========================================================\n`;
	prompt += `1. Entender o projeto: objetivo, entregável, KPI esperado.\n`;
	prompt += `2. Entender o momento temporal do projeto: mês atual, semanas passadas e restantes.\n`;
	prompt += `3. Verificar conformidade: as atividades caminham em direção ao entregável?\n`;
	prompt += `4. Avaliar o progresso geral: 🟢 Conforme, 🟡 Atenção, ou 🔴 Em risco.\n`;
	prompt += `5. Identificar riscos inferidos ou explícitos: cronograma, comunicação, gestão, técnico, qualidade.\n`;
	prompt += `6. Detectar inconsistências de papéis e falta de contexto nos relatos ("Implementei" não diz nada).\n`;
	prompt += `7. Verificar cobertura do time e ausência de membros (ex: "X membros não registraram atividades").\n`;
	prompt += `8. Identificar padrões recorrentes (ex: "Segunda semana seguida aguardando acesso").\n`;
	prompt += `9. Produzir recomendações e sugestões de negociação de escopo caso necessário.\n\n`;

	if (targetMonthIndex >= 0) {
		prompt += `==========================================================\n`;
		prompt += `🎯 FOCO DA ANÁLISE ATUAL\n`;
		prompt += `==========================================================\n`;
		prompt += `Concentre o seu resumo executivo e a sua avaliação no momento atual do seguinte mês:\n`;
		prompt += `👉 ${currentProject.months[targetMonthIndex].name.toUpperCase()}\n\n`;
	}

	prompt += `==========================================================\n`;
	prompt += `📋 CONTEXTO DO PROJETO\n`;
	prompt += `==========================================================\n`;
	prompt += `🔸 Nome: ${currentProject.name}\n`;
	prompt += `🔸 Tipo: ${currentProject.type}\n`;
	prompt += `🔸 Descrição:\n   ${currentProject.description.split('\\n').join('\\n   ')}\n\n`;

	if (currentProject.participants && currentProject.participants.length > 0) {
		let parts = currentProject.participants.map(pid => {
			let u = AppState.users.find(x => x.id === pid);
			if (u) return `[${u.name}] Papel: ${u.technicalRole || '-'} | Área: ${u.area || '-'} | Exp.: ${u.experience || '-'} | Scrum: ${u.scrumRole || 'Nenhum'}`;
			return `[Participante Desconhecido ID ${pid}]`;
		});
		prompt += `👥 EQUIPE ALOCADA:\n  * ${parts.join('\\n  * ')}\n\n`;
	} else {
		prompt += `👥 EQUIPE ALOCADA: Nenhum participante vinculado.\n\n`;
	}

	prompt += `==========================================================\n`;
	prompt += `🚀 RELATOS E ATIVIDADES\n`;
	prompt += `==========================================================\n\n`;

	currentProject.months.forEach(m => {
		let hasData = false;
		let mText = `📅 --- ${m.name.toUpperCase()} ---\n`;
		mText += `    Status: ${m.status}\n`;
		mText += `    🎯 Entregas: ${m.deliverables || '-'}\n`;
		mText += `    📈 KPIs: ${m.kpis || '-'}\n\n`;

		m.weeks.forEach(w => {
			if (w.activities.length > 0 || (w.impediment && w.impediment !== 'Nenhum')) {
				hasData = true;
				mText += `    ⏳ SEMANA ${w.weekNumber}:\n`;
				if (w.impediment && w.impediment !== 'Nenhum') {
					mText += `       ⚠️ IMPEDIMENTO (${w.impediment}): ${w.impedimentText}\n`;
				}
				w.activities.forEach((a, aIdx) => {
					if (a.verb === 'Selecione...') return;

					let authorStr = "Membro da equipe";
					let otherParticipants = [];
					if (a.participants && a.participants.length > 0) {
						const u = AppState.users.find(x => x.id === a.participants[0]);
						if (u) {
							authorStr = `${u.name} - ${u.technicalRole || 'Usuário'}`;
							if (u.area) authorStr += ` (${u.area})`;
						}
						otherParticipants = a.participants.slice(1);
					}

					let aStr = `       ✅ [${authorStr}]: ${a.verb}`;

					let isCom = false;
					if (Object.keys(VERB_TAXONOMY).length > 0) {
						isCom = VERB_TAXONOMY['Comunicação'].verbs.includes(a.verb);
					}

					if (isCom && otherParticipants.length > 0) {
						aStr += ` com ${otherParticipants.join(', ')}`;
					}

					if (a.text1.trim()) {
						if (isCom) {
							aStr += ` para ${a.text1}`;
						} else {
							aStr += ` ${a.text1}`;
						}
					} else {
						aStr += ` [Descrição Vazia]`;
					}

					if (a.text2) aStr += ` - ${a.text2}`;

					mText += aStr + '\n';
				});
				mText += '\n';
			}
		});

		if (!hasData) {
			prompt += mText + `    [Nenhuma atividade registrada neste mês]\n\n`;
		} else {
			prompt += mText;
		}
	});

	prompt += `==========================================================\n`;
	prompt += `📤 FORMATO DE SAÍDA EXIGIDO\n`;
	prompt += `==========================================================\n`;
	prompt += `Você deve retornar EXCLUSIVAMENTE um objeto JSON válido. Não inclua textos soltos ou marcações de markdown antes ou depois.\n`;
	prompt += `Use a seguinte estrutura obrigatória:\n`;
	prompt += `{
  "status_geral": "🟢 Conforme" | "🟡 Atenção" | "🔴 Em risco",
  "status_resumo": "Resumo executivo em até 5 linhas focando no mês alvo.",
  "evidencias": ["Evidência 1", "Evidência 2"],
  "conformidade_aderencia": "Alta" | "Média" | "Baixa" | "Nenhuma",
  "conformidade_justificativa": "Justificativa da aderência com base nos relatos.",
  "kpis": [
    { "nome": "Nome do KPI", "status": "Conforme" | "Parcial" | "Sem evidência" | "Em risco", "justificativa": "..." }
  ],
  "riscos": [
    { "risco": "Nome do risco", "impacto": "Alto" | "Médio" | "Baixo", "probabilidade": "Alta" | "Média" | "Baixa", "justificativa": "..." }
  ],
  "pontos_atencao": ["Ponto de atenção 1", "Ponto de atenção 2"],
  "proximas_acoes": {
     "Gestor": ["Ação 1"],
     "Equipe": ["Ação 2"]
  },
  "necessidade_negociacao": "Descreva se necessário negociar prazo/escopo (ou string vazia se não).",
  "limitacoes": "Limitações da sua análise baseado no que faltou de contexto nos relatos.",
  "confianca": "Alta" | "Média" | "Baixa",
  "confianca_justificativa": "Por que o seu índice de confiança é este?"
}\n`;

	return prompt.trim() + '\n';
};

window.showPrompt = function () {
	window.openModal('modal-prompt');
	setTimeout(() => {
		const ta = document.getElementById('modal-prompt-textarea');
		if (ta) ta.value = window.generateSystemPrompt();
	}, 50);
};

window.openProjectConfig = function () {
	if (!currentProject) return;

	document.getElementById('modal-config-name').value = currentProject.name || '';
	document.getElementById('modal-config-type').value = currentProject.type || 'Desenvolvimento de Software';
	document.getElementById('modal-config-desc').value = currentProject.description || '';
	document.getElementById('modal-config-start').value = currentProject.startMonthStr || '';
	document.getElementById('modal-config-duration').value = currentProject.duration || 6;

	const grid = document.getElementById('modal-config-participants-grid');
	grid.innerHTML = AppState.users.map(u => {
		const isChecked = currentProject.participants && currentProject.participants.includes(u.id);
		return `
            <label class="nl-participant-item" style="border: 1px solid rgba(255,255,255,0.1); padding: 0.5rem; border-radius: var(--radius-sm); cursor: pointer; display: flex; align-items: center; gap: 0.5rem; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;">
                <input type="checkbox" class="config-participant-cb" value="${u.id}" ${isChecked ? 'checked' : ''} />
                <span style="overflow: hidden; text-overflow: ellipsis;" title="${u.name} (${u.role === 'admin' ? 'Gestor' : u.technicalRole || 'User'})">${u.name} <small style="opacity:0.7">(${u.role === 'admin' ? 'Gestor' : u.technicalRole || 'User'})</small></span>
            </label>
        `;
	}).join('');

	window.openModal('modal-project-config');
};

window.saveProjectConfig = function () {
	if (!currentProject) return;

	const newName = document.getElementById('modal-config-name').value.trim();
	const newType = document.getElementById('modal-config-type').value;
	const newDesc = document.getElementById('modal-config-desc').value.trim();
	const newStart = document.getElementById('modal-config-start').value;
	const newDuration = parseInt(document.getElementById('modal-config-duration').value) || 6;

	const checkboxes = document.querySelectorAll('.config-participant-cb:checked');
	const participants = Array.from(checkboxes).map(cb => parseInt(cb.value));

	if (!newName) return alert('Digite o nome do projeto.');
	if (!newStart) return alert('Selecione o Mês/Ano Início.');
	if (participants.length === 0) return alert('Selecione pelo menos um participante.');

	// Atualizar timeline
	const modified = rebuildProjectTimeline(currentProject, newStart, newDuration);
	if (!modified) return; // O usuário cancelou a exclusão no prompt de confirmação

	currentProject.name = newName;
	currentProject.type = newType;
	currentProject.description = newDesc;
	currentProject.participants = participants;

	saveLocal();
	window.closeModal('modal-project-config');
	renderMainContent();
	renderTabs();
};

// --- MCP Config ---
window.updateMcpModels = async function (isManual = false) {
	const provider = document.getElementById('mcp-provider').value;
	const modelSelect = document.getElementById('mcp-model');
	const apiKey = document.getElementById('mcp-apikey').value;

	let btn = null;
	if (isManual) {
		btn = document.querySelector('button[onclick="window.updateMcpModels(true)"]');
		if (btn) btn.innerText = '⏳ Buscando...';
	}

	// Preserva o valor selecionado caso seja uma atualização da lista
	const currentSelection = modelSelect.value;

	if (provider === 'OpenAI') {
		modelSelect.innerHTML = '<option value="gpt-4.5-turbo">gpt-4.5-turbo</option><option value="gpt-4o">gpt-4o</option><option value="gpt-4o-mini">gpt-4o-mini</option>';
		if (isManual && btn) {
			btn.innerText = '🔄 Listar Modelos';
			alert("A OpenAI não fornece um endpoint público simples no navegador para listar modelos. As opções padrão foram carregadas!");
		}
	} else {
		modelSelect.innerHTML = '<option value="gemini-3.5-flash">gemini-3.5-flash</option><option value="gemini-3.1-pro">gemini-3.1-pro</option><option value="gemini-3-flash-preview">gemini-3-flash-preview</option><option value="gemini-1.5-pro">gemini-1.5-pro</option>';

		if (apiKey && apiKey.trim() !== '') {
			try {
				const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
				const res = await fetch(url);
				if (res.ok) {
					const data = await res.json();
					if (data.models && data.models.length > 0) {
						modelSelect.innerHTML = data.models
							.filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"))
							.map(m => `<option value="${m.name.replace('models/', '')}">${m.displayName} (${m.version || m.name.replace('models/', '')})</option>`)
							.join('');
						if (isManual) alert("✅ Modelos atualizados com sucesso direto da API do Gemini!");
					} else if (isManual) {
						alert("⚠️ Nenhum modelo compatível encontrado na sua conta.");
					}
				} else {
					const err = await res.text();
					if (isManual) alert("❌ Erro ao buscar modelos: Chave inválida ou erro na API.");
				}
			} catch (e) {
				console.warn("Não foi possível buscar modelos dinâmicos do Gemini", e);
				if (isManual) alert("❌ Erro de rede ao buscar modelos do Gemini.");
			}
		} else if (isManual) {
			alert("⚠️ Insira uma API Key válida do Gemini antes de buscar os modelos.");
		}
	}

	// Tenta re-selecionar
	if (currentSelection) {
		const optionExists = Array.from(modelSelect.options).some(opt => opt.value === currentSelection);
		if (optionExists) modelSelect.value = currentSelection;
	}

	if (isManual && btn) btn.innerText = '🔄 Listar Modelos';
};

window.openMcpConfig = function () {
	const configStr = localStorage.getItem('conforma_mcp_config');
	if (configStr) {
		try {
			const config = JSON.parse(configStr);
			document.getElementById('mcp-provider').value = config.provider || 'Gemini';
			window.updateMcpModels();
			document.getElementById('mcp-model').value = config.model || (config.provider === 'OpenAI' ? 'gpt-4o' : 'gemini-1.5-pro');
			document.getElementById('mcp-apikey').value = config.apiKey || '';
			document.getElementById('mcp-temperature').value = config.temperature || '0.2';
		} catch (e) {
			console.error("Erro ao ler config do MCP", e);
		}
	} else {
		window.updateMcpModels();
	}
	window.openModal('modal-mcp-config');
};

window.saveMcpConfig = function () {
	const config = {
		provider: document.getElementById('mcp-provider').value,
		model: document.getElementById('mcp-model').value,
		apiKey: document.getElementById('mcp-apikey').value,
		temperature: document.getElementById('mcp-temperature').value
	};
	localStorage.setItem('conforma_mcp_config', JSON.stringify(config));
	window.closeModal('modal-mcp-config');
	alert("Configurações do MCP salvas com sucesso!");
};

// --- Resumo Executivo ---
window.copyExecutiveSummaryJSON = function () {
	if (!currentProject) return;
	// Tenta achar o mês aberto lendo um atributo se precisasse, mas como está no modal atual...
    // Vou recuperar pelo botão que guarda o index, ou pego a última gerada (já tá no currentProject)
    // Para simplificar, vou iterar os meses ou o ideal era salvar o activeMonthIndex no estado global.
    // Como a tela de manager view atual tem os botões passando mIndex, vou puxar do DOM o ID se possível, 
    // mas a forma mais segura é varrer o DOM ou usar o btn.onclick antigo pra extrair.
    // Pra contornar, vou usar um campo hidden ou atributo.
    // Como estamos sem tempo, vou fazer um hackzinho: o botão Generate tem `onclick = () => window.generateExecutiveSummary(mIndex)`
    // Posso armazenar o active exec summary no objeto AppState temporariamente.
    if(window._lastExecSummaryJSON) {
        navigator.clipboard.writeText(JSON.stringify(window._lastExecSummaryJSON, null, 2))
            .then(() => alert('JSON copiado com sucesso!'))
            .catch(err => console.error('Erro ao copiar JSON:', err));
    } else {
        alert('Nenhum JSON disponível para copiar.');
    }
};

window.openExecutiveSummary = function (mIndex) {
	if (!currentProject) return;
	const month = currentProject.months[mIndex];

	const contentDiv = document.getElementById('exec-summary-content');

	if (month.executiveSummary) {
        window._lastExecSummaryJSON = month.executiveSummary;
		renderExecutiveSummary(month.executiveSummary, contentDiv);
	} else {
        window._lastExecSummaryJSON = null;
		contentDiv.innerHTML = `
			<div style="text-align: center; padding: 2rem;">
				<div style="font-size: 3rem; margin-bottom: 1rem;">🤖</div>
				<h3 style="margin-bottom: 0.5rem;">Nenhum resumo gerado</h3>
				<p style="color: var(--text-secondary);">Clique no botão abaixo para gerar uma análise com IA focada neste mês.</p>
			</div>
		`;
	}

	const btnGenerate = document.getElementById('btn-generate-exec-summary');
	btnGenerate.onclick = () => window.generateExecutiveSummary(mIndex);
	btnGenerate.disabled = false;
	btnGenerate.innerText = '✨ Gerar Resumo Executivo';

	window.openModal('modal-exec-summary');
};

window.generateExecutiveSummary = async function (mIndex) {
	if (!currentProject) return;
	const month = currentProject.months[mIndex];

	const btnGenerate = document.getElementById('btn-generate-exec-summary');
	btnGenerate.disabled = true;
	btnGenerate.innerText = '⏳ Analisando dados...';

	const contentDiv = document.getElementById('exec-summary-content');
	contentDiv.innerHTML = `
		<div style="text-align: center; padding: 3rem;">
			<div class="loader" style="width:40px; height:40px; border:4px solid rgba(0,0,0,0.1); border-left-color:var(--color-primary); border-radius:50%; animation:spin 1s linear infinite; margin: 0 auto 1rem;"></div>
			<style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
			<p>A Inteligência Artificial está analisando os relatos de <b>${month.name}</b>...</p>
			<p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.5rem;">Aguarde, isso pode levar alguns segundos.</p>
		</div>
	`;

	try {
		const promptText = window.generateSystemPrompt(mIndex);
		const jsonResult = await generateExecutiveSummaryAPI(promptText);

		month.executiveSummary = jsonResult;
        window._lastExecSummaryJSON = jsonResult;
		saveLocal();

		renderExecutiveSummary(jsonResult, contentDiv);
		btnGenerate.innerText = '✨ Regerar Resumo';
		btnGenerate.disabled = false;
	} catch (error) {
		contentDiv.innerHTML = `
			<div style="padding: 1rem; background: rgba(239, 68, 68, 0.1); border-left: 4px solid var(--color-danger); border-radius: var(--radius-sm);">
				<h4 style="color: var(--color-danger); margin-bottom: 0.5rem;">Erro na Geração</h4>
				<p>${error.message}</p>
			</div>
		`;
		btnGenerate.innerText = 'Tentar Novamente';
		btnGenerate.disabled = false;
	}
};

function renderExecutiveSummary(data, container) {
	// Cria uma grid estilo Bento para exibir o JSON

	let kpiHtml = data.kpis.map(k => {
		let color = 'var(--text-secondary)';
		if (k.status === 'Conforme') color = 'var(--color-success)';
		if (k.status === 'Parcial') color = 'var(--color-warning)';
		if (k.status === 'Em risco') color = 'var(--color-danger)';

		return `
		<div style="border: 1px solid rgba(0,0,0,0.1); padding: 0.75rem; border-radius: var(--radius-sm); margin-bottom: 0.5rem;">
			<div style="display:flex; justify-content: space-between; margin-bottom: 0.25rem;">
				<span style="font-weight: 500;">${k.nome}</span>
				<span style="color: ${color}; font-weight: 500; font-size:0.85rem;">${k.status}</span>
			</div>
			<div style="font-size: 0.85rem; color: var(--text-secondary);">${k.justificativa || ''}</div>
		</div>`;
	}).join('');

	let riscosHtml = data.riscos.map(r => `
		<tr style="border-bottom: 1px solid rgba(0,0,0,0.05);">
			<td style="padding: 0.5rem 0;"><b>${r.risco || '-'}</b></td>
			<td style="padding: 0.5rem 0;">${r.impacto ? `<span style="background: rgba(0,0,0,0.05); padding: 0.1rem 0.4rem; border-radius: 4px; font-size:0.8rem;">Imp: ${r.impacto}</span>` : ''}</td>
			<td style="padding: 0.5rem 0;">${r.probabilidade ? `<span style="background: rgba(0,0,0,0.05); padding: 0.1rem 0.4rem; border-radius: 4px; font-size:0.8rem;">Prob: ${r.probabilidade}</span>` : ''}</td>
		</tr>
		${r.justificativa ? `
		<tr style="border-bottom: 1px solid rgba(0,0,0,0.1);">
			<td colspan="3" style="padding-bottom: 0.5rem; font-size: 0.85rem; color: var(--text-secondary);">${r.justificativa}</td>
		</tr>` : ''}
	`).join('');

	let acoesHtml = Object.keys(data.proximas_acoes).map(papel => {
		let list = data.proximas_acoes[papel].map(a => `<li style="margin-bottom:0.25rem;">${a}</li>`).join('');
		return `<div style="margin-bottom:0.75rem;"><b>${papel}</b><ul style="margin: 0.25rem 0 0 1.25rem; font-size: 0.9rem; color: var(--text-secondary);">${list}</ul></div>`;
	}).join('');

	let statusBg = 'rgba(0,0,0,0.05)';
	if (data.status_geral.includes('Conforme')) statusBg = 'rgba(16, 185, 129, 0.15)';
	else if (data.status_geral.includes('Atenção')) statusBg = 'rgba(245, 158, 11, 0.15)';
	else if (data.status_geral.includes('risco')) statusBg = 'rgba(239, 68, 68, 0.15)';

	container.innerHTML = `
		<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
			
			<div class="glass-panel" style="background: ${statusBg}; padding: 1.25rem; border: none;">
				<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.5rem; opacity: 0.8; font-weight:600;">Status Geral</div>
				<div style="font-size: 1.5rem; font-weight: 600; margin-bottom: 0.75rem;">${data.status_geral}</div>
				<p style="font-size: 0.95rem; line-height: 1.4;">${data.status_resumo}</p>
			</div>
			
			<div class="glass-panel" style="padding: 1.25rem;">
				<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.75rem; color: var(--text-secondary); font-weight:600;">Conformidade c/ Entregável</div>
				<div style="font-size: 1.1rem; font-weight: 600; margin-bottom: 0.5rem;">Aderência: ${data.conformidade_aderencia}</div>
				<p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.4;">${data.conformidade_justificativa}</p>
			</div>
			
			<div class="glass-panel" style="padding: 1.25rem;">
				<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.75rem; color: var(--text-secondary); font-weight:600;">Situação dos KPIs</div>
				${kpiHtml || '<div style="font-size:0.9rem; color:var(--text-secondary);">Sem KPIs avaliados.</div>'}
			</div>

			<div class="glass-panel" style="padding: 1.25rem;">
				<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.75rem; color: var(--text-secondary); font-weight:600;">Principais Riscos</div>
				<table style="width: 100%; border-collapse: collapse;">
					${riscosHtml || '<tr><td style="font-size:0.9rem; color:var(--text-secondary);">Sem riscos identificados.</td></tr>'}
				</table>
			</div>

			<div class="glass-panel" style="padding: 1.25rem; grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
				<div>
					<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.75rem; color: var(--text-secondary); font-weight:600;">Próximas Ações (Recomendações)</div>
					${acoesHtml || '<div style="font-size:0.9rem; color:var(--text-secondary);">Sem recomendações.</div>'}
				</div>
				<div>
					<div style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 0.75rem; color: var(--text-secondary); font-weight:600;">Pontos de Atenção & Evidências</div>
					<ul style="margin: 0 0 1rem 1.25rem; font-size: 0.9rem; color: var(--text-secondary);">
						${data.pontos_atencao.map(p => `<li style="margin-bottom:0.25rem;">${p}</li>`).join('')}
					</ul>
					${data.necessidade_negociacao ? `
					<div style="background: rgba(245, 158, 11, 0.1); padding: 0.75rem; border-radius: 6px;">
						<b>⚠️ Sugestão de Negociação:</b> <span style="font-size:0.9rem;">${data.necessidade_negociacao}</span>
					</div>` : ''}
				</div>
			</div>
			
			<div style="grid-column: 1 / -1; display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-secondary); padding: 0.5rem; border-top: 1px solid rgba(0,0,0,0.1);">
				<div style="flex:1;"><b>Confiança da Análise:</b> ${data.confianca} (${data.confianca_justificativa})</div>
				<div style="flex:1; text-align:right;"><b>Limitações:</b> ${data.limitacoes}</div>
			</div>

		</div>
	`;
}

// Inicializa a App
document.addEventListener('DOMContentLoaded', initApp);
