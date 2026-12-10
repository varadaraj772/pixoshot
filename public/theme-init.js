(function () {
  try {
    var theme = localStorage.getItem('pixoshot-theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
