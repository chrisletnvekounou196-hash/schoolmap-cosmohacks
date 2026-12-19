import { localeCourante } from './i18n.js';

export function toIsoDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function parseIsoDate(isoStr) {
    const [y, m, d] = isoStr.split('-').map(Number);
    return new Date(y, m - 1, d);
}

export function formatFrenchDate(isoStr) {
    const dateObj = parseIsoDate(isoStr);
    return dateObj.toLocaleDateString(localeCourante(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

export function getWeekDatesMondayFirst(anchorDate) {
    const copy = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
    const day = copy.getDay(); // 0=Dim .. 6=Sam
    const diffToMonday = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diffToMonday);
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(copy);
        d.setDate(copy.getDate() + i);
        return d;
    });
}

export function getMonthDatesGrid(anchorDate) {
    const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const lastOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
    const startDay = firstOfMonth.getDay() === 0 ? 6 : firstOfMonth.getDay() - 1;
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(firstOfMonth.getDate() - startDay);

    const totalCells = Math.ceil((startDay + lastOfMonth.getDate()) / 7) * 7;
    return Array.from({ length: totalCells }, (_, i) => {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + i);
        return d;
    });
}
