document.addEventListener('dragstart', (event) => {
  if (event.target instanceof HTMLImageElement && event.target.alt === '') event.preventDefault()
})
