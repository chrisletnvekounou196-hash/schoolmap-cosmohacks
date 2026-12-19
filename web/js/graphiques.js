import { getLangue } from './i18n.js';

let evolutionChart = null;
let subjectsBarChart = null;

export function afficherGraphiques(analyse) {
    // Libelles des courbes dans la langue courante (le canvas n'est pas
    // traduit par le DOM : Chart.js dessine ses propres textes).
    const libelles = getLangue() === 'fr'
        ? { reel: 'Moyenne reelle', objectif: 'Objectif', actuel: 'Actuel', cible: 'Cible' }
        : { reel: 'Actual average', objectif: 'Target', actuel: 'Current', cible: 'Target' };
    const evoCanvas = document.getElementById('evolutionChart');
    const barCanvas = document.getElementById('subjectsBarChart');
    if (!evoCanvas || !barCanvas || !globalThis.Chart || !analyse) return;

    const evolution = analyse.graphiques.evolution;
    // Les etiquettes d'axe viennent du backend ("Debut", "Objectif", notes...) :
    // on traduit les deux etiquettes fixes, les abrevations de matieres restent.
    const etiquettesEvo = getLangue() === 'fr'
        ? evolution.etiquettes
        : evolution.etiquettes.map(e => (e === 'Debut' ? 'Start' : e === 'Objectif' ? 'Target' : e));
    if (evolutionChart) evolutionChart.destroy();
    evolutionChart = new globalThis.Chart(evoCanvas, {
        type: 'line',
        data: {
            labels: etiquettesEvo,
            datasets: [
                {
                    label: libelles.reel,
                    data: evolution.reel,
                    borderColor: '#fbbf24',
                    backgroundColor: 'rgba(251, 146, 60, 0.18)',
                    borderWidth: 3,
                    pointBackgroundColor: '#fb923c',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    fill: true,
                    tension: 0.35,
                    spanGaps: false
                },
                {
                    label: libelles.objectif,
                    data: evolution.objectif,
                    borderColor: '#e2e8f0',
                    borderWidth: 2,
                    borderDash: [6, 6],
                    pointRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: '#17101f', borderColor: 'rgba(255,255,255,0.16)', borderWidth: 1, padding: 10, cornerRadius: 10 }
            },
            scales: {
                y: { min: 6, max: 20, grid: { color: 'rgba(255,255,255,0.08)' }, ticks: { color: '#cbd5e1', font: { size: 11 } } },
                x: { grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 10 }, maxRotation: 30 } }
            }
        }
    });

    const barres = analyse.graphiques.barres;
    if (subjectsBarChart) subjectsBarChart.destroy();
    subjectsBarChart = new globalThis.Chart(barCanvas, {
        type: 'bar',
        data: {
            labels: barres.etiquettes,
            datasets: [
                { label: libelles.actuel, data: barres.reel, backgroundColor: barres.couleurs, borderRadius: 6 },
                { label: libelles.cible, data: barres.cible, backgroundColor: 'rgba(255,255,255,0.28)', borderRadius: 6 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, font: { size: 11 }, color: '#e2e8f0' } },
                tooltip: { backgroundColor: '#17101f', borderColor: 'rgba(255,255,255,0.16)', borderWidth: 1, padding: 10, cornerRadius: 10 }
            },
            scales: {
                y: { min: 0, max: 20, grid: { color: 'rgba(255,255,255,0.08)' }, ticks: { color: '#cbd5e1', font: { size: 10 } } },
                x: { grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 10 } } }
            }
        }
    });
}
