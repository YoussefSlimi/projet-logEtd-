export function hallmarkSlots(replacements: Record<string, string> = {}) {
  if (typeof document === 'undefined') return
  document.querySelectorAll<HTMLElement>('[data-slot]').forEach((slot) => {
    const name = slot.dataset.slot
    if (!name) return
    const replacement = replacements[name]
    const image = slot.querySelector('img')
    if (replacement && image) image.src = replacement
    if (image && slot.dataset.alt) image.alt = slot.dataset.alt
  })
}
