import { COLOR_PRESETS } from './constantes.js';
import { formatFrenchDate, getMonthDatesGrid, getWeekDatesMondayFirst, toIsoDate } from './dates.js';
import { localeCourante } from './i18n.js';
import { escapeHtml } from './utilitaires.js';

export function afficherCalendrier(etat, analyse, panneau) {
    const titleEl = document.getElementById('planner-period-title');
    if (!titleEl) return;

    titleEl.textContent = panneau.cursorDate.toLocaleDateString(localeCourante(), {
        month: 'long',
        year: 'numeric'
    });

    const todayIso = toIsoDate(new Date());
    const datesList = panneau.view === 'week'
        ? getWeekDatesMondayFirst(panneau.cursorDate)
        : getMonthDatesGrid(panneau.cursorDate);

    const calGrid = document.getElementById('planner-calendar-grid');
    calGrid.innerHTML = datesList.map(dateObj => {
        const iso = toIsoDate(dateObj);
        const tasks = etat.studyPlan[iso] || [];
        const total = tasks.length;
        const doneCount = tasks.filter(t => t.done).length;
        const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
        const isSelected = iso === panneau.selectedDate;
        const isToday = iso === todayIso;
        const inCurrentMonth = dateObj.getMonth() === panneau.cursorDate.getMonth();
        const allComplete = total > 0 && pct === 100;

        let cellStyle = 'bg-white border-slate-200 hover:border-brand-400';
        if (allComplete) {
            cellStyle = 'bg-emerald-50/80 border-emerald-400';
        } else if (isSelected) {
            cellStyle = 'bg-brand-50/70 border-brand-600 ring-2 ring-brand-500/20';
        } else if (!inCurrentMonth && panneau.view === 'month') {
            cellStyle = 'bg-slate-50/60 border-slate-100 opacity-55';
        }

        const minHeight = panneau.view === 'week' ? 'min-h-[116px]' : 'min-h-[82px]';

        return `
            <button type="button" data-action="planner-select-day" data-date="${iso}" class="${minHeight} p-2 sm:p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${cellStyle}">
                <div class="flex items-center justify-between w-full">
                    <span class="text-xs sm:text-sm font-extrabold ${isToday ? 'w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center' : 'text-navy-900'}">
                        ${dateObj.getDate()}
                    </span>
                    ${total > 0 ? `
                        <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${allComplete ? 'bg-emerald-500 text-white' : 'bg-indigo-100 text-brand-700'}">
                            ${allComplete ? '✓' : total}
                        </span>
                    ` : ''}
                </div>

                ${total > 0 ? `
                    <div class="w-full space-y-1 mt-2">
                        <div class="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                            <div class="h-full ${allComplete ? 'bg-emerald-500' : 'bg-brand-500'}" style="width: ${pct}%"></div>
                        </div>
                        <span class="block text-[10px] font-bold ${allComplete ? 'text-emerald-700' : 'text-slate-500'} truncate">
                            ${allComplete ? 'Termine !' : `${pct}% fait`}
                        </span>
                    </div>
                ` : '<span class="text-[10px] text-slate-300">--</span>'}
            </button>
        `;
    }).join('');

    // Compteur de regularite
    const streak = analyse.planification.streak;
    document.getElementById('planner-streak-count').textContent = streak;
    const dotsEl = document.getElementById('planner-streak-dots');
    dotsEl.innerHTML = Array.from({ length: 5 }, (_, idx) =>
        `<span class="w-2.5 h-2.5 rounded-full ${idx < streak ? 'bg-amber-500' : 'bg-slate-200'}"></span>`
    ).join('');

    // Formulaire d'ajout rapide
    const subSel = document.getElementById('planner-task-subject');
    if (subSel) {
        const prev = subSel.value;
        subSel.innerHTML = etat.subjects.map(s =>
            `<option value="${s.id}">${escapeHtml(s.name)} (Coeff. ${s.weight})</option>`
        ).join('');
        if (prev && etat.subjects.some(s => s.id === prev)) subSel.value = prev;
    }
    document.getElementById('planner-quick-date-label').textContent = formatFrenchDate(panneau.selectedDate);

    // Liste des taches du jour selectionne
    const dayTasks = etat.studyPlan[panneau.selectedDate] || [];
    const dayDone = dayTasks.filter(t => t.done).length;
    const dayPct = dayTasks.length > 0 ? Math.round((dayDone / dayTasks.length) * 100) : 0;

    document.getElementById('planner-selected-day-title').textContent = `Programme du ${formatFrenchDate(panneau.selectedDate)}`;
    const pillEl = document.getElementById('planner-day-progress-pill');
    pillEl.textContent = `${dayPct} % termine`;
    pillEl.className = dayPct === 100 && dayTasks.length > 0
        ? 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800'
        : 'px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-700';
    document.getElementById('planner-day-progress-bar').style.width = `${dayPct}%`;

    const listEl = document.getElementById('planner-tasks-list');
    if (dayTasks.length === 0) {
        listEl.innerHTML = `
            <div class="p-6 rounded-2xl border-2 border-dashed border-slate-200 text-center space-y-2">
                <p class="text-sm font-bold text-slate-700">Aucune seance prevue pour cette journee</p>
                <p class="text-xs text-slate-500">Utilise le formulaire a droite ou clique sur « Generer la semaine » pour repartir tes revisions selon tes matieres prioritaires.</p>
            </div>
        `;
        return;
    }

    listEl.innerHTML = dayTasks.map(task => {
        const sub = etat.subjects.find(s => s.id === task.subjectId) || etat.subjects[0];
        const col = sub?.color || COLOR_PRESETS[0];

        if (panneau.editingTaskId === task.id) {
            return `
                <div class="p-4 rounded-2xl border-2 border-brand-500 bg-brand-50/40 space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div class="sm:col-span-4">
                            <select id="edit-task-sub-${task.id}" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold">
                                ${etat.subjects.map(s => `<option value="${s.id}" ${s.id === task.subjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="sm:col-span-5">
                            <input type="text" id="edit-task-title-${task.id}" value="${escapeHtml(task.title)}" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">
                        </div>
                        <div class="sm:col-span-3">
                            <select id="edit-task-dur-${task.id}" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold">
                                ${[30, 45, 60, 90].map(m => `<option value="${m}" ${Number(task.duration) === m ? 'selected' : ''}>${m} min</option>`).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="flex justify-end gap-2">
                        <button type="button" data-action="planner-cancel-edit" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-600">Annuler</button>
                        <button type="button" data-action="planner-save-edit" data-id="${task.id}" class="px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-bold">Enregistrer</button>
                    </div>
                </div>
            `;
        }

        return `
            <div class="p-4 rounded-2xl border ${task.done ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white'} shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all">
                <div class="flex items-start gap-3.5">
                    <button type="button" data-action="planner-toggle-task" data-id="${task.id}" class="mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${task.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 hover:border-brand-500 bg-white'}">
                        ${task.done ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
                    </button>
                    <div class="space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2.5 py-0.5 rounded-lg text-xs font-extrabold" style="background-color: ${col.badgeBg}; color: ${col.badgeText}">
                                ${escapeHtml(sub ? sub.name : 'Matiere')}
                            </span>
                            <h4 class="text-sm font-extrabold ${task.done ? 'line-through text-slate-400' : 'text-navy-900'}">${escapeHtml(task.title)}</h4>
                        </div>
                        ${task.detail ? `<p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(task.detail)}</p>` : ''}
                    </div>
                </div>

                <div class="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-extrabold">${task.duration}m</span>
                    <button type="button" data-action="planner-shift-task" data-id="${task.id}" data-direction="-1" class="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100" title="Avancer d'un jour">
                        <i data-lucide="arrow-left" class="w-4 h-4"></i>
                    </button>
                    <button type="button" data-action="planner-shift-task" data-id="${task.id}" data-direction="1" class="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100" title="Reporter au lendemain">
                        <i data-lucide="arrow-right" class="w-4 h-4"></i>
                    </button>
                    <button type="button" data-action="planner-start-edit" data-id="${task.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-slate-100" title="Modifier">
                        <i data-lucide="square-pen" class="w-4 h-4"></i>
                    </button>
                    <button type="button" data-action="planner-delete-task" data-id="${task.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Supprimer">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}
