(() => {
  const target = `./app.html${location.search}${location.hash}`;
  location.replace(target);
})();
