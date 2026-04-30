/**
 * Employee Database Service
 * Uses localStorage to persist employee data across sessions.
 */

const STORAGE_KEY = 'deltek_employees_db';

// Default seed data
const DEFAULT_EMPLOYEES = [
  { id: '000000002', name: 'Sreehari', company: 'Axle Info' }
];

export function getEmployees() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_EMPLOYEES));
      return DEFAULT_EMPLOYEES;
    }
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading employees from storage', err);
    return DEFAULT_EMPLOYEES;
  }
}

export function saveEmployee(id, name, company) {
  if (!id || !name) return;
  
  const employees = getEmployees();
  
  // Check if it exists
  const existingIndex = employees.findIndex(e => e.id === id);
  if (existingIndex >= 0) {
    // Update name and company if changed
    employees[existingIndex].name = name;
    if (company) employees[existingIndex].company = company;
  } else {
    // Add new employee
    employees.push({ id, name, company });
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(employees));
  } catch (err) {
    console.error('Error saving employee to storage', err);
  }
}

export function searchEmployees(query) {
  const employees = getEmployees();
  if (!query) return employees;
  
  const lowerQuery = query.toLowerCase();
  return employees.filter(e => 
    (e.name || '').toLowerCase().includes(lowerQuery) || 
    (e.id || '').toLowerCase().includes(lowerQuery)
  );
}

// Manage Recent Searches
const RECENT_SEARCHES_KEY = 'deltek_recent_searches';

export function getRecentSearches() {
  try {
    const data = localStorage.getItem(RECENT_SEARCHES_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(id) {
  if (!id) return;
  const recent = getRecentSearches();
  const updated = [id, ...recent.filter(item => item !== id)].slice(0, 5); // Keep top 5
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
}
