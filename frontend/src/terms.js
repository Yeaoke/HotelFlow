const operator = window.HOTELFLOW_CONFIG?.operator || {};
for (const [id, value] of [['operator-name', operator.name], ['operator-details', operator.details], ['operator-email', operator.email]]) {
  if (typeof value === 'string' && value.trim()) document.getElementById(id).textContent = value.trim();
}
