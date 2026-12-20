import type { CatalogSummary } from '../types';

// ============================================================================
// Sidebar (T6): category groups + template items, rendered from the catalog.
// Pure DOM; no framework. Emits onSelect(id) when an item is clicked.
// ============================================================================

export interface SidebarHandlers {
  onSelect: (id: string) => void;
}

export function renderSidebar(
  root: HTMLElement,
  summaries: CatalogSummary[],
  handlers: SidebarHandlers
): void {
  root.innerHTML = '';

  // Group templates by category, preserving a stable (sorted) category order.
  const byCategory = new Map<string, CatalogSummary[]>();
  for (const s of summaries) {
    const list = byCategory.get(s.category) ?? [];
    list.push(s);
    byCategory.set(s.category, list);
  }
  const categories = Array.from(byCategory.keys()).sort();

  if (categories.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted sidebar-empty';
    empty.textContent = 'No templates loaded.';
    root.appendChild(empty);
    return;
  }

  for (const cat of categories) {
    const header = document.createElement('div');
    header.className = 'sidebar-category';
    header.textContent = cat;
    root.appendChild(header);

    const list = byCategory.get(cat) ?? [];
    for (const s of list) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'sidebar-item';
      item.dataset.id = s.id;
      item.textContent = s.name;
      item.title = s.description;
      item.addEventListener('click', () => handlers.onSelect(s.id));
      root.appendChild(item);
    }
  }
}

/** Highlight the active template item (if present). */
export function setActive(root: HTMLElement, id: string): void {
  const items = root.querySelectorAll<HTMLElement>('.sidebar-item');
  items.forEach((el) => el.classList.toggle('active', el.dataset.id === id));
}
