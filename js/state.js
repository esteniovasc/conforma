export const defaultState = {
    users: [
        { id: 1, name: "Gestor - Admin", role: "admin", technicalRole: "Gestão", area: "Operações", photoUrl: "" }
    ],
    projects: []
};

// Singleton AppState
export let AppState = { ...defaultState };

// Functions
export function loadLocal() {
    const saved = localStorage.getItem('conforma_state');
    if (saved) {
        try {
            AppState = JSON.parse(saved);
            console.log("State loaded from localStorage");
        } catch(e) {
            console.error("Error parsing localStorage state", e);
            AppState = JSON.parse(JSON.stringify(defaultState));
        }
    } else {
        AppState = JSON.parse(JSON.stringify(defaultState));
    }
}

export function saveLocal() {
    localStorage.setItem('conforma_state', JSON.stringify(AppState));
}

export function exportJson() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(AppState, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", "conforma_portfolio.json");
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
}

export function importJson(jsonString) {
    try {
        const parsed = JSON.parse(jsonString);
        if(parsed && parsed.users && parsed.projects) {
            AppState = parsed;
            saveLocal();
            return true;
        } else {
            alert("Formato de arquivo JSON inválido para o Conforma.");
            return false;
        }
    } catch(e) {
        alert("Erro ao ler o arquivo JSON.");
        return false;
    }
}

export function createEmptyProject(name, type, description, participants, startMonthStr = '', duration = 6) {
    let startYear = new Date().getFullYear();
    let startMonth = new Date().getMonth(); // 0-11
    
    if (startMonthStr) {
        const parts = startMonthStr.split('-');
        if(parts.length === 2) {
            startYear = parseInt(parts[0]);
            startMonth = parseInt(parts[1]) - 1;
        }
    }

    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const generatedMonths = [];

    for (let i = 0; i < duration; i++) {
        let y = startYear + Math.floor((startMonth + i) / 12);
        let m = (startMonth + i) % 12;
        let mName = `Mês ${i + 1} (${monthNames[m]} ${y})`;
        
        generatedMonths.push({
            name: mName,
            status: i === 0 ? "Em andamento" : "Planejado",
            deliverables: "",
            kpis: "",
            weeks: [
                { weekNumber: 1, activities: [], impediment: "Nenhum", impedimentText: "" },
                { weekNumber: 2, activities: [], impediment: "Nenhum", impedimentText: "" },
                { weekNumber: 3, activities: [], impediment: "Nenhum", impedimentText: "" },
                { weekNumber: 4, activities: [], impediment: "Nenhum", impedimentText: "" }
            ]
        });
    }

    const newProject = {
        id: Date.now(),
        name,
        type,
        description,
        participants,
        startMonthStr,
        duration,
        months: generatedMonths
    };

    return newProject;
}

export function rebuildProjectTimeline(project, newStartMonthStr, newDuration) {
    // Retorna false se o usuário cancelar, true se for modificado
    if (newDuration < project.months.length) {
        let hasData = false;
        for (let i = newDuration; i < project.months.length; i++) {
            project.months[i].weeks.forEach(w => {
                if (w.activities.length > 0 || (w.impediment && w.impediment !== 'Nenhum')) {
                    hasData = true;
                }
            });
        }
        if (hasData) {
            if(!confirm("Atenção: Você está reduzindo o número de meses, e alguns dos meses removidos já contêm atividades ou impedimentos registrados. Deseja apagá-los definitivamente?")) {
                return false;
            }
        }
        project.months.splice(newDuration);
    }

    let startYear = new Date().getFullYear();
    let startMonth = new Date().getMonth();
    
    if (newStartMonthStr) {
        const parts = newStartMonthStr.split('-');
        if(parts.length === 2) {
            startYear = parseInt(parts[0]);
            startMonth = parseInt(parts[1]) - 1;
        }
    }

    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    for (let i = 0; i < newDuration; i++) {
        let y = startYear + Math.floor((startMonth + i) / 12);
        let m = (startMonth + i) % 12;
        let mName = `Mês ${i + 1} (${monthNames[m]} ${y})`;

        if (i < project.months.length) {
            project.months[i].name = mName;
        } else {
            project.months.push({
                name: mName,
                status: "Planejado",
                deliverables: "",
                kpis: "",
                weeks: [
                    { weekNumber: 1, activities: [], impediment: "Nenhum", impedimentText: "" },
                    { weekNumber: 2, activities: [], impediment: "Nenhum", impedimentText: "" },
                    { weekNumber: 3, activities: [], impediment: "Nenhum", impedimentText: "" },
                    { weekNumber: 4, activities: [], impediment: "Nenhum", impedimentText: "" }
                ]
            });
        }
    }
    
    project.startMonthStr = newStartMonthStr;
    project.duration = newDuration;
    return true;
}

export const mockState = {
    users: [
        { id: 1, name: "Gestor - Admin", role: "admin", technicalRole: "Gestão", area: "Operações", photoUrl: "" },
        { id: 2, name: "Pedro", role: "user", technicalRole: "Desenvolvedor", area: "Engenharia de Software", photoUrl: "" },
        { id: 3, name: "Yasmin", role: "user", technicalRole: "Pesquisador", area: "P&D", photoUrl: "" }
    ],
    projects: [
        {
            id: 1,
            name: "Sistema de Cadastro",
            type: "P&D",
            description: "Um sistema inovador de cadastro.",
            participants: [2, 3],
            months: [
                {
                    index: 1,
                    name: "Mês 1 (Jan)",
                    status: "Concluído",
                    deliverables: "Arquitetura Base",
                    kpis: "Ambiente no ar",
                    weeks: [
                        { weekNumber: 1, activities: [], impediment: "Nenhum", impedimentText: "" },
                        { weekNumber: 2, activities: [], impediment: "Nenhum", impedimentText: "" },
                        { weekNumber: 3, activities: [], impediment: "Nenhum", impedimentText: "" },
                        { weekNumber: 4, activities: [], impediment: "Nenhum", impedimentText: "" }
                    ]
                },
                {
                    index: 2,
                    name: "Mês 2 (Fev)",
                    status: "Em andamento",
                    deliverables: "Interface Visual",
                    kpis: "Telas validadas",
                    weeks: [
                        { weekNumber: 1, activities: [], impediment: "Nenhum", impedimentText: "" },
                        { weekNumber: 2, activities: [], impediment: "Nenhum", impedimentText: "" },
                        { 
                            weekNumber: 3, 
                            activities: [
                                { verb: 'Implementei', text1: 'Interface de Cadastro', text2: '', participants: [] }
                            ], 
                            impediment: "Nenhum", impedimentText: "" 
                        },
                        { weekNumber: 4, activities: [], impediment: "Nenhum", impedimentText: "" }
                    ]
                }
            ]
        }
    ]
};
