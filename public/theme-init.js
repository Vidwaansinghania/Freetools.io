(function () {
  try {
    var v = localStorage.getItem('freetools-theme-cornell');
    document.documentElement.dataset.theme = v === 'light' ? 'light' : 'dark';
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
