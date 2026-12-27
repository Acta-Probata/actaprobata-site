// Client-side filter of the /signals table. Loaded as an external same-origin file so that the page
// works under the strict CSP (script-src 'self'); it only reads attributes and writes textContent.
(function () {
  var selects = {
    jurisdiction: document.getElementById('filter-jurisdiction'),
    category: document.getElementById('filter-category'),
    source: document.getElementById('filter-source'),
  };
  var textInput = document.getElementById('filter-text');
  var rows = Array.prototype.slice.call(document.querySelectorAll('#signals-table tbody tr'));
  var status = document.getElementById('signals-count');
  if (status === null || rows.length === 0) return;
  var total = rows.length;

  function applyFilters() {
    var shown = 0;
    var needle = (textInput.value || '').trim().toLowerCase();
    for (var index = 0; index < rows.length; index += 1) {
      var row = rows[index];
      var matchJurisdiction = selects.jurisdiction.value === '' || row.getAttribute('data-jurisdiction') === selects.jurisdiction.value;
      var matchCategory = selects.category.value === '' || row.getAttribute('data-category') === selects.category.value;
      var matchSource = selects.source.value === '' || row.getAttribute('data-source') === selects.source.value;
      var matchText = needle === '' || row.textContent.toLowerCase().indexOf(needle) !== -1;
      var visible = matchJurisdiction && matchCategory && matchSource && matchText;
      row.hidden = visible === false;
      if (visible) shown += 1;
    }
    status.textContent = 'Showing ' + shown + ' of ' + total + ' signals.';
  }

  Object.keys(selects).forEach(function (key) {
    selects[key].addEventListener('change', applyFilters);
  });
  textInput.addEventListener('input', applyFilters);
})();
